// M43 Portal del proveedor: tenant isolation and the sealed-bid rule against a real Postgres (migration 0092).
// Runs only when TEST_DATABASE_URL is set and migrations are applied. Without it: skipped.
// Fixtures are written through the owner connection (ownerTx); reads and writes that must be policed run as the app
// role through withTenantContext / withUserContext.
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import {
  bidOpeningApprovals,
  bidOpenings,
  vendorAccounts,
  vendorBids,
  vendorInvitations,
  memberships,
} from "../db/schema.ts";
import { ownerTx } from "./owner-write.ts";
import { enterUserContext, withTenantContext, withUserContext } from "./rls.ts";
import { sealBidPayload } from "../modules/procurement/vendor-bid-seal.ts";
import { testBidSealKeyring } from "../modules/procurement/vendor-bid-seal-fixture.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies } from "./owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
/** A well-formed sealed payload for fixtures that never open the bid (vendor-bid-seal.ts format v1). */
const SEALED_FIXTURE = sealBidPayload(
  testBidSealKeyring(),
  { copropertyId: "00000000-0000-4000-8000-000000000000", invitationId: "00000000-0000-4000-8000-000000000001", bidId: "00000000-0000-4000-8000-000000000002" },
  { amount_minor: 1, currency: "COP", document_ref: "FIXTURE" },
).ciphertext;
/** A well-formed commitment (64 hex) for fixture rows; these tests never open the bid. */
const COMMITMENT_FIXTURE = "0".repeat(64);
const MIGRATED_TABLES = ["vendor_accounts", "vendor_invitations", "vendor_bids", "bid_openings", "bid_opening_approvals"] as const;

/** Error text including the driver cause, because drizzle wraps the Postgres message. */
async function errorText(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (err) {
    const e = err as Error & { cause?: Error };
    return `${e.message} ${e.cause?.message ?? ""}`;
  }
  return "";
}

