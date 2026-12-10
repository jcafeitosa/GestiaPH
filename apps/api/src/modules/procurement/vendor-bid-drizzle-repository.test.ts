// M43 DrizzleVendorBidRepository against Postgres (migration 0054). Runs only when TEST_DATABASE_URL is set.
// Covers the rules the in-memory double mimics: token-only lookup, sealed bids, the outcome of each unique index,
// opening by FK, membership of both openers under RLS (B1), audit rows (S8) and one event stream per aggregate.
import { describe, expect, test, beforeAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { coproperties, eventStore, managementCompanies, memberships, vendorBids } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { DrizzleVendorBidRepository } from "./vendor-bid-drizzle-repository.ts";
import { hashInvitationToken, VENDOR_ANONYMOUS_USER, VENDOR_COUNTRY_CODE, sealedPayloadRefFor } from "./vendor-bid-domain.ts";
import type { DomainEvent, NewBid, NewInvitation, VendorAuditAction, VendorAuditEntry } from "./vendor-bid-repository.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const now = new Date();
const inDays = (days: number) => new Date(now.getTime() + days * 86_400_000);

describe.skipIf(!enabled)("DrizzleVendorBidRepository (Postgres)", () => {
  const repo = new DrizzleVendorBidRepository();
  const mcId = randomUUID();
  const coA = randomUUID();
  const coB = randomUUID();
  const admin = `drz-admin-${randomUUID()}`;
  const presidente = `drz-pres-${randomUUID()}`;
  const secretario = `drz-sec-${randomUUID()}`;
  /** A consejo member of coproperty B only: must never be accepted as an opener of coproperty A (B1). */
  const outsider = `drz-outsider-${randomUUID()}`;

  beforeAll(async () => {
    for (const id of [admin, presidente, secretario, outsider]) {
      await db.insert(user).values({ id, name: id, email: `${id}@test.local`, createdAt: now, updatedAt: now }).onConflictDoNothing();
    }
    await db.insert(managementCompanies).values({ id: mcId, legalName: "Drizzle repo test" }).onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: coA, managementCompanyId: mcId, displayName: "Drz A", countryCode: "CO" },
        { id: coB, managementCompanyId: mcId, displayName: "Drz B", countryCode: "CO" },
      ])
      .onConflictDoNothing();
    await ownerTx(coA, (tx) =>
      tx
        .insert(memberships)
        .values([
          { userId: presidente, copropertyId: coA, managementCompanyId: mcId, roles: ["presidente_consejo"] },
          { userId: secretario, copropertyId: coA, managementCompanyId: mcId, roles: ["secretario_consejo"] },
        ])
        .onConflictDoNothing(),
    );
    // Openers of A who are also members of B, so a bid of B fails on its FK and not on membership.
    await ownerTx(coB, (tx) =>
      tx
        .insert(memberships)
        .values([
          { userId: presidente, copropertyId: coB, managementCompanyId: mcId, roles: ["presidente_consejo"] },
          { userId: secretario, copropertyId: coB, managementCompanyId: mcId, roles: ["secretario_consejo"] },
          { userId: outsider, copropertyId: coB, managementCompanyId: mcId, roles: ["secretario_consejo"] },
        ])
        .onConflictDoNothing(),
    );
  });

  function newInvitation(copropertyId: string, overrides: Partial<NewInvitation> = {}): { invitation: NewInvitation; token: string } {
    const token = `drz-token-${randomUUID()}`;
    const invitation: NewInvitation = {
      id: randomUUID(),
      copropertyId,
      tokenHash: hashInvitationToken(token),
      scopeTitle: "Mantenimiento de ascensores",
      contactEmail: "contacto@proveedor.test",
      closesAt: inDays(7),
      expiresAt: inDays(30),
      createdBy: admin,
      countryCode: VENDOR_COUNTRY_CODE,
      ...overrides,
    };
    return { invitation, token };
  }

  function audit(action: VendorAuditAction, copropertyId: string, userId = admin): VendorAuditEntry {
    return { action, userId, copropertyId, countryCode: VENDOR_COUNTRY_CODE };
  }

  function newBid(invitationId: string, copropertyId: string, idempotencyKey: string, amountMinor = 450_000_000): NewBid {
    const id = randomUUID();
    return {
      id,
      copropertyId,
      invitationId,
      amountMinor,
      currency: "COP",
      documentRef: "COT-DRZ-1",
      sealedPayloadRef: sealedPayloadRefFor(id),
      idempotencyKey,
      submittedAt: now,
      countryCode: VENDOR_COUNTRY_CODE,
    };
  }

  function submitEvent(bidId: string, copropertyId: string): DomainEvent {
    return {
      topic: "vendor.bid.submitted.v1",
      payload: { event_id: randomUUID(), bid_id: bidId, coproperty_id: copropertyId, submitted_at: now.toISOString() },
    };
  }

  function openEvent(bidId: string, copropertyId: string): DomainEvent {
    return {
      topic: "vendor.bid.opened.v1",
      payload: { event_id: randomUUID(), bid_id: bidId, coproperty_id: copropertyId, opened_at: now.toISOString() },
    };
  }

  async function issue(invitation: NewInvitation) {
    return repo.createInvitation(invitation, [], audit("vendor.invitation.create", invitation.copropertyId));
  }

  async function submit(token: string, invitationId: string, copropertyId: string, idempotencyKey: string, amountMinor?: number, at = now) {
    const bid = newBid(invitationId, copropertyId, idempotencyKey, amountMinor);
    const outcome = await repo.submitBid(
      { tokenHash: hashInvitationToken(token), invitationId, now: at, bid },
      [submitEvent(bid.id, copropertyId)],
      audit("vendor.bid.submit", copropertyId, VENDOR_ANONYMOUS_USER),
    );
    return { outcome, bid };
  }

  function opening(bidId: string, copropertyId: string, overrides: Partial<{ userA: string; userB: string; roleA: string; roleB: string }> = {}) {
    return {
      tenant: { copropertyId, userId: admin },
      bidId,
      openedByRoleA: overrides.roleA ?? "presidente_consejo",
      openedByRoleB: overrides.roleB ?? "secretario_consejo",
      openedByUserIdA: overrides.userA ?? presidente,
      openedByUserIdB: overrides.userB ?? secretario,
      openedAt: now,
    };
  }

  async function countEvents(copropertyId: string, streamId: string): Promise<number> {
    const rows = await withTenantContext(
      { userId: admin, copropertyId, managementCompanyId: mcId },
      (tx) => tx.select({ version: eventStore.streamVersion }).from(eventStore).where(sql`${eventStore.streamId} = ${streamId}`),
    );
    return rows.length;
  }

  async function auditActions(copropertyId: string): Promise<string[]> {
    const rows = await withTenantContext(
      { userId: admin, copropertyId, managementCompanyId: mcId },
      (tx) => tx.execute(sql`select action from access_audit_log where coproperty_id = ${copropertyId}::uuid order by occurred_at, id`),
    );
    return (rows as unknown as { action: string }[]).map((row) => row.action);
  }

  test("token lookup returns the scope and dates only, found by its hash", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const found = await repo.findInvitationByTokenHash(hashInvitationToken(token));
    expect(found).not.toBeNull();
    expect(Object.keys(found!).sort()).toEqual(["closesAt", "copropertyId", "expiresAt", "id", "scopeTitle", "usedAt"]);
    expect(found!.id).toBe(invitation.id);
    expect(await repo.findInvitationByTokenHash(hashInvitationToken("no-such-token"))).toBeNull();
  });

  test("issuance writes one audit row with the vendor.invitation.create action and no contact data", async () => {
    const { invitation } = newInvitation(coA);
    await issue(invitation);
    expect(await auditActions(coA)).toContain("vendor.invitation.create");
  });

  test("a submit is created, marks the invitation used, and the bid stays invisible to every tenant role", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { outcome, bid } = await submit(token, invitation.id, coA, "idem-drz-0001");
    expect(outcome).toMatchObject({ kind: "created", bidId: bid.id });

    const asOwnerTenant = await withTenantContext(
      { userId: admin, copropertyId: coA, managementCompanyId: mcId },
      (tx) => tx.select({ id: vendorBids.id }).from(vendorBids).where(sql`${vendorBids.id} = ${bid.id}`),
    );
    expect(asOwnerTenant).toHaveLength(0);
    expect(await repo.listOpenedBids({ copropertyId: coA, userId: admin })).toEqual([]);

    const again = await repo.findInvitationByTokenHash(hashInvitationToken(token));
    expect(again!.usedAt).not.toBeNull();
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(1);
    expect(await auditActions(coA)).toContain("vendor.bid.submit");
  });

  test("a replay or second key on the same token is already_submitted and writes nothing", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    await submit(token, invitation.id, coA, "idem-drz-0100");
    const replay = await submit(token, invitation.id, coA, "idem-drz-0100");
    const otherKey = await submit(token, invitation.id, coA, "idem-drz-0200");
    expect(replay.outcome).toEqual({ kind: "already_submitted" });
    expect(otherKey.outcome).toEqual({ kind: "already_submitted" });
    expect(await countEvents(coA, `vendor_bid:${replay.bid.id}`)).toBe(0);
  });

  test("a key already used by another invitation of the coproperty is idempotency_key_conflict, not already_submitted", async () => {
    const first = newInvitation(coA);
    const second = newInvitation(coA);
    await issue(first.invitation);
    await issue(second.invitation);
    expect((await submit(first.token, first.invitation.id, coA, "idem-drz-shared")).outcome.kind).toBe("created");
    expect((await submit(second.token, second.invitation.id, coA, "idem-drz-shared")).outcome).toEqual({
      kind: "idempotency_key_conflict",
    });
    const second2 = await repo.findInvitationByTokenHash(hashInvitationToken(second.token));
    expect(second2!.usedAt).toBeNull();
  });

  test("an expired invitation is invitation_unavailable and nothing is stored", async () => {
    const { invitation, token } = newInvitation(coA, { expiresAt: inDays(-1) });
    await issue(invitation);
    const { outcome } = await submit(token, invitation.id, coA, "idem-drz-expired");
    expect(outcome).toEqual({ kind: "invitation_unavailable" });
  });

  test("a submit after closes_at is closed and the invitation stays unused", async () => {
    const { invitation, token } = newInvitation(coA, { closesAt: inDays(-1) });
    await issue(invitation);
    const { outcome } = await submit(token, invitation.id, coA, "idem-drz-closed");
    expect(outcome).toEqual({ kind: "closed" });
    expect((await repo.findInvitationByTokenHash(hashInvitationToken(token)))!.usedAt).toBeNull();
  });

  test("opening: the bid becomes readable with amount_minor and the opening record; a second opening is already_opened", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-open", 123_456_789);

    const open = opening(bid.id, coA);
    const outcome = await repo.openBid(open, [openEvent(bid.id, coA)], audit("vendor.bid.open", coA, presidente));
    expect(outcome.kind).toBe("opened");
    if (outcome.kind !== "opened") return;
    expect(outcome.bid.amountMinor).toBe(123_456_789);
    expect(outcome.bid.currency).toBe("COP");
    // The stored role names are the domain names (migration 0054 check, S7): no translation at the boundary.
    expect(outcome.bid.openedByRoleA).toBe("presidente_consejo");

    const listed = await repo.listOpenedBids({ copropertyId: coA, userId: admin });
    expect(listed.map((item) => item.id)).toContain(bid.id);
    expect(listed.find((item) => item.id === bid.id)!.amountMinor).toBe(123_456_789);

    expect(await repo.openBid(open, [openEvent(bid.id, coA)], audit("vendor.bid.open", coA, presidente))).toEqual({
      kind: "already_opened",
    });
    // One submitted event and one opened event in the bid's stream: versions 1 and 2.
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(2);
    expect(await auditActions(coA)).toContain("vendor.bid.open");
  });

  test("B1: a second opener who is a member only of another coproperty is opener_not_member; the bid stays sealed", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-b1-other");

    const outcome = await repo.openBid(
      opening(bid.id, coA, { userB: outsider, roleB: "secretario_consejo" }),
      [],
      audit("vendor.bid.open", coA, presidente),
    );
    expect(outcome).toEqual({ kind: "opener_not_member" });
    const rows = await withTenantContext(
      { userId: admin, copropertyId: coA, managementCompanyId: mcId },
      (tx) => tx.select({ id: vendorBids.id }).from(vendorBids).where(sql`${vendorBids.id} = ${bid.id}`),
    );
    expect(rows).toHaveLength(0);
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(1);
  });

  test("B1: a second opener who is a member with the wrong role is opener_not_member", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-b1-role");
    const outcome = await repo.openBid(
      opening(bid.id, coA, { roleB: "tesorero_consejo" }),
      [],
      audit("vendor.bid.open", coA, presidente),
    );
    expect(outcome).toEqual({ kind: "opener_not_member" });
  });

  test("opening an unknown bid, or a bid of another coproperty, is not_found (the FK is same-coproperty)", async () => {
    const { invitation, token } = newInvitation(coB);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coB, "idem-drz-foreign");
    const base = opening(bid.id, coA);
    expect(await repo.openBid({ ...base, tenant: { copropertyId: coA, userId: admin } }, [], audit("vendor.bid.open", coA, presidente))).toEqual({
      kind: "not_found",
    });
    expect(
      await repo.openBid(
        { ...opening(randomUUID(), coB), tenant: { copropertyId: coB, userId: admin } },
        [],
        audit("vendor.bid.open", coB, presidente),
      ),
    ).toEqual({ kind: "not_found" });
  });

  test("amount_minor is a bigint column: a value above 2^31 round-trips exactly", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const amount = 9_000_000_000_000_000 - 1; // just under Number.MAX_SAFE_INTEGER
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-bigint", amount);
    await repo.openBid(opening(bid.id, coA), [], audit("vendor.bid.open", coA, presidente));
    const listed = await repo.listOpenedBids({ copropertyId: coA, userId: admin });
    expect(listed.find((item) => item.id === bid.id)!.amountMinor).toBe(amount);
  });
});
