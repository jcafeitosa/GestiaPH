// M43 vendor_open_bid_countersigned, vendor_read_sealed_bid and vendor_bid_countersignable (migration 0092), tested directly
// against Postgres as the app role (gestiaph_app). Runs only when TEST_DATABASE_URL is set. The protections under test are
// the ones of the CEO decision of 2026-12-11: the approval row is the only proof (no app.* setting opens a bid), the
// countersigner is another person in another consejo role, the commitment is compared with the stored one, the approval is
// removed only when the opening succeeds, and the audit row names both openers. Each protection has a test that fails when
// it is removed (see the mutation notes in the M43 spec, T-27 to T-38).
import { describe, expect, test, beforeAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { bidOpeningApprovals, bidOpenings, memberships, vendorBids, vendorInvitations } from "../../db/schema.ts";
import { violatedConstraint } from "../../db/pg-errors.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { hashInvitationToken } from "./vendor-bid-domain.ts";
import { sealBidPayload } from "./vendor-bid-seal.ts";
import { computeBidCommitment } from "./vendor-bid-commitment.ts";
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const DAY = 86_400_000;

describe.skipIf(!enabled)("vendor_open_bid_countersigned (Postgres, migration 0092)", () => {
  const mcId = randomUUID();
  const coC = randomUUID(); // the coproperty under test
  const coD = randomUUID(); // another coproperty: its members are not members of coC
  const admin = `open-admin-${randomUUID()}`;
  const pres = `open-pres-${randomUUID()}`;
  const sec = `open-sec-${randomUUID()}`;
  const tesorero = `open-tes-${randomUUID()}`;
  const outsider = `open-outsider-${randomUUID()}`;
  const staffUser = `open-staff-${randomUUID()}`;
  const bothRoles = `open-both-${randomUUID()}`; // holds presidente and secretario: can declare either, never the opener's

  beforeAll(async () => {
    const now = new Date();
    for (const id of [admin, pres, sec, tesorero, outsider, staffUser, bothRoles]) {
      await db.insert(user).values({ id, name: id, email: `${id}@test.local`, createdAt: now, updatedAt: now }).onConflictDoNothing();
    }
    await ownerInsertManagementCompanies({ id: mcId, legalName: "vendor_open_bid_countersigned test" });
    await ownerInsertCopropertiesLinked([
        { id: coC, managementCompanyId: mcId, displayName: "Open C", countryCode: "CO" },
        { id: coD, managementCompanyId: mcId, displayName: "Open D", countryCode: "CO" },
      ]);
    await ownerTx(coC, (tx) =>
      tx
        .insert(memberships)
        .values([
          { userId: admin, copropertyId: coC, managementCompanyId: mcId, roles: ["admin_ph"] },
          { userId: pres, copropertyId: coC, managementCompanyId: mcId, roles: ["presidente_consejo"] },
          { userId: sec, copropertyId: coC, managementCompanyId: mcId, roles: ["secretario_consejo"] },
          { userId: tesorero, copropertyId: coC, managementCompanyId: mcId, roles: ["tesorero_consejo"] },
          { userId: staffUser, copropertyId: coC, managementCompanyId: mcId, roles: ["staff"] },
          { userId: bothRoles, copropertyId: coC, managementCompanyId: mcId, roles: ["presidente_consejo", "secretario_consejo"] },
        ])
        .onConflictDoNothing(),
    );
    await ownerTx(coD, (tx) =>
      tx
        .insert(memberships)
        .values([{ userId: outsider, copropertyId: coD, managementCompanyId: mcId, roles: ["secretario_consejo"] }])
        .onConflictDoNothing(),
    );
  });

  /**
   * Fixture written through the owner: an invitation (window closed or open), its bid, and an approval (fresh, expired, or
   * none). The approval names the opener as given. Returns the bid id.
   */
  async function fixtureBid(opts: {
    closed: boolean;
    approval: "fresh" | "expired" | "none";
    opener?: { userId: string; role: string };
  }): Promise<string> {
    const invitationId = randomUUID();
    const bidId = randomUUID();
    const token = `open-token-${randomUUID()}`;
    const closesAt = new Date(Date.now() + (opts.closed ? -DAY : 7 * DAY));
    await ownerTx(coC, (tx) =>
      tx.insert(vendorInvitations).values({
        id: invitationId,
        copropertyId: coC,
        tokenHash: hashInvitationToken(token),
        scopeTitle: "Pintura de fachada",
        closesAt,
        expiresAt: new Date(Date.now() + 30 * DAY),
        createdBy: admin,
        countryCode: "CO",
      }),
    );
    const sealed = sealBidPayload(
      testBidSealKeyring(),
      { copropertyId: coC, invitationId, bidId },
      { amount_minor: 450_000_000, currency: "COP", document_ref: "COT-OPEN" },
    );
    const bidCommitment = computeBidCommitment(
      testBidSealKeyring(),
      { copropertyId: coC, bidId, keyVersion: sealed.keyVersion },
      { amount_minor: 450_000_000, currency: "COP", document_ref: "COT-OPEN" },
    );
    await ownerTx(coC, (tx) =>
      tx.insert(vendorBids).values({
        id: bidId,
        copropertyId: coC,
        invitationId,
        sealedPayloadEnc: sealed.ciphertext,
        keyVersion: sealed.keyVersion,
        bidCommitment,
        idempotencyKey: `open-idem-${bidId}`,
        countryCode: "CO",
      }),
    );
    if (opts.approval !== "none") {
      const expired = opts.approval === "expired";
      const requestedAt = new Date(Date.now() - (expired ? 2 * DAY : 0));
      const expiresAt = new Date(Date.now() + (expired ? -DAY : DAY));
      await ownerTx(coC, (tx) =>
        tx.insert(bidOpeningApprovals).values({
          copropertyId: coC,
          bidId,
          openerUserId: opts.opener?.userId ?? pres,
          openerRole: opts.opener?.role ?? "presidente_consejo",
          idempotencyKey: `open-req-${bidId}`,
          requestedAt,
          expiresAt,
        }),
      );
    }
    return bidId;
  }

  /**
   * Calls vendor_open_bid_countersigned as the session user `session` (the countersigner's own session). `copropertyId` is
   * the p_coproperty_id argument (default coC); the session's scope is `scope` (default coC). The countersigner argument
   * defaults to the session user, and the declared role to secretario_consejo. The commitment defaults to the value the
   * application recomputes for the amount, currency and reference of the fixture (what unsealing would give).
   */
  function callCountersign(
    session: string,
    bidId: string,
    args: {
      countersigner?: string;
      roleB?: string;
      copropertyId?: string;
      scope?: string;
      amount?: number;
      currency?: string;
      documentRef?: string;
      commitment?: string;
    } = {},
  ) {
    const amount = args.amount ?? 450_000_000;
    const copropertyId = args.copropertyId ?? coC;
    const commitment =
      args.commitment ??
      computeBidCommitment(
        testBidSealKeyring(),
        { copropertyId: coC, bidId, keyVersion: 1 },
        { amount_minor: 450_000_000, currency: "COP", document_ref: "COT-OPEN" },
      );
    return withTenantContext({ userId: session, copropertyId: args.scope ?? coC, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select vendor_open_bid_countersigned(
        ${copropertyId}::uuid,
        ${bidId}::uuid,
        ${args.countersigner ?? session}::text,
        ${args.roleB ?? "secretario_consejo"}::text,
        ${amount}::bigint,
        ${args.currency ?? "COP"}::char(3),
        ${args.documentRef ?? "COT-OPEN"}::text,
        ${commitment}::text
      )`),
    );
  }

  /** The constraint name of the refusal, or undefined when the call succeeds. */
  async function refusalOf(promise: Promise<unknown>): Promise<string | undefined> {
    try {
      await promise;
      return undefined;
    } catch (err) {
      return violatedConstraint(err) ?? `unnamed: ${String(err)}`;
    }
  }

  async function openingRows(bidId: string): Promise<number> {
    const rows = await ownerTx(coC, (tx) => tx.select({ id: bidOpenings.id }).from(bidOpenings).where(eq(bidOpenings.bidId, bidId)));
    return rows.length;
  }

  async function approvalRows(bidId: string): Promise<number> {
    const rows = await ownerTx(coC, (tx) =>
      tx.select({ id: bidOpeningApprovals.id }).from(bidOpeningApprovals).where(eq(bidOpeningApprovals.bidId, bidId)),
    );
    return rows.length;
  }

  async function auditRowsFor(userId: string): Promise<Array<{ action: string; user_id: string }>> {
    const rows = await ownerTx(coC, (tx) =>
      tx.execute(sql`select action, user_id from access_audit_log where coproperty_id = ${coC}::uuid and user_id = ${userId} and action = 'vendor.bid.open'`),
    );
    return rows as unknown as Array<{ action: string; user_id: string }>;
  }

  /**
   * The sealed read as the app role, for one session. Returns the columns the function returns, or the refusal name.
   */
  async function readSealedAs(session: string, bidId: string, copropertyId = coC) {
    try {
      const rows = (await withTenantContext({ userId: session, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
        tx.execute(sql`select * from vendor_read_sealed_bid(${copropertyId}::uuid, ${bidId}::uuid)`),
      )) as unknown as Array<Record<string, unknown>>;
      return { rows };
    } catch (err) {
      return { refused: violatedConstraint(err) ?? String(err) };
    }
  }

  /**
   * Owner write as the countersigner's context: the policy for the bid is the approval proof, so the owner's session names
   * the countersigner (app.user_id) to see the row. Used only to simulate an out-of-band change of the stored row.
   */
  async function ownerWriteAsCountersigner(bidId: string, values: { bidCommitment?: string }, asUser = sec) {
    await ownerTx(coC, async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${asUser}, true)`);
      await tx.update(vendorBids).set(values).where(eq(vendorBids.id, bidId));
    });
  }

  test("the app role cannot INSERT into bid_openings directly: permission denied", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const error = await withTenantContext({ userId: sec, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
      tx.insert(bidOpenings).values({
        copropertyId: coC,
        bidId,
        openedByRoleA: "presidente_consejo",
        openedByRoleB: "secretario_consejo",
        openedByUserIdA: pres,
        openedByUserIdB: sec,
        amountMinor: 1,
        currency: "COP",
        documentRef: "DIRECT",
        commitment: "a".repeat(64),
      }),
    ).then(
      () => "inserted",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(error).toMatch(/permission denied/i);
    expect(await openingRows(bidId)).toBe(0);
  });

  test("the functions are SECURITY DEFINER with a pinned search_path, executable by gestiaph_app only (no PUBLIC grant)", async () => {
    const rows = (await db.execute(sql`
      select p.proname as name, p.prosecdef as definer,
             coalesce(array_to_string(p.proconfig, ','), '') as config,
             has_function_privilege('gestiaph_app', p.oid, 'EXECUTE') as app_can_execute,
             (select count(*) from aclexplode(p.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_grants
        from pg_proc p
       where p.proname in ('vendor_open_bid_countersigned', 'vendor_read_sealed_bid', 'vendor_bid_countersignable')`)) as unknown as Array<{
      name: string;
      definer: boolean;
      config: string;
      app_can_execute: boolean;
      public_grants: number | string;
    }>;
    expect(rows.map((row) => row.name).sort()).toEqual(["vendor_bid_countersignable", "vendor_open_bid_countersigned", "vendor_read_sealed_bid"]);
    for (const row of rows) {
      expect(row.definer).toBe(true);
      expect(row.config).toContain("search_path=");
      expect(row.app_can_execute).toBe(true);
      expect(Number(row.public_grants)).toBe(0);
    }
  });

  test("every SECURITY DEFINER function of the opening path carries lock_timeout and idle_in_transaction_session_timeout (P2a, T-31)", async () => {
    const rows = (await db.execute(sql`
      select p.proname as name, coalesce(array_to_string(p.proconfig, ','), '') as config
        from pg_proc p
       where p.proname in ('vendor_open_bid_countersigned', 'vendor_read_sealed_bid', 'vendor_bid_countersignable',
                           'vendor_bid_approval_proof', 'vendor_bid_integrity_coproperties',
                           'vendor_lock_opener_membership', 'vendor_replace_expired_bid_approval')
         and p.prosecdef`)) as unknown as Array<{ name: string; config: string }>;
    expect(rows.map((row) => row.name).sort()).toEqual([
      "vendor_bid_approval_proof",
      "vendor_bid_countersignable",
      "vendor_bid_integrity_coproperties",
      "vendor_lock_opener_membership",
      "vendor_open_bid_countersigned",
      "vendor_read_sealed_bid",
      "vendor_replace_expired_bid_approval",
    ]);
    for (const row of rows) {
      expect(row.config).toContain("lock_timeout=2s");
      expect(row.config).toContain("idle_in_transaction_session_timeout=10s");
    }
  });

  test("happy path: one opening row, the approval removed, one vendor.bid.open audit row for the countersigner", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const result = await callCountersign(sec, bidId);
    expect(result).toHaveLength(1);

    expect(await openingRows(bidId)).toBe(1);
    expect(await approvalRows(bidId)).toBe(0);
    const [opened] = await ownerTx(coC, (tx) =>
      tx
        .select({ a: bidOpenings.openedByUserIdA, b: bidOpenings.openedByUserIdB, roleA: bidOpenings.openedByRoleA, roleB: bidOpenings.openedByRoleB, amount: bidOpenings.amountMinor })
        .from(bidOpenings)
        .where(eq(bidOpenings.bidId, bidId)),
    );
    expect(opened).toEqual({ a: pres, b: sec, roleA: "presidente_consejo", roleB: "secretario_consejo", amount: 450_000_000 });

    const audit = await auditRowsFor(sec);
    expect(audit).toHaveLength(1);
    expect(audit[0]!.user_id).toBe(sec);
  });

  test("CEO condition 1: the happy path stores the validated commitment in bid_openings.commitment, equal to the sealed bid's", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    await callCountersign(sec, bidId);
    const [row] = await ownerTx(coC, (tx) =>
      tx
        .select({ commitment: bidOpenings.commitment, bidCommitment: vendorBids.bidCommitment })
        .from(bidOpenings)
        .innerJoin(vendorBids, eq(vendorBids.id, bidOpenings.bidId))
        .where(eq(bidOpenings.bidId, bidId)),
    );
    expect(row!.commitment).toMatch(/^[0-9a-f]{64}$/);
    expect(row!.commitment).toBe(row!.bidCommitment);
  });

  test("CEO condition 1: the app role holds no column privilege on bid_openings.commitment, even after the opening (RN-4)", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    await callCountersign(sec, bidId);
    const error = await withTenantContext({ userId: sec, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select commitment from bid_openings where bid_id = ${bidId}::uuid`),
    ).then(
      () => "readable",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(error).toMatch(/permission denied/i);
  });

  test("T-38: a lone consejo member with his own user as opener and countersigner is refused: dual_approval_required", async () => {
    // The approval was requested by sec himself (secretario). Countersigning it as sec, declaring presidente: same person.
    const bidId = await fixtureBid({ closed: true, approval: "fresh", opener: { userId: sec, role: "secretario_consejo" } });
    expect(await refusalOf(callCountersign(sec, bidId, { roleB: "presidente_consejo" }))).toBe(
      "vendor_open_bid_countersigned.dual_approval_required",
    );
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("T-38: the same role twice is refused: the countersigner may not declare the opener's role", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" }); // opener pres (presidente)
    // bothRoles holds both consejo roles and is not the opener, but declares presidente, the opener's role.
    expect(await refusalOf(callCountersign(bothRoles, bidId, { roleB: "presidente_consejo" }))).toBe(
      "vendor_open_bid_countersigned.dual_approval_required",
    );
    expect(await approvalRows(bidId)).toBe(1);
    expect(await callCountersign(bothRoles, bidId, { roleB: "secretario_consejo" })).toHaveLength(1);
    expect(await approvalRows(bidId)).toBe(0);
  });

  test("a consejo member with NO pending approval is refused: not_requested, nothing written", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "none" });
    expect(await refusalOf(callCountersign(sec, bidId))).toBe("vendor_open_bid_countersigned.not_requested");
    expect(await openingRows(bidId)).toBe(0);
  });

  test("a lone consejo member cannot read the bid by setting the old countersign GUC: zero rows, no approval (T-20)", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "none" });
    const count = await withTenantContext({ userId: sec, copropertyId: coC, managementCompanyId: mcId }, async (tx) => {
      await tx.execute(sql`select set_config('app.vendor_countersign_bid_id', ${bidId}, true)`);
      const rows = (await tx.execute(sql`select count(*)::int as n from vendor_bids where id = ${bidId}::uuid`)) as unknown as Array<{ n: number }>;
      return rows[0]!.n;
    });
    expect(count).toBe(0);
    const viaRead = await readSealedAs(sec, bidId);
    expect(viaRead.refused).toBe("vendor_read_sealed_bid.not_requested");
  });

  test("the opener of a pending approval cannot read the sealed row either: the proof is for the countersigner only", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" }); // opener pres
    const viaGuc = await withTenantContext({ userId: pres, copropertyId: coC, managementCompanyId: mcId }, async (tx) => {
      await tx.execute(sql`select set_config('app.vendor_countersign_bid_id', ${bidId}, true)`);
      const rows = (await tx.execute(sql`select count(*)::int as n from vendor_bids where id = ${bidId}::uuid`)) as unknown as Array<{ n: number }>;
      return rows[0]!.n;
    });
    expect(viaGuc).toBe(0);
    expect((await readSealedAs(pres, bidId)).refused).toBe("vendor_read_sealed_bid.not_requested");
  });

  test("vendor_read_sealed_bid returns the sealed columns for the countersigner, never the stored commitment (CEO: limit RN-4)", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const read = await readSealedAs(sec, bidId);
    expect(read.refused).toBeUndefined();
    const row = read.rows![0]!;
    expect(Object.keys(row).sort()).toEqual(["closes_at", "invitation_id", "key_version", "sealed_payload_enc"]);
    expect(String(row.sealed_payload_enc).startsWith("v1:")).toBe(true);
    expect(JSON.stringify(row)).not.toMatch(/^[0-9a-f]{64}$/);
  });

  test("CISO item 1: vendor_read_sealed_bid before closes_at raises vendor_read_sealed_bid.before_close, even with the approval pending", async () => {
    const bidId = await fixtureBid({ closed: false, approval: "fresh" });
    const read = await readSealedAs(sec, bidId);
    expect(read.refused).toBe("vendor_read_sealed_bid.before_close");
    expect(read.rows).toBeUndefined();
  });

  test("CISO item 1: vendor_read_sealed_bid after closes_at returns the row to the countersigner", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const read = await readSealedAs(sec, bidId);
    expect(read.refused).toBeUndefined();
    expect(read.rows).toHaveLength(1);
  });

  test("CEO 2026-12-11 (C): vendor_bid_countersignable refuses with now() <= closes_at, even with the approval pending; true only after closes_at", async () => {
    const pending = await fixtureBid({ closed: false, approval: "fresh" });
    const probe = (bidId: string, closesAt: ReturnType<typeof sql>) =>
      withTenantContext({ userId: sec, copropertyId: coC, managementCompanyId: mcId }, async (tx) => {
        const rows = (await tx.execute(
          sql`select vendor_bid_countersignable(${coC}::uuid, ${bidId}::uuid, ${closesAt}) as ok`,
        )) as unknown as Array<{ ok: boolean }>;
        return rows[0]!.ok;
      });
    expect(await probe(pending, sql`now() + interval '1 day'`)).toBe(false); // window still open, proof pending
    expect(await probe(pending, sql`now()`)).toBe(false); // now() <= closes_at at equality
    expect(await probe(pending, sql`null::timestamptz`)).toBe(false); // no window at all: refused
    expect(await probe(pending, sql`now() - interval '1 day'`)).toBe(true); // window passed, proof holds
    const none = await fixtureBid({ closed: true, approval: "none" });
    expect(await probe(none, sql`now() - interval '1 day'`)).toBe(false); // window passed, but no approval: refused
  });

  test("CISO item 1: the before-close refusal of the read still needs the approval proof first: not_requested, not before_close", async () => {
    const bidId = await fixtureBid({ closed: false, approval: "none" });
    expect((await readSealedAs(sec, bidId)).refused).toBe("vendor_read_sealed_bid.not_requested");
  });

  test("the app role holds no column privilege on bid_commitment: the countersigner cannot copy the stored commitment", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const error = await withTenantContext({ userId: sec, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select bid_commitment from vendor_bids where id = ${bidId}::uuid`),
    ).then(
      () => "readable",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(error).toMatch(/permission denied/i);
  });

  test("refuses an opening before closes_at: before_close, nothing written, the approval stays pending", async () => {
    const bidId = await fixtureBid({ closed: false, approval: "fresh" });
    const auditBefore = (await auditRowsFor(sec)).length;
    expect(await refusalOf(callCountersign(sec, bidId))).toBe("vendor_open_bid_countersigned.before_close");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
    expect((await auditRowsFor(sec)).length).toBe(auditBefore);
  });

  test("an expired approval is refused: expired, nothing written, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "expired" });
    expect(await refusalOf(callCountersign(sec, bidId))).toBe("vendor_open_bid_countersigned.expired");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("a non-member opener is refused: opener_not_member (the opener no longer holds his role), the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh", opener: { userId: outsider, role: "secretario_consejo" } });
    // outsider is a secretario of coD only: the approval names him as coC's secretario.
    expect(await refusalOf(callCountersign(pres, bidId, { roleB: "presidente_consejo" }))).toBe(
      "vendor_open_bid_countersigned.opener_not_member",
    );
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("a countersigner who is not a consejo member of this coproperty is refused: not_consejo", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // outsider is a secretario of coD: the declared role is not held in coC (RN-4, D-3).
    expect(await refusalOf(callCountersign(outsider, bidId, { scope: coC, copropertyId: coC }))).toBe(
      "vendor_open_bid_countersigned.not_consejo",
    );
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("admin_ph and staff, who hold no consejo role, cannot countersign: not_consejo, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    expect(await refusalOf(callCountersign(admin, bidId, { roleB: "secretario_consejo" }))).toBe("vendor_open_bid_countersigned.not_consejo");
    expect(await refusalOf(callCountersign(admin, bidId, { roleB: "admin_ph" }))).toBe("vendor_open_bid_countersigned.not_consejo");
    expect(await refusalOf(callCountersign(staffUser, bidId, { roleB: "secretario_consejo" }))).toBe("vendor_open_bid_countersigned.not_consejo");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("a consejo member declaring a role outside the consejo (tesorero) is refused: not_consejo, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    expect(await refusalOf(callCountersign(sec, bidId, { roleB: "tesorero_consejo" }))).toBe("vendor_open_bid_countersigned.not_consejo");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("a session user that is not the named countersigner is refused: countersigner_mismatch, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // The session is pres, but the call names sec as the countersigner: a forged party.
    expect(await refusalOf(callCountersign(pres, bidId, { countersigner: sec }))).toBe(
      "vendor_open_bid_countersigned.countersigner_mismatch",
    );
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("a consejo member of another coproperty cannot countersign: the scope argument must be the session's (vendor_open_bid_countersigned.scope)", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // Session scoped to coC names coD as the opening's coproperty.
    expect(await refusalOf(callCountersign(sec, bidId, { copropertyId: coD, scope: coC }))).toBe("vendor_open_bid_countersigned.scope");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("a foreign-tenant bid id is refused: in coD there is no approval for a coC bid, not_requested; nothing is written to coC", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // outsider is a secretario of coD. The call is scoped to coD and names the coC bid: no approval in coD, so refused.
    expect(await refusalOf(callCountersign(outsider, bidId, { scope: coD, copropertyId: coD }))).toBe(
      "vendor_open_bid_countersigned.not_requested",
    );
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("a commitment that differs from the stored one is refused: commitment_mismatch, nothing written, the approval pending", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const auditBefore = (await auditRowsFor(sec)).length;
    expect(await refusalOf(callCountersign(sec, bidId, { commitment: "f".repeat(64) }))).toBe(
      "vendor_open_bid_countersigned.commitment_mismatch",
    );
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
    expect((await auditRowsFor(sec)).length).toBe(auditBefore);
  });

  test("the commitment for other values (amount changed) is refused by the function: it compares, it does not recompute", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // The commitment of the stored values, passed with a different amount: the function compares the commitment only, so the
    // app must pass the commitment it recomputed from the values it unsealed. Passing the app's commitment for amount 1 fails.
    const forgedCommitment = computeBidCommitment(
      testBidSealKeyring(),
      { copropertyId: coC, bidId, keyVersion: 1 },
      { amount_minor: 1, currency: "COP", document_ref: "COT-OPEN" },
    );
    expect(await refusalOf(callCountersign(sec, bidId, { amount: 1, commitment: forgedCommitment }))).toBe(
      "vendor_open_bid_countersigned.commitment_mismatch",
    );
    expect(await openingRows(bidId)).toBe(0);
  });

  test("a stored commitment changed by an owner write is refused, and the bid stays sealed with the approval pending", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    await ownerWriteAsCountersigner(bidId, { bidCommitment: "0".repeat(64) });
    expect(await refusalOf(callCountersign(sec, bidId))).toBe("vendor_open_bid_countersigned.commitment_mismatch");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("the approval is deleted only when the opening succeeds: a refusal raised after the checks leaves it pending", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // The last refusal before the write is the commitment: it raises, so the DELETE and the INSERT never run.
    expect(await refusalOf(callCountersign(sec, bidId, { commitment: "e".repeat(64) }))).toBe(
      "vendor_open_bid_countersigned.commitment_mismatch",
    );
    expect(await approvalRows(bidId)).toBe(1);
    expect(await callCountersign(sec, bidId)).toHaveLength(1);
    expect(await approvalRows(bidId)).toBe(0);
  });

  test("the one audit row of a successful opening names both openers, their roles and the bid (P2b)", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    await callCountersign(sec, bidId);
    const rows = (await ownerTx(coC, (tx) =>
      tx.execute(sql`select user_id, details from access_audit_log
                     where coproperty_id = ${coC}::uuid and action = 'vendor.bid.open' and details->>'bid_id' = ${bidId}`),
    )) as unknown as Array<{ user_id: string; details: Record<string, string> }>;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.user_id).toBe(sec);
    expect(rows[0]!.details).toEqual({
      bid_id: bidId,
      opener_user_id_a: pres,
      opener_role_a: "presidente_consejo",
      opener_user_id_b: sec,
      opener_role_b: "secretario_consejo",
    });
  });

  test("CISO P2: the app role cannot DELETE a pending approval, not even its own: permission denied, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const error = await withTenantContext({ userId: pres, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
      tx.delete(bidOpeningApprovals).where(eq(bidOpeningApprovals.bidId, bidId)),
    ).then(
      () => "deleted",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(error).toMatch(/permission denied/i);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("CISO P2: gestiaph_app holds no DELETE privilege on bid_opening_approvals (catalog check)", async () => {
    const rows = (await db.execute(sql`
      select has_table_privilege('gestiaph_app', 'bid_opening_approvals', 'DELETE') as can_delete,
             has_table_privilege('gestiaph_app', 'bid_opening_approvals', 'SELECT') as can_select`)) as unknown as Array<{ can_delete: boolean; can_select: boolean }>;
    expect(rows[0]).toEqual({ can_delete: false, can_select: true });
  });

  test("the removed separate steps are gone: vendor_consume_bid_approval and vendor_open_bid do not exist", async () => {
    const rows = (await db.execute(sql`
      select p.proname as name from pg_proc p where p.proname in ('vendor_consume_bid_approval', 'vendor_open_bid')`)) as unknown as Array<{ name: string }>;
    expect(rows).toEqual([]);
  });

  test("replacing an expired approval writes ONE vendor.bid.open_request_cancelled row naming both openers", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "expired" });
    const [replaced] = (await withTenantContext({ userId: sec, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select vendor_replace_expired_bid_approval(${coC}::uuid, ${bidId}::uuid, ${sec}::text, 'secretario_consejo'::text) as ok`),
    )) as unknown as Array<{ ok: boolean }>;
    expect(replaced!.ok).toBe(true);
    expect(await approvalRows(bidId)).toBe(0);

    const rows = (await ownerTx(coC, (tx) =>
      tx.execute(sql`select user_id, details from access_audit_log
                     where coproperty_id = ${coC}::uuid and action = 'vendor.bid.open_request_cancelled' and details->>'bid_id' = ${bidId}`),
    )) as unknown as Array<{ user_id: string; details: Record<string, string> }>;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.user_id).toBe(sec);
    expect(rows[0]!.details).toEqual({
      bid_id: bidId,
      reason: "expired",
      opener_user_id_a: pres,
      opener_role_a: "presidente_consejo",
      opener_user_id_b: sec,
      opener_role_b: "secretario_consejo",
    });
  });

  test("a pending approval is never replaced: the function returns false and writes no audit row", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const [replaced] = (await withTenantContext({ userId: sec, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select vendor_replace_expired_bid_approval(${coC}::uuid, ${bidId}::uuid, ${sec}::text, 'secretario_consejo'::text) as ok`),
    )) as unknown as Array<{ ok: boolean }>;
    expect(replaced!.ok).toBe(false);
    expect(await approvalRows(bidId)).toBe(1);
    const rows = await ownerTx(coC, (tx) =>
      tx.execute(sql`select 1 from access_audit_log where action = 'vendor.bid.open_request_cancelled' and details->>'bid_id' = ${bidId}`),
    );
    expect(rows).toHaveLength(0);
  });

  test("the replacement requester must be the session user: requester_mismatch, the expired approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "expired" });
    expect(
      await refusalOf(
        withTenantContext({ userId: pres, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
          tx.execute(sql`select vendor_replace_expired_bid_approval(${coC}::uuid, ${bidId}::uuid, ${sec}::text, 'secretario_consejo'::text)`),
        ),
      ),
    ).toBe("vendor_replace_expired_bid_approval.requester_mismatch");
    expect(await approvalRows(bidId)).toBe(1);
  });
});
