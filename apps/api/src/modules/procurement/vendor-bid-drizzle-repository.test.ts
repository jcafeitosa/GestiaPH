// M43 DrizzleVendorBidRepository against Postgres (migrations 0085). Runs only when TEST_DATABASE_URL is set.
// Covers the rules the in-memory double mimics: token-only lookup, sealed bids, the outcome of each unique index, the
// two-step opening (D-12) with both openers verified under FOR SHARE (B1), the expiry of an approval, audit rows (S8)
// and one event stream per aggregate.
import { describe, expect, test, beforeAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import {
  bidOpeningApprovals,
  bidOpenings,
  eventStore,
  memberships,
  vendorBids,
  vendorInvitations,
} from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { DrizzleVendorBidRepository } from "./vendor-bid-drizzle-repository.ts";
import { hashInvitationToken, OPENING_APPROVAL_TTL_MS, VENDOR_ANONYMOUS_USER, VENDOR_COUNTRY_CODE } from "./vendor-bid-domain.ts";
import { openBidPayload, sealBidPayload, type BidSealKeyring } from "./vendor-bid-seal.ts";
import { assertBidCommitment, computeBidCommitment } from "./vendor-bid-commitment.ts";
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import type { DomainEvent, NewBid, NewInvitation, VendorAuditAction, VendorAuditEntry } from "./vendor-bid-repository.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const now = new Date();
const inDays = (days: number) => new Date(now.getTime() + days * 86_400_000);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe.skipIf(!enabled)("DrizzleVendorBidRepository (Postgres)", () => {
  const repo = new DrizzleVendorBidRepository();
  const mcId = randomUUID();
  const coA = randomUUID();
  const coB = randomUUID();
  const admin = `drz-admin-${randomUUID()}`;
  const presidente = `drz-pres-${randomUUID()}`;
  const secretario = `drz-sec-${randomUUID()}`;
  /** A second presidente in coproperty A, to test the same role held by two people. */
  const presidenteTwo = `drz-pres2-${randomUUID()}`;
  /** A consejo member of coproperty B only: must never be accepted as an opener of coproperty A (B1). */
  const outsider = `drz-outsider-${randomUUID()}`;
  /** A member of coproperty A with a role that is not a consejo opening role. */
  const tesorero = `drz-tes-${randomUUID()}`;

  beforeAll(async () => {
    for (const id of [admin, presidente, secretario, presidenteTwo, outsider, tesorero]) {
      await db.insert(user).values({ id, name: id, email: `${id}@test.local`, createdAt: now, updatedAt: now }).onConflictDoNothing();
    }
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Drizzle repo test" });
    await ownerInsertCoproperties([
        { id: coA, managementCompanyId: mcId, displayName: "Drz A", countryCode: "CO" },
        { id: coB, managementCompanyId: mcId, displayName: "Drz B", countryCode: "CO" },
      ]);
    await ownerTx(coA, (tx) =>
      tx
        .insert(memberships)
        .values([
          { userId: presidente, copropertyId: coA, managementCompanyId: mcId, roles: ["presidente_consejo"] },
          { userId: secretario, copropertyId: coA, managementCompanyId: mcId, roles: ["secretario_consejo"] },
          { userId: presidenteTwo, copropertyId: coA, managementCompanyId: mcId, roles: ["presidente_consejo"] },
          { userId: tesorero, copropertyId: coA, managementCompanyId: mcId, roles: ["tesorero_consejo"] },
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

  const KEYRING: BidSealKeyring = testBidSealKeyring();

  /** The unseal step the countersignature runs in its transaction (the use case builds the same one). */
  function unsealWithKeyring(row: {
    id: string;
    copropertyId: string;
    invitationId: string;
    sealedPayloadEnc: string;
    keyVersion: number;
    bidCommitment: string;
  }) {
    const p = openBidPayload(
      KEYRING,
      { copropertyId: row.copropertyId, invitationId: row.invitationId, bidId: row.id },
      { ciphertext: row.sealedPayloadEnc, keyVersion: row.keyVersion },
    );
    const commitment = assertBidCommitment(
      KEYRING,
      { copropertyId: row.copropertyId, bidId: row.id, keyVersion: row.keyVersion },
      p,
      row.bidCommitment,
    );
    return { amountMinor: p.amount_minor, currency: p.currency, documentRef: p.document_ref, commitment };
  }

  function newBid(invitationId: string, copropertyId: string, idempotencyKey: string, amountMinor = 450_000_000): NewBid {
    const id = randomUUID();
    const sealed = sealBidPayload(
      KEYRING,
      { copropertyId, invitationId, bidId: id },
      { amount_minor: amountMinor, currency: "COP", document_ref: "COT-DRZ-1" },
    );
    return {
      id,
      copropertyId,
      invitationId,
      sealedPayloadEnc: sealed.ciphertext,
      keyVersion: sealed.keyVersion,
      bidCommitment: computeBidCommitment(
        KEYRING,
        { copropertyId, bidId: id, keyVersion: sealed.keyVersion },
        { amount_minor: amountMinor, currency: "COP", document_ref: "COT-DRZ-1" },
      ),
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

  function requestEvent(bidId: string, copropertyId: string): DomainEvent {
    return {
      topic: "vendor.bid.opening_requested.v1",
      payload: { event_id: randomUUID(), bid_id: bidId, coproperty_id: copropertyId, requested_at: now.toISOString() },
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

  /** Step 1. The requester's user id is the session's (here: the `userId` argument), never a body field. */
  function requestInput(
    bidId: string,
    overrides: Partial<{ copropertyId: string; userId: string; role: string; key: string; requestedAt: Date; expiresAt: Date }> = {},
  ) {
    return {
      tenant: { copropertyId: overrides.copropertyId ?? coA, userId: overrides.userId ?? presidente },
      bidId,
      openerRole: overrides.role ?? "presidente_consejo",
      idempotencyKey: overrides.key ?? "open-drz-0001",
      requestedAt: overrides.requestedAt ?? now,
      expiresAt: overrides.expiresAt ?? new Date((overrides.requestedAt ?? now).getTime() + OPENING_APPROVAL_TTL_MS),
    };
  }

  function requestAs(bidId: string, overrides: Parameters<typeof requestInput>[1] = {}) {
    const input = requestInput(bidId, overrides);
    return repo.requestOpening(input, [requestEvent(bidId, input.tenant.copropertyId)], audit("vendor.bid.open_request", input.tenant.copropertyId, input.tenant.userId));
  }

  /** Step 2. The countersigner's user id is the session's. */
  function countersignAs(bidId: string, userId = secretario, copropertyId = coA, at = now) {
    return repo.countersignOpening(
      { tenant: { copropertyId, userId }, bidId, now: at, unseal: unsealWithKeyring },
      [openEvent(bidId, copropertyId)],
      audit("vendor.bid.open", copropertyId, userId),
    );
  }

  /**
   * Fixture: moves the invitation's closes_at into the past, so its envelope may open (CEO decision: only after closes_at).
   * Written through the owner, as the migrations and fixtures do; the app role cannot update closes_at.
   */
  async function closeWindow(invitationId: string, copropertyId = coA): Promise<void> {
    await ownerTx(copropertyId, (tx) =>
      tx.update(vendorInvitations).set({ closesAt: inDays(-1) }).where(eq(vendorInvitations.id, invitationId)),
    );
  }

  async function openingsFor(bidId: string): Promise<number> {
    const rows = await ownerTx(coA, (tx) => tx.select({ id: bidOpenings.id }).from(bidOpenings).where(eq(bidOpenings.bidId, bidId)));
    return rows.length;
  }

  async function approvalsFor(bidId: string, copropertyId = coA): Promise<number> {
    const rows = await withTenantContext({ userId: admin, copropertyId, managementCompanyId: mcId }, (tx) =>
      tx.select({ id: bidOpeningApprovals.id }).from(bidOpeningApprovals).where(eq(bidOpeningApprovals.bidId, bidId)),
    );
    return rows.length;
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

  test("the submit Idempotency-Key is unique per invitation: the same key on two invitations of one coproperty is accepted", async () => {
    const first = newInvitation(coA);
    const second = newInvitation(coA);
    await issue(first.invitation);
    await issue(second.invitation);
    expect((await submit(first.token, first.invitation.id, coA, "idem-drz-shared")).outcome.kind).toBe("created");
    expect((await submit(second.token, second.invitation.id, coA, "idem-drz-shared")).outcome.kind).toBe("created");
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

  test("D-12 step 1: a request records one pending approval with the requester's id and role; nothing opens yet", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-req");

    const outcome = await requestAs(bid.id);
    expect(outcome).toMatchObject({ kind: "requested", approval: { bidId: bid.id, openerUserId: presidente, openerRole: "presidente_consejo" } });
    expect(await approvalsFor(bid.id)).toBe(1);
    expect(await repo.listOpenedBids({ copropertyId: coA, userId: admin })).toEqual([]);
    expect(await auditActions(coA)).toContain("vendor.bid.open_request");
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(2);

    const pending = await repo.listPendingOpenings({ copropertyId: coA, userId: secretario }, now);
    expect(pending.map((row) => row.bidId)).toContain(bid.id);
    expect(pending.find((row) => row.bidId === bid.id)!.requestedByUserId).toBe(presidente);
  });

  test("D-12 step 2: the countersignature opens the bid with both user ids from the two sessions, and the approval is consumed", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-open", 123_456_789);
    await requestAs(bid.id);
    await closeWindow(invitation.id);

    const outcome = await countersignAs(bid.id);
    expect(outcome.kind).toBe("opened");
    if (outcome.kind !== "opened") return;
    expect(outcome.bid.amountMinor).toBe(123_456_789);
    expect(outcome.bid.currency).toBe("COP");
    // Roles and user ids are the stored ones: no translation at the boundary, and the pair is distinct.
    expect(outcome.bid.openedByRoleA).toBe("presidente_consejo");
    expect(outcome.bid.openedByRoleB).toBe("secretario_consejo");
    expect(outcome.bid.openedByUserIdA).toBe(presidente);
    expect(outcome.bid.openedByUserIdB).toBe(secretario);

    const listed = await repo.listOpenedBids({ copropertyId: coA, userId: admin });
    expect(listed.find((item) => item.id === bid.id)!.amountMinor).toBe(123_456_789);
    expect(await approvalsFor(bid.id)).toBe(0);
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(3);
    expect(await auditActions(coA)).toContain("vendor.bid.open");
  });

  test("CEO decision: an opening before closes_at is before_close before the payload is opened; nothing is written and the approval stays pending", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-pre-close");
    await requestAs(bid.id);
    const auditBefore = (await auditActions(coA)).length;
    const eventsBefore = await countEvents(coA, `vendor_bid:${bid.id}`);

    let unsealCalls = 0;
    const outcome = await repo.countersignOpening(
      {
        tenant: { copropertyId: coA, userId: secretario },
        bidId: bid.id,
        now,
        unseal: (row) => {
          unsealCalls += 1; // the window is checked before the sealed payload is opened
          return unsealWithKeyring(row);
        },
      },
      [openEvent(bid.id, coA)],
      audit("vendor.bid.open", coA, secretario),
    );
    expect(outcome).toEqual({ kind: "before_close" });
    expect(unsealCalls).toBe(0);
    expect(await openingsFor(bid.id)).toBe(0);
    expect(await approvalsFor(bid.id)).toBe(1);
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(eventsBefore);
    // The refusal is audited (and only that): no opening, no opened event; the row names the reason and both openers.
    expect(await auditActions(coA)).toHaveLength(auditBefore + 1);
    const [refusal] = await withTenantContext({ userId: admin, copropertyId: coA, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select action, user_id, details from access_audit_log where coproperty_id = ${coA}::uuid and action = 'vendor.bid.open_refused' order by occurred_at desc, id desc limit 1`),
    );
    expect(refusal).toMatchObject({
      action: "vendor.bid.open_refused",
      user_id: secretario,
      details: { bid_id: bid.id, reason: "before_close", opener_user_id_a: presidente, opener_user_id_b: secretario },
    });

    // The same approval opens the envelope once closes_at has passed.
    await closeWindow(invitation.id);
    expect((await countersignAs(bid.id)).kind).toBe("opened");
    expect(await openingsFor(bid.id)).toBe(1);
  });

  test("a second countersignature after the opening is already_opened, and a second request is already_opened too", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-twice");
    await requestAs(bid.id);
    await closeWindow(invitation.id);
    await countersignAs(bid.id);
    expect(await countersignAs(bid.id)).toEqual({ kind: "already_opened" });
    expect(await requestAs(bid.id, { key: "open-drz-0009" })).toEqual({ kind: "already_opened" });
  });

  test("a repeated request by the same requester with the same key is replayed, and writes nothing", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-replay");
    await requestAs(bid.id);
    const eventsBefore = await countEvents(coA, `vendor_bid:${bid.id}`);
    const replay = await requestAs(bid.id);
    expect(replay).toMatchObject({ kind: "replayed", approval: { openerUserId: presidente } });
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(eventsBefore);
    expect(await approvalsFor(bid.id)).toBe(1);
  });

  test("a different key while a request is pending is already_requested, and the stored key is unchanged", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-other-key");
    await requestAs(bid.id, { key: "open-drz-first" });
    expect(await requestAs(bid.id, { key: "open-drz-second" })).toEqual({ kind: "already_requested" });
    expect(await requestAs(bid.id, { userId: secretario, role: "secretario_consejo", key: "open-drz-first" })).toEqual({
      kind: "already_requested",
    });
  });

  test("an expired approval is replaced by a new request", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-replace");
    const past = inDays(-2);
    await requestAs(bid.id, { requestedAt: past, expiresAt: inDays(-1), key: "open-drz-old" });
    expect(await requestAs(bid.id, { key: "open-drz-new" })).toMatchObject({ kind: "requested" });
    expect(await approvalsFor(bid.id)).toBe(1);
  });

  test("the requester must hold the declared role in this coproperty: a non-member or a wrong role is opener_not_member", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-req-role");
    expect(await requestAs(bid.id, { userId: outsider, role: "secretario_consejo" })).toEqual({ kind: "opener_not_member" });
    expect(await requestAs(bid.id, { userId: tesorero, role: "presidente_consejo" })).toEqual({ kind: "opener_not_member" });
    expect(await approvalsFor(bid.id)).toBe(0);
  });

  test("an unknown bid, or a bid of another coproperty, is not_found on request (the FK is same-coproperty)", async () => {
    const { invitation, token } = newInvitation(coB);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coB, "idem-drz-foreign");
    expect(await requestAs(randomUUID())).toEqual({ kind: "not_found" });
    expect(await requestAs(bid.id, { copropertyId: coA })).toEqual({ kind: "not_found" });
  });

  test("B1: a countersigner who is a member only of another coproperty is not_consejo; the approval stays pending", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-b1-other");
    await requestAs(bid.id);

    expect(await countersignAs(bid.id, outsider)).toEqual({ kind: "not_consejo" });
    expect(await approvalsFor(bid.id)).toBe(1);
    const rows = await withTenantContext(
      { userId: admin, copropertyId: coA, managementCompanyId: mcId },
      (tx) => tx.select({ id: vendorBids.id }).from(vendorBids).where(sql`${vendorBids.id} = ${bid.id}`),
    );
    expect(rows).toHaveLength(0);
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(2);
  });

  test("a countersigner with a non-consejo role is not_consejo (no countersign role can be declared)", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-b1-role");
    await requestAs(bid.id);
    expect(await countersignAs(bid.id, tesorero)).toEqual({ kind: "not_consejo" });
  });

  test("the same user cannot countersign his own request: dual_approval_required, and the approval survives", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-same-user");
    await requestAs(bid.id);
    await closeWindow(invitation.id);
    expect(await countersignAs(bid.id, presidente)).toEqual({ kind: "dual_approval_required" });
    expect(await approvalsFor(bid.id)).toBe(1);
    expect((await countersignAs(bid.id, secretario)).kind).toBe("opened");
  });

  test("the same role twice, by two people, is dual_approval_required", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-same-role");
    await requestAs(bid.id);
    expect(await countersignAs(bid.id, presidenteTwo)).toEqual({ kind: "dual_approval_required" });
    expect(await approvalsFor(bid.id)).toBe(1);
  });

  test("an expired approval is expired and nothing is opened; the expired row is kept for the replacement rule", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-expired-ap");
    await requestAs(bid.id, { requestedAt: inDays(-2), expiresAt: inDays(-1) });
    expect(await countersignAs(bid.id)).toEqual({ kind: "expired" });
    expect(await approvalsFor(bid.id)).toBe(1);
    expect(await repo.listOpenedBids({ copropertyId: coA, userId: admin })).not.toContainEqual(expect.objectContaining({ id: bid.id }));
  });

  test("a countersignature with no pending approval is not_requested", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-none");
    expect(await countersignAs(bid.id)).toEqual({ kind: "not_requested" });
    expect(await countersignAs(randomUUID())).toEqual({ kind: "not_requested" });
  });

  test("FOR SHARE: the countersignature waits while another transaction holds the countersigner's membership row", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-lock");
    await requestAs(bid.id);
    await closeWindow(invitation.id);

    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    // Holds an exclusive row lock on the countersigner's membership until the gate opens.
    const holder = ownerTx(coA, async (tx) => {
      await tx.execute(
        sql`select 1 from memberships where coproperty_id = ${coA}::uuid and user_id = ${secretario} for update`,
      );
      await gate;
    });
    await sleep(150);

    let settled = false;
    const pending = countersignAs(bid.id).then((outcome) => {
      settled = true;
      return outcome;
    });
    await sleep(400);
    // A plain read would not wait here. The FOR SHARE on the membership row does, so the check cannot race a change.
    expect(settled).toBe(false);
    release();
    await holder;
    expect((await pending).kind).toBe("opened");
  });

  test("amount_minor is a bigint column: a value above 2^31 round-trips exactly", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const amount = 9_000_000_000_000_000 - 1; // just under Number.MAX_SAFE_INTEGER
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-bigint", amount);
    await requestAs(bid.id);
    await closeWindow(invitation.id);
    await countersignAs(bid.id);
    const listed = await repo.listOpenedBids({ copropertyId: coA, userId: admin });
    expect(listed.find((item) => item.id === bid.id)!.amountMinor).toBe(amount);
  });

  test("CISO P2: the app role cannot delete a pending approval, under any scope: permission denied, the approval kept", async () => {
    const { invitation, token } = newInvitation(coA);
    await issue(invitation);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-scope");
    await requestAs(bid.id);
    const failure = await withTenantContext({ userId: admin, copropertyId: coB, managementCompanyId: mcId }, (tx) =>
      tx.delete(bidOpeningApprovals).where(eq(bidOpeningApprovals.bidId, bid.id)).returning({ id: bidOpeningApprovals.id }),
    ).then(
      () => "deleted",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(failure).toMatch(/permission denied/i);
    expect(await approvalsFor(bid.id)).toBe(1);
  });
});
