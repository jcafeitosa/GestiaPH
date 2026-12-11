// M43 vendor_open_bid (migration 0085), tested directly against Postgres: the one writer of bid_openings. Runs only when
// TEST_DATABASE_URL is set. Covers the grant (the app role cannot INSERT bid_openings), the function's own checks (each
// refusal by its constraint name, nothing written), and the happy path (one opening row, one audit row, approval consumed).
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
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const DAY = 86_400_000;

describe.skipIf(!enabled)("vendor_open_bid (Postgres, migration 0085)", () => {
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
    await ownerInsertManagementCompanies({ id: mcId, legalName: "vendor_open_bid test" });
    await ownerInsertCoproperties([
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
   * Calls vendor_open_bid as the session user `session` (the countersigner's own session), scoped to `scope` (default coC).
   * `copropertyId` is the p_coproperty_id argument (default coC).
   */
  function callOpen(
    session: string,
    bidId: string,
    args: {
      roleA?: string;
      userA?: string;
      roleB?: string;
      userB?: string;
      copropertyId?: string;
      scope?: string;
      amount?: number;
      /** Commitment passed to the function. Default: the one the bid was stored with (the app's verified value). */
      commitment?: string;
      /** Skips vendor_consume_bid_approval: calls the opening on its own (must be refused, CISO P2). */
      skipConsume?: boolean;
    } = {},
  ) {
    const amount = args.amount ?? 450_000_000;
    const commitment =
      args.commitment ??
      computeBidCommitment(
        testBidSealKeyring(),
        { copropertyId: args.copropertyId ?? coC, bidId, keyVersion: 1 },
        { amount_minor: amount, currency: "COP", document_ref: "COT-OPEN" },
      );
    // The countersignature's order: consume the approval (as the countersigner, the session user), then open, in one
    // transaction. A refusal in either step rolls both back, so the approval stays pending.
    return withTenantContext({ userId: session, copropertyId: args.scope ?? coC, managementCompanyId: mcId }, async (tx) => {
      if (!args.skipConsume) {
        await tx.execute(
          sql`select * from vendor_consume_bid_approval(${args.copropertyId ?? coC}::uuid, ${bidId}::uuid, ${session}::text, ${args.roleB ?? "secretario_consejo"}::text)`,
        );
      }
      return tx.execute(sql`select vendor_open_bid(
        ${args.copropertyId ?? coC}::uuid,
        ${bidId}::uuid,
        ${args.roleA ?? "presidente_consejo"}::text,
        ${args.userA ?? pres}::text,
        ${args.roleB ?? "secretario_consejo"}::text,
        ${args.userB ?? session}::text,
        ${amount}::bigint,
        'COP'::char(3),
        'COT-OPEN'::text,
        ${commitment}::text
      )`);
    });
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
      }),
    ).then(
      () => "inserted",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(error).toMatch(/permission denied/i);
    expect(await openingRows(bidId)).toBe(0);
  });

  test("the function is SECURITY DEFINER with a pinned search_path, executable by gestiaph_app only", async () => {
    const rows = (await db.execute(sql`
      select p.prosecdef as definer,
             coalesce(array_to_string(p.proconfig, ','), '') as config,
             has_function_privilege('gestiaph_app', p.oid, 'EXECUTE') as app_can_execute,
             (select count(*) from aclexplode(p.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_grants
        from pg_proc p
       where p.proname = 'vendor_open_bid'`)) as unknown as Array<{ definer: boolean; config: string; app_can_execute: boolean; public_grants: number | string }>;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.definer).toBe(true);
    expect(rows[0]!.config).toContain("search_path=");
    expect(rows[0]!.app_can_execute).toBe(true);
    expect(Number(rows[0]!.public_grants)).toBe(0);
  });

  test("happy path: one opening row, the approval consumed, one vendor.bid.open audit row for the countersigner", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const result = await callOpen(sec, bidId);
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

  test("refuses a non-member opener: opener_not_member, nothing written, the approval stays pending", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh", opener: { userId: outsider, role: "secretario_consejo" } });
    const auditBefore = (await auditRowsFor(pres)).length;
    expect(await refusalOf(callOpen(pres, bidId, { roleA: "secretario_consejo", userA: outsider, roleB: "presidente_consejo" }))).toBe(
      "vendor_open_bid.opener_not_member",
    );
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
    expect((await auditRowsFor(pres)).length).toBe(auditBefore);
  });

  test("refuses a countersigner who is not a member of this coproperty: opener_not_member", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // outsider is a secretario of coD only: the declared countersign role is not held in coC (RN-4, D-3).
    expect(await refusalOf(callOpen(outsider, bidId, { roleA: "presidente_consejo", userA: pres, roleB: "secretario_consejo", userB: outsider }))).toBe(
      "vendor_consume_bid_approval.not_consejo",
    );
    expect(await openingRows(bidId)).toBe(0);
  });

  test("refuses the same user twice: dual_approval_required", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // The countersigner is the opener (and holds the opener's role): consumption refuses it first (the opening's own pair
    // check is the second line).
    expect(await refusalOf(callOpen(pres, bidId, { roleA: "presidente_consejo", userA: pres, roleB: "presidente_consejo", userB: pres }))).toBe(
      "vendor_consume_bid_approval.dual_approval_required",
    );
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("refuses an expired approval: vendor_consume_bid_approval.expired, nothing written, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "expired" });
    expect(await refusalOf(callOpen(sec, bidId))).toBe("vendor_consume_bid_approval.expired");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("refuses an opening before closes_at: vendor_open_bid.before_close, nothing written, the approval stays pending", async () => {
    const bidId = await fixtureBid({ closed: false, approval: "fresh" });
    const auditBefore = (await auditRowsFor(sec)).length;
    expect(await refusalOf(callOpen(sec, bidId))).toBe("vendor_open_bid.before_close");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
    expect((await auditRowsFor(sec)).length).toBe(auditBefore);
  });

  test("refuses a countersigner that is not the session user: vendor_open_bid.countersigner_mismatch", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // The session is sec and consumes; the call names tesorero (not the session user) as the countersigner: a forged party.
    expect(await refusalOf(callOpen(sec, bidId, { roleA: "presidente_consejo", userA: pres, roleB: "secretario_consejo", userB: tesorero }))).toBe(
      "vendor_open_bid.countersigner_mismatch",
    );
    expect(await openingRows(bidId)).toBe(0);
  });

  test("refuses an opener that does not match the approval: the approval is kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // sec consumes as secretario (the approval expects the other role); the call names sec as the opener, not pres.
    expect(await refusalOf(callOpen(sec, bidId, { roleA: "presidente_consejo", userA: sec, roleB: "secretario_consejo", userB: sec }))).toBe(
      "vendor_open_bid.approval_mismatch",
    );
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("refuses a bid with no pending approval: vendor_consume_bid_approval.not_requested", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "none" });
    expect(await refusalOf(callOpen(sec, bidId))).toBe("vendor_consume_bid_approval.not_requested");
    expect(await openingRows(bidId)).toBe(0);
  });

  test("refuses a coproperty argument other than the session's scope: vendor_open_bid.scope, nothing written", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // The session is scoped to coC; the call names coD as the opening's coproperty.
    expect(await refusalOf(callOpen(sec, bidId, { copropertyId: coD, scope: coC }))).toBe("vendor_consume_bid_approval.scope");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("re-checks the stored commitment (P1a): a commitment that differs from the row is refused, nothing written", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const auditBefore = (await auditRowsFor(sec)).length;
    const wrong = "f".repeat(64);
    expect(await refusalOf(callOpen(sec, bidId, { commitment: wrong }))).toBe("vendor_open_bid.commitment_mismatch");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
    expect((await auditRowsFor(sec)).length).toBe(auditBefore);
  });

  test("a commitment for other values (amount changed) is refused by the function too", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // The values the app would unseal, if they had been changed: the function does not recompute, it compares.
    expect(await refusalOf(callOpen(sec, bidId, { amount: 1 }))).toBe("vendor_open_bid.commitment_mismatch");
    expect(await openingRows(bidId)).toBe(0);
  });

  test("the one audit row of a successful opening names both openers, their roles and the bid (P2b)", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    await callOpen(sec, bidId);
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

  test("every SECURITY DEFINER opening function carries lock_timeout and idle_in_transaction_session_timeout (P2a)", async () => {
    const rows = (await db.execute(sql`
      select p.proname as name, coalesce(array_to_string(p.proconfig, ','), '') as config
        from pg_proc p
       where p.proname in ('vendor_open_bid', 'vendor_lock_opener_membership', 'vendor_consume_bid_approval', 'vendor_replace_expired_bid_approval')
         and p.prosecdef`)) as unknown as Array<{ name: string; config: string }>;
    expect(rows.map((row) => row.name).sort()).toEqual([
      "vendor_consume_bid_approval",
      "vendor_lock_opener_membership",
      "vendor_open_bid",
      "vendor_replace_expired_bid_approval",
    ]);
    for (const row of rows) {
      expect(row.config).toContain("lock_timeout=2s");
      expect(row.config).toContain("idle_in_transaction_session_timeout=10s");
    }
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

  test("vendor_consume_bid_approval: the countersigner consumes the pending approval and gets the opener back", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    const rows = (await withTenantContext({ userId: sec, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select * from vendor_consume_bid_approval(${coC}::uuid, ${bidId}::uuid, ${sec}::text, 'secretario_consejo'::text)`),
    )) as unknown as Array<{ opener_user_id: string; opener_role: string }>;
    expect(rows).toEqual([{ opener_user_id: pres, opener_role: "presidente_consejo" }]);
    expect(await approvalRows(bidId)).toBe(0);
  });

  test("a different session user cannot consume: countersigner_mismatch, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // The session is pres, but the call names sec as the countersigner.
    expect(
      await refusalOf(
        withTenantContext({ userId: pres, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
          tx.execute(sql`select * from vendor_consume_bid_approval(${coC}::uuid, ${bidId}::uuid, ${sec}::text, 'secretario_consejo'::text)`),
        ),
      ),
    ).toBe("vendor_consume_bid_approval.countersigner_mismatch");
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("the opener cannot consume his own approval: dual_approval_required, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    expect(
      await refusalOf(
        withTenantContext({ userId: pres, copropertyId: coC, managementCompanyId: mcId }, (tx) =>
          tx.execute(sql`select * from vendor_consume_bid_approval(${coC}::uuid, ${bidId}::uuid, ${pres}::text, 'presidente_consejo'::text)`),
        ),
      ),
    ).toBe("vendor_consume_bid_approval.dual_approval_required");
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("consumption is scoped: another coproperty's id is refused, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    expect(
      await refusalOf(
        withTenantContext({ userId: sec, copropertyId: coD, managementCompanyId: mcId }, (tx) =>
          tx.execute(sql`select * from vendor_consume_bid_approval(${coC}::uuid, ${bidId}::uuid, ${sec}::text, 'secretario_consejo'::text)`),
        ),
      ),
    ).toBe("vendor_consume_bid_approval.scope");
    expect(await approvalRows(bidId)).toBe(1);
  });

  // RN-4 (declared countersign role). The consume call checks the role under FOR SHARE, as the session user, in this coproperty.
  async function consumeAs(session: string, bidId: string, role: string, copropertyId = coC) {
    return refusalOf(
      withTenantContext({ userId: session, copropertyId, managementCompanyId: mcId }, (tx) =>
        tx.execute(sql`select * from vendor_consume_bid_approval(${coC}::uuid, ${bidId}::uuid, ${session}::text, ${role}::text)`),
      ),
    );
  }

  test("a non-consejo tenant member cannot consume: admin_ph and staff are refused as not_consejo, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    expect(await consumeAs(admin, bidId, "secretario_consejo")).toBe("vendor_consume_bid_approval.not_consejo");
    expect(await consumeAs(admin, bidId, "admin_ph")).toBe("vendor_consume_bid_approval.not_consejo");
    expect(await consumeAs(staffUser, bidId, "secretario_consejo")).toBe("vendor_consume_bid_approval.not_consejo");
    expect(await approvalRows(bidId)).toBe(1);
    expect(await openingRows(bidId)).toBe(0);
  });

  test("a consejo member of another coproperty cannot consume: not_consejo in this coproperty, the approval kept", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // outsider is a secretario of coD; the session is scoped to coC, where he holds no role.
    expect(await consumeAs(outsider, bidId, "secretario_consejo")).toBe("vendor_consume_bid_approval.not_consejo");
    expect(await approvalRows(bidId)).toBe(1);
  });

  test("a consejo member can consume, but only with a consejo role he holds here: the other consejo role is not_consejo", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    // sec holds secretario only; declaring presidente (the opener's role) is not a role he holds.
    expect(await consumeAs(sec, bidId, "presidente_consejo")).toBe("vendor_consume_bid_approval.not_consejo");
    expect(await consumeAs(sec, bidId, "tesorero_consejo")).toBe("vendor_consume_bid_approval.not_consejo");
    expect(await approvalRows(bidId)).toBe(1);
    expect(await consumeAs(sec, bidId, "secretario_consejo")).toBeUndefined();
    expect(await approvalRows(bidId)).toBe(0);
  });

  test("the declared countersign role must be the role the approval expects (the other consejo role): same role is dual_approval_required", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" }); // opener pres, presidente
    // bothRoles holds both roles and is not the opener, but declares the opener's role: two roles, not two different ones.
    expect(await consumeAs(bothRoles, bidId, "presidente_consejo")).toBe("vendor_consume_bid_approval.dual_approval_required");
    expect(await approvalRows(bidId)).toBe(1);
    expect(await consumeAs(bothRoles, bidId, "secretario_consejo")).toBeUndefined();
    expect(await approvalRows(bidId)).toBe(0);
  });

  test("the opening refuses to run without a consumed approval: vendor_open_bid.not_requested, nothing written", async () => {
    const bidId = await fixtureBid({ closed: true, approval: "fresh" });
    expect(await refusalOf(callOpen(sec, bidId, { skipConsume: true }))).toBe("vendor_open_bid.not_requested");
    expect(await openingRows(bidId)).toBe(0);
    expect(await approvalRows(bidId)).toBe(1);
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
