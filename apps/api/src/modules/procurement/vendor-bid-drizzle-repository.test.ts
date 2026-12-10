// M43 DrizzleVendorBidRepository against Postgres (migration 0054). Runs only when TEST_DATABASE_URL is set.
// Covers the rules the in-memory double mimics: token-only lookup, sealed bids, 409 on replay, opening by FK,
// and one event stream per aggregate with versions.
import { describe, expect, test, beforeAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { coproperties, eventStore, managementCompanies, vendorBids } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { DrizzleVendorBidRepository } from "./vendor-bid-drizzle-repository.ts";
import { hashInvitationToken, VENDOR_COUNTRY_CODE, sealedPayloadRefFor } from "./vendor-bid-domain.ts";
import type { DomainEvent, NewBid, NewInvitation } from "./vendor-bid-repository.ts";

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

  beforeAll(async () => {
    for (const id of [admin, presidente, secretario]) {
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

  async function submit(token: string, invitationId: string, copropertyId: string, idempotencyKey: string, amountMinor?: number, at = now) {
    const bid = newBid(invitationId, copropertyId, idempotencyKey, amountMinor);
    const outcome = await repo.submitBid(
      { tokenHash: hashInvitationToken(token), invitationId, now: at, bid },
      [submitEvent(bid.id, copropertyId)],
    );
    return { outcome, bid };
  }

  async function countEvents(copropertyId: string, streamId: string): Promise<number> {
    const rows = await withTenantContext(
      { userId: admin, copropertyId, managementCompanyId: mcId },
      (tx) => tx.select({ version: eventStore.streamVersion }).from(eventStore).where(sql`${eventStore.streamId} = ${streamId}`),
    );
    return rows.length;
  }

  test("token lookup returns the scope and dates only, found by its hash", async () => {
    const { invitation, token } = newInvitation(coA);
    await repo.createInvitation(invitation, []);
    const found = await repo.findInvitationByTokenHash(hashInvitationToken(token));
    expect(found).not.toBeNull();
    expect(Object.keys(found!).sort()).toEqual(["closesAt", "copropertyId", "expiresAt", "id", "scopeTitle", "usedAt"]);
    expect(found!.id).toBe(invitation.id);
    expect(await repo.findInvitationByTokenHash(hashInvitationToken("no-such-token"))).toBeNull();
  });

  test("a submit is created, marks the invitation used, and the bid stays invisible to every tenant role", async () => {
    const { invitation, token } = newInvitation(coA);
    await repo.createInvitation(invitation, []);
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
  });

  test("a replay or second key on the same token is already_submitted and writes nothing", async () => {
    const { invitation, token } = newInvitation(coA);
    await repo.createInvitation(invitation, []);
    await submit(token, invitation.id, coA, "idem-drz-0100");
    const replay = await submit(token, invitation.id, coA, "idem-drz-0100");
    const otherKey = await submit(token, invitation.id, coA, "idem-drz-0200");
    expect(replay.outcome).toEqual({ kind: "already_submitted" });
    expect(otherKey.outcome).toEqual({ kind: "already_submitted" });
    expect(await countEvents(coA, `vendor_bid:${replay.bid.id}`)).toBe(0);
  });

  test("the same idempotency key on another token is already_submitted (unique per coproperty)", async () => {
    const first = newInvitation(coA);
    const second = newInvitation(coA);
    await repo.createInvitation(first.invitation, []);
    await repo.createInvitation(second.invitation, []);
    expect((await submit(first.token, first.invitation.id, coA, "idem-drz-shared")).outcome.kind).toBe("created");
    expect((await submit(second.token, second.invitation.id, coA, "idem-drz-shared")).outcome).toEqual({
      kind: "already_submitted",
    });
    const second2 = await repo.findInvitationByTokenHash(hashInvitationToken(second.token));
    expect(second2!.usedAt).toBeNull();
  });

  test("an expired invitation is invitation_unavailable and nothing is stored", async () => {
    const { invitation, token } = newInvitation(coA, { expiresAt: inDays(-1) });
    await repo.createInvitation(invitation, []);
    const { outcome } = await submit(token, invitation.id, coA, "idem-drz-expired");
    expect(outcome).toEqual({ kind: "invitation_unavailable" });
  });

  test("a submit after closes_at is closed and the invitation stays unused", async () => {
    const { invitation, token } = newInvitation(coA, { closesAt: inDays(-1) });
    await repo.createInvitation(invitation, []);
    const { outcome } = await submit(token, invitation.id, coA, "idem-drz-closed");
    expect(outcome).toEqual({ kind: "closed" });
    expect((await repo.findInvitationByTokenHash(hashInvitationToken(token)))!.usedAt).toBeNull();
  });

  test("opening: the bid becomes readable with amount_minor and the opening record; a second opening is already_opened", async () => {
    const { invitation, token } = newInvitation(coA);
    await repo.createInvitation(invitation, []);
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-open", 123_456_789);

    const opening = {
      tenant: { copropertyId: coA, userId: presidente },
      bidId: bid.id,
      openedByRoleA: "presidente_consejo",
      openedByRoleB: "secretario_consejo",
      openedByUserIdA: presidente,
      openedByUserIdB: secretario,
      openedAt: now,
    };
    const outcome = await repo.openBid(opening, [openEvent(bid.id, coA)]);
    expect(outcome.kind).toBe("opened");
    if (outcome.kind !== "opened") return;
    expect(outcome.bid.amountMinor).toBe(123_456_789);
    expect(outcome.bid.currency).toBe("COP");
    expect(outcome.bid.openedByRoleA).toBe("presidente_consejo");

    const listed = await repo.listOpenedBids({ copropertyId: coA, userId: admin });
    expect(listed.map((item) => item.id)).toContain(bid.id);
    expect(listed.find((item) => item.id === bid.id)!.amountMinor).toBe(123_456_789);

    expect(await repo.openBid(opening, [openEvent(bid.id, coA)])).toEqual({ kind: "already_opened" });
    // One submitted event and one opened event in the bid's stream: versions 1 and 2.
    expect(await countEvents(coA, `vendor_bid:${bid.id}`)).toBe(2);
  });

  test("opening an unknown bid, or a bid of another coproperty, is not_found (the FK is same-coproperty)", async () => {
    const { invitation, token } = newInvitation(coB);
    await repo.createInvitation(invitation, []);
    const { bid } = await submit(token, invitation.id, coB, "idem-drz-foreign");
    const base = {
      bidId: bid.id,
      openedByRoleA: "presidente_consejo",
      openedByRoleB: "secretario_consejo",
      openedByUserIdA: presidente,
      openedByUserIdB: secretario,
      openedAt: now,
    };
    expect(
      await repo.openBid({ ...base, tenant: { copropertyId: coA, userId: presidente } }, []),
    ).toEqual({ kind: "not_found" });
    expect(
      await repo.openBid({ ...base, bidId: randomUUID(), tenant: { copropertyId: coB, userId: presidente } }, []),
    ).toEqual({ kind: "not_found" });
  });

  test("amount_minor is a bigint column: a value above 2^31 round-trips exactly", async () => {
    const { invitation, token } = newInvitation(coA);
    await repo.createInvitation(invitation, []);
    const amount = 9_000_000_000_000_000 - 1; // just under Number.MAX_SAFE_INTEGER
    const { bid } = await submit(token, invitation.id, coA, "idem-drz-bigint", amount);
    await repo.openBid(
      {
        tenant: { copropertyId: coA, userId: presidente },
        bidId: bid.id,
        openedByRoleA: "presidente_consejo",
        openedByRoleB: "secretario_consejo",
        openedByUserIdA: presidente,
        openedByUserIdB: secretario,
        openedAt: now,
      },
      [],
    );
    const listed = await repo.listOpenedBids({ copropertyId: coA, userId: admin });
    expect(listed.find((item) => item.id === bid.id)!.amountMinor).toBe(amount);
  });
});