describe.skipIf(!enabled)("M43 vendor portal RLS (Postgres)", () => {
  const mcId = randomUUID();
  const coA = randomUUID();
  const coB = randomUUID();
  const adminA = `m43-admin-a-${randomUUID()}`;
  const adminB = `m43-admin-b-${randomUUID()}`;
  const vendorX = `m43-vendor-x-${randomUUID()}`;
  const vendorY = `m43-vendor-y-${randomUUID()}`;
  const presB = `m43-pres-b-${randomUUID()}`; // consejo of coB: the opener of the approvals below
  const secB = `m43-sec-b-${randomUUID()}`; // consejo of coB: the countersigner (the session of the owner writes below)
  const DAY_MS = 86_400_000;
  const scopeA = { userId: adminA, copropertyId: coA, managementCompanyId: mcId };
  const scopeB = { userId: adminB, copropertyId: coB, managementCompanyId: mcId };

  const invB = randomUUID();
  const tokenHashB = `m43-token-${randomUUID()}`;
  const bidB = randomUUID();
  let vendorXAccount = "";
  let vendorYAccount = "";

  beforeAll(async () => {
    const now = new Date();
    for (const [id, name] of [
      [adminA, "M43 admin A"],
      [adminB, "M43 admin B"],
      [vendorX, "M43 vendor X"],
      [vendorY, "M43 vendor Y"],
      [presB, "M43 presidente B"],
      [secB, "M43 secretario B"],
    ] as const) {
      await db
        .insert(user)
        .values({ id, name, email: `${id}@test.local`, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    await ownerInsertManagementCompanies({ id: mcId, legalName: "M43 test" });
    await ownerInsertCopropertiesLinked([
        { id: coA, managementCompanyId: mcId, displayName: "M43 A", countryCode: "CO" },
        { id: coB, managementCompanyId: mcId, displayName: "M43 B", countryCode: "CO" },
      ]);
    await ownerTx(coB, (tx) =>
      tx
        .insert(memberships)
        .values([
          { userId: presB, copropertyId: coB, managementCompanyId: mcId, roles: ["presidente_consejo"] },
          { userId: secB, copropertyId: coB, managementCompanyId: mcId, roles: ["secretario_consejo"] },
        ])
        .onConflictDoNothing(),
    );

    await ownerTx(coB, (tx) =>
      tx.insert(vendorInvitations).values({
        id: invB,
        copropertyId: coB,
        tokenHash: tokenHashB,
        scopeTitle: "Mantenimiento ascensores",
        closesAt: new Date(Date.now() + 7 * 86_400_000),
        expiresAt: new Date(Date.now() + 30 * 86_400_000),
        contactEmail: `vendor-${invB.slice(0, 8)}@test.local`,
        createdBy: adminB,
        countryCode: "CO",
      }),
    );
    // A sealed bid in B. Owner writes are subject to FORCE RLS, so this uses B's scope.
    await ownerTx(coB, (tx) =>
      tx.insert(vendorBids).values({
        id: bidB,
        copropertyId: coB,
        invitationId: invB,
        sealedPayloadEnc: SEALED_FIXTURE,
        bidCommitment: COMMITMENT_FIXTURE,
        keyVersion: 1,
        idempotencyKey: `idem-${bidB}`,
        countryCode: "CO",
      }),
    );

    // Global vendor accounts: each vendor writes its own row as itself.
    const [accX] = await withUserContext(vendorX, (tx) =>
      tx
        .insert(vendorAccounts)
        .values({ authUserId: vendorX, legalName: "Proveedor X S.A.S.", countryCode: "CO" })
        .returning({ id: vendorAccounts.id }),
    );
    const [accY] = await withUserContext(vendorY, (tx) =>
      tx
        .insert(vendorAccounts)
        .values({ authUserId: vendorY, legalName: "Proveedor Y S.A.S.", countryCode: "CO" })
        .returning({ id: vendorAccounts.id }),
    );
    vendorXAccount = accX!.id;
    vendorYAccount = accY!.id;
  });

  test("every M43 table has RLS enabled, FORCE and at least one policy", async () => {
    const rows = await db.execute<{ table_name: string; enabled: boolean; forced: boolean; policies: number }>(sql`
      select c.relname as table_name,
             c.relrowsecurity as enabled,
             c.relforcerowsecurity as forced,
             (select count(*)::int from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname in ${sql.raw(`(${MIGRATED_TABLES.map((t) => `'${t}'`).join(", ")})`)}`);
    expect(rows.map((r) => r.table_name).sort()).toEqual([...MIGRATED_TABLES].sort());
    for (const r of rows) {
      expect({ table: r.table_name, enabled: r.enabled, forced: r.forced }).toEqual({
        table: r.table_name,
        enabled: true,
        forced: true,
      });
      expect(r.policies).toBeGreaterThan(0);
    }
  });

  test("tenant A cannot read B's invitation and cannot insert an invitation into B", async () => {
    const seen = await withTenantContext(scopeA, (tx) =>
      tx.select({ id: vendorInvitations.id }).from(vendorInvitations).where(sql`${vendorInvitations.id} = ${invB}`),
    );
    expect(seen).toHaveLength(0);

    const err = await errorText(() =>
      withTenantContext(scopeA, (tx) =>
        tx.insert(vendorInvitations).values({
          copropertyId: coB,
          tokenHash: `m43-x-${randomUUID()}`,
          scopeTitle: "Intento cruzado",
          closesAt: new Date(),
          expiresAt: new Date(),
          createdBy: adminA,
          countryCode: "CO",
        }),
      ),
    );
    expect(err).toMatch(/row-level security/i);
  });

  test("token lookup: the row is found only with its own token hash and without a tenant scope", async () => {
    const lookup = (hash: string) =>
      db.transaction(async (tx) => {
        await enterUserContext(tx, `anon-${randomUUID()}`);
        await tx.execute(sql`select set_config('app.vendor_invitation_token_hash', ${hash}, true)`);
        return tx
          .select({ id: vendorInvitations.id, scopeTitle: vendorInvitations.scopeTitle })
          .from(vendorInvitations);
      });

    const found = await lookup(tokenHashB);
    expect(found.map((r) => r.id)).toEqual([invB]);

    const wrong = await lookup(`m43-other-${randomUUID()}`);
    expect(wrong).toHaveLength(0);

    const noToken = await db.transaction(async (tx) => {
      await enterUserContext(tx, `anon-${randomUUID()}`);
      return tx.select({ id: vendorInvitations.id }).from(vendorInvitations);
    });
    expect(noToken).toHaveLength(0);
  });

  test("the sealed bid is invisible to every role before opening, the owner included", async () => {
    const asB = await withTenantContext(scopeB, (tx) => tx.select({ id: vendorBids.id }).from(vendorBids));
    expect(asB).toHaveLength(0);

    const asA = await withTenantContext(scopeA, (tx) => tx.select({ id: vendorBids.id }).from(vendorBids));
    expect(asA).toHaveLength(0);

    const asOwner = await ownerTx(coB, (tx) => tx.select({ id: vendorBids.id }).from(vendorBids));
    expect(asOwner).toHaveLength(0);
  });

  /**
   * The owner writes an opening as the countersignature does. The bid_openings trigger reads the bid through the
   * countersigner's pending approval (vendor_bid_countersignable), so the approval is requested first and the session
   * is the countersigner (secB). The approval is removed once the opening is written, as vendor_open_bid_countersigned does.
   */
  async function ownerRequestOpening(bidId: string) {
    await ownerTx(coB, (tx) =>
      tx.insert(bidOpeningApprovals).values({
        copropertyId: coB,
        bidId,
        openerUserId: presB,
        openerRole: "presidente_consejo",
        idempotencyKey: `req-${bidId}`,
        requestedAt: new Date(),
        expiresAt: new Date(Date.now() + DAY_MS),
      }),
    );
  }

  async function ownerCountersign(bidId: string, values: { amountMinor: number; openedByRoleB?: string; openedByUserIdA?: string; openedByUserIdB?: string; openedByRoleA?: string }) {
    return ownerTx(coB, async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${secB}, true)`);
      await tx.insert(bidOpenings).values({
        copropertyId: coB,
        amountMinor: values.amountMinor,
        currency: "COP",
        documentRef: "FIXTURE",
        // Format-valid only: these fixtures test the constraints and the trigger, not the commitment (vendor-open-bid-function).
        commitment: "a".repeat(64),
        bidId,
        openedByRoleA: values.openedByRoleA ?? "presidente_consejo",
        openedByRoleB: values.openedByRoleB ?? "secretario_consejo",
        openedByUserIdA: values.openedByUserIdA ?? presB,
        openedByUserIdB: values.openedByUserIdB ?? secB,
      });
      await tx.delete(bidOpeningApprovals).where(sql`${bidOpeningApprovals.bidId} = ${bidId}`);
    });
  }

  test("after a dual opening, the bid is visible to its own tenant only", async () => {
    const opened = randomUUID();
    const openedInvitation = await createInvitation(coB, adminB, { closed: true });
    await ownerTx(coB, (tx) =>
      tx.insert(vendorBids).values({
        id: opened,
        copropertyId: coB,
        invitationId: openedInvitation,
        sealedPayloadEnc: SEALED_FIXTURE,
        bidCommitment: COMMITMENT_FIXTURE,
        keyVersion: 1,
        idempotencyKey: `idem-${opened}`,
        countryCode: "CO",
      }),
    );
    await ownerRequestOpening(opened);
    await ownerCountersign(opened, { amountMinor: 90_000_000 });

    const seenB = await withTenantContext(scopeB, (tx) =>
      tx.select({ id: vendorBids.id }).from(vendorBids).where(sql`${vendorBids.id} = ${opened}`),
    );
    expect(seenB.map((r) => r.id)).toEqual([opened]);
    // The amount is revealed into bid_openings at countersignature (the sealed row carries no amount).
    const revealedB = await withTenantContext(scopeB, (tx) =>
      tx.select({ amountMinor: bidOpenings.amountMinor }).from(bidOpenings).where(sql`${bidOpenings.bidId} = ${opened}`),
    );
    expect(Number(revealedB[0]!.amountMinor)).toBe(90_000_000);

    const seenA = await withTenantContext(scopeA, (tx) =>
      tx.select({ id: vendorBids.id }).from(vendorBids).where(sql`${vendorBids.id} = ${opened}`),
    );
    expect(seenA).toHaveLength(0);

    // The bid opened here stays hidden from A, and B's still-sealed bid stays hidden too.
    const stillSealed = await withTenantContext(scopeB, (tx) =>
      tx.select({ id: vendorBids.id }).from(vendorBids).where(sql`${vendorBids.id} = ${bidB}`),
    );
    expect(stillSealed).toHaveLength(0);
  });

  test("CEO decision: the trigger refuses an opening before closes_at even for the owner, and accepts it after", async () => {
    const bidId = randomUUID();
    const invitationId = await createInvitation(coB, adminB);
    await ownerTx(coB, (tx) =>
      tx.insert(vendorBids).values({
        id: bidId,
        copropertyId: coB,
        invitationId,
        sealedPayloadEnc: SEALED_FIXTURE,
        bidCommitment: COMMITMENT_FIXTURE,
        keyVersion: 1,
        idempotencyKey: `idem-${bidId}`,
        countryCode: "CO",
      }),
    );
    await ownerRequestOpening(bidId);
    const early = await errorText(() => ownerCountersign(bidId, { amountMinor: 90_000_000 }));
    expect(early).toMatch(/envelope opens only after closes_at/);
    const openedRows = await ownerTx(coB, (tx) => tx.select({ id: bidOpenings.id }).from(bidOpenings).where(sql`${bidOpenings.bidId} = ${bidId}`));
    expect(openedRows).toHaveLength(0);

    await ownerTx(coB, (tx) =>
      tx.update(vendorInvitations).set({ closesAt: new Date(Date.now() - 60_000) }).where(sql`${vendorInvitations.id} = ${invitationId}`),
    );
    await ownerCountersign(bidId, { amountMinor: 90_000_000 });
    const afterClose = await ownerTx(coB, (tx) => tx.select({ id: bidOpenings.id }).from(bidOpenings).where(sql`${bidOpenings.bidId} = ${bidId}`));
    expect(afterClose).toHaveLength(1);
  });

  test("bid_openings refuses the same consejo role twice and the same user twice", async () => {
    const bidRole = randomUUID();
    const bidUser = randomUUID();
    for (const id of [bidRole, bidUser]) {
      const invitationId = await createInvitation(coB, adminB, { closed: true });
      await ownerTx(coB, (tx) =>
        tx.insert(vendorBids).values({
          id,
          copropertyId: coB,
          invitationId,
          sealedPayloadEnc: SEALED_FIXTURE,
          bidCommitment: COMMITMENT_FIXTURE,
          keyVersion: 1,
          idempotencyKey: `idem-${id}`,
          countryCode: "CO",
        }),
      );
      await ownerRequestOpening(id);
    }

    const sameRole = await errorText(() =>
      ownerCountersign(bidRole, { amountMinor: 90_000_000, openedByRoleB: "presidente_consejo" }),
    );
    expect(sameRole).toMatch(/bid_openings_roles_check/);

    const sameUser = await errorText(() =>
      ownerCountersign(bidUser, { amountMinor: 90_000_000, openedByUserIdA: secB }),
    );
    expect(sameUser).toMatch(/bid_openings_users_check/);
  });

  test("D-12: a pending approval is visible only in its own coproperty, and never updated or deleted by the app role", async () => {
    const bidAp = randomUUID();
    const invitationAp = await createInvitation(coB, adminB);
    await ownerTx(coB, (tx) =>
      tx.insert(vendorBids).values({
        id: bidAp,
        copropertyId: coB,
        invitationId: invitationAp,
        sealedPayloadEnc: SEALED_FIXTURE,
        bidCommitment: COMMITMENT_FIXTURE,
        keyVersion: 1,
        idempotencyKey: `idem-${bidAp}`,
        countryCode: "CO",
      }),
    );
    const requestedAt = new Date();
    await ownerTx(coB, (tx) =>
      tx.insert(bidOpeningApprovals).values({
        copropertyId: coB,
        bidId: bidAp,
        openerUserId: adminB,
        openerRole: "presidente_consejo",
        idempotencyKey: "open-key-rls",
        requestedAt,
        expiresAt: new Date(requestedAt.getTime() + 86_400_000),
      }),
    );

    const seenByA = await withTenantContext(scopeA, (tx) =>
      tx.select({ id: bidOpeningApprovals.id }).from(bidOpeningApprovals).where(sql`${bidOpeningApprovals.bidId} = ${bidAp}`),
    );
    expect(seenByA).toHaveLength(0);
    // CISO P2: the app role has no DELETE at all (consumption is inside vendor_open_bid_countersigned, and replacement is vendor_replace_expired_bid_approval). Even in its own coproperty.
    const deleteByA = await errorText(() =>
      withTenantContext(scopeA, (tx) => tx.delete(bidOpeningApprovals).where(sql`${bidOpeningApprovals.bidId} = ${bidAp}`)),
    );
    expect(deleteByA).toMatch(/permission denied/i);
    const deleteByB = await errorText(() =>
      withTenantContext(scopeB, (tx) => tx.delete(bidOpeningApprovals).where(sql`${bidOpeningApprovals.bidId} = ${bidAp}`)),
    );
    expect(deleteByB).toMatch(/permission denied/i);

    const update = await errorText(() =>
      withTenantContext(scopeB, (tx) =>
        tx.update(bidOpeningApprovals).set({ openerRole: "secretario_consejo" }).where(sql`${bidOpeningApprovals.bidId} = ${bidAp}`),
      ),
    );
    expect(update).toMatch(/permission denied/i);
  });

  test("D-12: the approval refuses a role outside the consejo and an expiry not after its request", async () => {
    const bidChk = randomUUID();
    const invitationChk = await createInvitation(coB, adminB);
    await ownerTx(coB, (tx) =>
      tx.insert(vendorBids).values({
        id: bidChk,
        copropertyId: coB,
        invitationId: invitationChk,
        sealedPayloadEnc: SEALED_FIXTURE,
        bidCommitment: COMMITMENT_FIXTURE,
        keyVersion: 1,
        idempotencyKey: `idem-${bidChk}`,
        countryCode: "CO",
      }),
    );
    const requestedAt = new Date();
    const badRole = await errorText(() =>
      ownerTx(coB, (tx) =>
        tx.insert(bidOpeningApprovals).values({
          copropertyId: coB,
          bidId: bidChk,
          openerUserId: adminB,
          openerRole: "admin_ph",
          idempotencyKey: "open-key-chk-1",
          requestedAt,
          expiresAt: new Date(requestedAt.getTime() + 86_400_000),
        }),
      ),
    );
    expect(badRole).toMatch(/bid_opening_approvals_role_check/);

    const badExpiry = await errorText(() =>
      ownerTx(coB, (tx) =>
        tx.insert(bidOpeningApprovals).values({
          copropertyId: coB,
          bidId: bidChk,
          openerUserId: adminB,
          openerRole: "presidente_consejo",
          idempotencyKey: "open-key-chk-2",
          requestedAt,
          expiresAt: requestedAt,
        }),
      ),
    );
    expect(badExpiry).toMatch(/bid_opening_approvals_expiry_check/);
  });

  test("the submit Idempotency-Key is unique per invitation, not per coproperty", async () => {
    const sharedKey = `shared-${randomUUID()}`;
    const invitationOne = await createInvitation(coB, adminB);
    const invitationTwo = await createInvitation(coB, adminB);
    const bidOne = randomUUID();
    await ownerTx(coB, (tx) =>
      tx.insert(vendorBids).values({
        id: bidOne,
        copropertyId: coB,
        invitationId: invitationOne,
        sealedPayloadEnc: SEALED_FIXTURE,
        bidCommitment: COMMITMENT_FIXTURE,
        keyVersion: 1,
        idempotencyKey: sharedKey,
        countryCode: "CO",
      }),
    );
    // The same key on another invitation of the same coproperty is allowed (the key is scoped to its link).
    const bidTwo = randomUUID();
    const otherInvitation = await errorText(() =>
      ownerTx(coB, (tx) =>
        tx.insert(vendorBids).values({
          id: bidTwo,
          copropertyId: coB,
          invitationId: invitationTwo,
          sealedPayloadEnc: SEALED_FIXTURE,
          bidCommitment: COMMITMENT_FIXTURE,
        keyVersion: 1,
          idempotencyKey: sharedKey,
          countryCode: "CO",
        }),
      ),
    );
    expect(otherInvitation).toBe("");
  });

  test("the app role cannot update or delete a bid, even one it can see", async () => {
    const update = await errorText(() =>
      withTenantContext(scopeB, (tx) => tx.update(vendorBids).set({ sealedPayloadEnc: SEALED_FIXTURE }).where(sql`${vendorBids.id} = ${bidB}`)),
    );
    expect(update).toMatch(/permission denied/i);

    const remove = await errorText(() =>
      withTenantContext(scopeB, (tx) => tx.delete(vendorBids).where(sql`${vendorBids.id} = ${bidB}`)),
    );
    expect(remove).toMatch(/permission denied/i);
  });

  test("a vendor reads and writes only its own global account row", async () => {
    const seenByX = await withUserContext(vendorX, (tx) => tx.select({ id: vendorAccounts.id }).from(vendorAccounts));
    expect(seenByX.map((r) => r.id)).toEqual([vendorXAccount]);

    const seenByY = await withUserContext(vendorY, (tx) => tx.select({ id: vendorAccounts.id }).from(vendorAccounts));
    expect(seenByY.map((r) => r.id)).toEqual([vendorYAccount]);

    const takeover = await errorText(() =>
      withUserContext(vendorX, (tx) =>
        tx.insert(vendorAccounts).values({ authUserId: vendorY, legalName: "Suplantacion", countryCode: "CO" }),
      ),
    );
    expect(takeover).toMatch(/row-level security/i);
  });

  test("S4: the app role cannot read contact_email, but can still issue an invitation that carries it", async () => {
    const denied = await errorText(() =>
      withTenantContext(scopeB, (tx) => tx.execute(sql`select contact_email from vendor_invitations where id = ${invB}`)),
    );
    expect(denied).toMatch(/permission denied/i);

    const issuedId = randomUUID();
    const issued = await errorText(() =>
      withTenantContext(scopeB, (tx) =>
        tx.insert(vendorInvitations).values({
          id: issuedId,
          copropertyId: coB,
          tokenHash: `m43-s4-${issuedId}`,
          scopeTitle: "Emisión con correo",
          closesAt: new Date(Date.now() + 86_400_000),
          expiresAt: new Date(Date.now() + 30 * 86_400_000),
          contactEmail: "proveedor@test.local",
          createdBy: adminB,
          countryCode: "CO",
        }),
      ),
    );
    expect(issued).toBe("");

    const readable = await withTenantContext(scopeB, (tx) =>
      tx.select({ id: vendorInvitations.id, scopeTitle: vendorInvitations.scopeTitle }).from(vendorInvitations).where(sql`${vendorInvitations.id} = ${issuedId}`),
    );
    expect(readable.map((row) => row.scopeTitle)).toEqual(["Emisión con correo"]);
  });

  test("S4: the column grants are exactly the app's needs: no SELECT on contact_email, SELECT on the token hash", async () => {
    const rows = await db.execute<{ contact: boolean; hash: boolean }>(sql`
      select has_column_privilege('gestiaph_app', 'vendor_invitations', 'contact_email', 'SELECT') as contact,
             has_column_privilege('gestiaph_app', 'vendor_invitations', 'token_hash', 'SELECT') as hash`);
    expect(rows[0]).toEqual({ contact: false, hash: true });
  });

  test("the audit trail is append-only for the app role: it can insert but not update a row", async () => {
    await withTenantContext(scopeB, (tx) =>
      tx.execute(sql`insert into access_audit_log (user_id, coproperty_id, action, country_code) values (${adminB}, ${coB}::uuid, 'vendor.invitation.create', 'CO')`),
    );
    const update = await errorText(() =>
      withTenantContext(scopeB, (tx) => tx.execute(sql`update access_audit_log set action = 'invitation.accept'`)),
    );
    expect(update).toMatch(/permission denied/i);
  });

  afterAll(async () => {
    // Cleanup on the owner connection, one coproperty at a time. The plain db connection carries no tenant scope, so
    // FORCE RLS filters these DELETEs to 0 rows without an error. The rows survive and the user delete fails on
    // bid_opening_approvals_opener_user_id_user_id_fk. Children before parents: bid_opening_approvals and bid_openings
    // reference vendor_bids, and vendor_bids references vendor_invitations, all ON DELETE restrict (migration 0092).
    // vendor_accounts is global (no coproperty_id): the user delete below cascades its rows through auth_user_id.
    for (const copro of [coA, coB]) {
      await ownerTx(copro, async (tx) => {
        for (const table of ["bid_opening_approvals", "bid_openings", "vendor_bids", "vendor_invitations"] as const) {
          await tx.execute(sql`delete from ${sql.identifier(table)} where coproperty_id = ${copro}`);
        }
      });
    }
    await db.delete(user).where(sql`id in (${adminA}, ${adminB}, ${vendorX}, ${vendorY}, ${presB}, ${secB})`);
    await db.execute(sql`delete from coproperties where id in (${coA}, ${coB})`);
    await db.execute(sql`delete from management_companies where id = ${mcId}`);
  });

  // Creates an invitation in a coproperty and returns its id, so each bid in a test has its own (one bid per token).
  // closed: true puts closes_at in the past, so the envelope of its bid may open (CEO decision: only after closes_at).
  async function createInvitation(copropertyId: string, createdBy: string, options: { closed?: boolean } = {}): Promise<string> {
    const id = randomUUID();
    await ownerTx(copropertyId, (tx) =>
      tx.insert(vendorInvitations).values({
        id,
        copropertyId,
        tokenHash: `m43-inv-${id}`,
        scopeTitle: "Convocatoria de prueba",
        closesAt: new Date(Date.now() + (options.closed ? -86_400_000 : 86_400_000)),
        expiresAt: new Date(Date.now() + 30 * 86_400_000),
        createdBy,
        countryCode: "CO",
      }),
    );
    return id;
  }
});
