// M43 vendor portal use cases: RN-1 (token lifecycle), RN-2 (sealed bids), RN-4 (dual opening), RN-5 (agents).
import { describe, expect, test } from "bun:test";
import { INVITATION_TTL_MS } from "./vendor-bid-domain.ts";
import {
  type Actor,
  getInvitationByToken,
  issueInvitation,
  listOpenedBids,
  openBid,
  submitBid,
} from "./vendor-bid-use-cases.ts";
import { InMemoryVendorBidRepository } from "./vendor-bid-repository.ts";

const now = new Date("2026-12-10T12:00:00Z");
const closesAt = new Date("2026-12-31T23:00:00Z");
const copropertyId = "11111111-1111-4111-8111-111111111111";
const contactEmail = "proveedor.contacto@example.com";
const KEY = "idem-key-0001";
// Two distinct people (D-3): opener_user_id_a / opener_user_id_b on the wire.
const USER_A = "user-presidente-0001";
const USER_B = "user-secretario-0002";

const admin: Actor = { kind: "human", role: "admin_ph" };
const presidente: Actor = { kind: "human", role: "presidente_consejo" };
const secretario: Actor = { kind: "human", role: "secretario_consejo" };
const agent: Actor = { kind: "agent", role: "admin_ph" };

function setup() {
  return new InMemoryVendorBidRepository();
}

async function issuedToken(repo: InMemoryVendorBidRepository, issuedAt = now): Promise<string> {
  const result = await issueInvitation(repo, {
    actor: admin,
    copropertyId,
    scopeTitle: "Mantenimiento de ascensores 2027",
    contactEmail,
    closesAt,
    now: issuedAt,
  });
  if (!result.ok) throw new Error(result.message);
  return result.value.token;
}

function submitInput(token: string, overrides: Partial<{ idempotencyKey: string; amountCop: unknown; documentRef: unknown; now: Date }> = {}) {
  return {
    token,
    idempotencyKey: KEY,
    amountCop: 4_500_000,
    documentRef: "COT-2026-014-A",
    now,
    ...overrides,
  };
}

describe("RN-1 invitation issuance (admin_ph only)", () => {
  test("admin_ph issues an invitation; the clear token is returned once and only its hash is stored", async () => {
    const repo = setup();
    const result = await issueInvitation(repo, {
      actor: admin,
      copropertyId,
      scopeTitle: "Pintura de fachada",
      contactEmail,
      closesAt,
      now,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const stored = [...repo.invitations.values()][0]!;
    expect(stored.tokenHash).not.toContain(result.value.token);
    expect(stored.tokenHash).toHaveLength(64);
    expect(result.value.expiresAt.getTime() - now.getTime()).toBe(INVITATION_TTL_MS);
    expect(JSON.stringify(stored)).not.toContain(result.value.token);
  });

  test("the outbox event vendor_invitation.issued.v1 carries no contact_email", async () => {
    const repo = setup();
    await issueInvitation(repo, { actor: admin, copropertyId, scopeTitle: "Pintura", contactEmail, closesAt, now });
    const event = repo.outbox.find((item) => item.topic === "vendor_invitation.issued.v1");
    expect(event).toBeDefined();
    expect(Object.keys(event!.payload).sort()).toEqual(["coproperty_id", "event_id", "expires_at", "invitation_id"]);
    expect(JSON.stringify(repo.outbox)).not.toContain(contactEmail);
  });

  test.each([
    ["residente", { kind: "human", role: "residente" } as Actor],
    ["presidente_consejo", presidente],
    ["agent (M52/M53)", agent],
  ])("%s cannot issue an invitation: 403 forbidden_role", async (_label, actor) => {
    const repo = setup();
    const result = await issueInvitation(repo, { actor, copropertyId, scopeTitle: "Pintura", contactEmail, closesAt, now });
    expect(result).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
    expect(repo.invitations.size).toBe(0);
  });

  test("invalid contact email is rejected with 422 and nothing is stored", async () => {
    const repo = setup();
    const result = await issueInvitation(repo, {
      actor: admin,
      copropertyId,
      scopeTitle: "Pintura",
      contactEmail: "no-es-correo",
      closesAt,
      now,
    });
    expect(result).toMatchObject({ ok: false, status: 422, error: "invalid_contact_email" });
    expect(repo.invitations.size).toBe(0);
  });
});

describe("RN-1 token lookup: unknown, expired and used are indistinguishable", () => {
  test("a valid token returns only the scope and closing date, no tenant or contact data", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const result = await getInvitationByToken(repo, { token, now });
    expect(result).toEqual({ ok: true, value: { scopeTitle: "Mantenimiento de ascensores 2027", closesAt } });
    const text = JSON.stringify(result);
    expect(text).not.toContain(copropertyId);
    expect(text).not.toContain(contactEmail);
  });

  test("unknown, expired and used tokens get the same 404 bid_not_found body", async () => {
    const repo = setup();
    const token = await issuedToken(repo);

    const unknown = await getInvitationByToken(repo, { token: "no-such-token-value", now });

    const expiredAt = new Date(now.getTime() + INVITATION_TTL_MS + 1);
    const expired = await getInvitationByToken(repo, { token, now: expiredAt });

    await submitBid(repo, submitInput(token));
    const used = await getInvitationByToken(repo, { token, now });

    for (const result of [unknown, expired, used]) {
      expect(result).toEqual({
        ok: false,
        status: 404,
        error: "bid_not_found",
        message: "Enlace de cotización inválido o vencido.",
      });
    }
  });

  test("the expiry boundary is exclusive: a token expiring exactly now is rejected", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const exactlyAtExpiry = new Date(now.getTime() + INVITATION_TTL_MS);
    expect(await getInvitationByToken(repo, { token, now: exactlyAtExpiry })).toMatchObject({ ok: false, status: 404 });
  });
});

describe("submitBid validation and single-use submission", () => {
  test("Idempotency-Key is required: missing or too short gives 400", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    expect(await submitBid(repo, submitInput(token, { idempotencyKey: undefined }))).toMatchObject({
      ok: false,
      status: 400,
      error: "missing_idempotency_key",
    });
    expect(await submitBid(repo, submitInput(token, { idempotencyKey: "short" }))).toMatchObject({
      ok: false,
      status: 400,
      error: "missing_idempotency_key",
    });
    expect(repo.bids.size).toBe(0);
  });

  test.each([0, -10, Number.NaN, Number.POSITIVE_INFINITY, "4500000", 1e17])(
    "amount_cop %p is rejected with 422 invalid_amount_cop",
    async (amount) => {
      const repo = setup();
      const token = await issuedToken(repo);
      expect(await submitBid(repo, submitInput(token, { amountCop: amount }))).toMatchObject({
        ok: false,
        status: 422,
        error: "invalid_amount_cop",
      });
      expect(repo.bids.size).toBe(0);
    },
  );

  test.each(["", "   ", 42, undefined])("document_ref %p is rejected with 422 invalid_document_ref", async (ref) => {
    const repo = setup();
    const token = await issuedToken(repo);
    expect(await submitBid(repo, submitInput(token, { documentRef: ref }))).toMatchObject({
      ok: false,
      status: 422,
      error: "invalid_document_ref",
    });
  });

  test("a valid submission returns the bid id and submission time, not the amount", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const result = await submitBid(repo, submitInput(token));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.replayed).toBe(false);
    expect(Object.keys(result.value.bid).sort()).toEqual(["id", "submittedAt"]);
    expect(JSON.stringify(result.value)).not.toContain("4500000");
  });

  test("a valid submission marks the invitation used and emits vendor_bid.submitted.v1 without amount or email", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));

    expect([...repo.invitations.values()][0]!.usedAt).toEqual(now);
    const event = repo.outbox.find((item) => item.topic === "vendor_bid.submitted.v1");
    expect(Object.keys(event!.payload).sort()).toEqual(["bid_id", "coproperty_id", "event_id", "submitted_at"]);
    const text = JSON.stringify(repo.outbox);
    expect(text).not.toContain("4500000");
    expect(text).not.toContain(contactEmail);
  });

  test("an unknown token is 404 bid_not_found", async () => {
    const repo = setup();
    expect(await submitBid(repo, submitInput("no-such-token-value"))).toMatchObject({
      ok: false,
      status: 404,
      error: "bid_not_found",
    });
  });

  test("an expired token cannot submit: 404 bid_not_found and no bid is stored", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const afterExpiry = new Date(now.getTime() + INVITATION_TTL_MS + 1);
    expect(await submitBid(repo, submitInput(token, { now: afterExpiry }))).toMatchObject({
      ok: false,
      status: 404,
      error: "bid_not_found",
    });
    expect(repo.bids.size).toBe(0);
  });
});

describe("submitBid idempotency (T-9)", () => {
  test("replay with the same key and payload returns the original bid, no second bid, no second event", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const first = await submitBid(repo, submitInput(token));
    const replay = await submitBid(repo, submitInput(token, { now: new Date(now.getTime() + 60_000) }));

    expect(first.ok && replay.ok).toBe(true);
    if (!first.ok || !replay.ok) return;
    expect(replay.value.replayed).toBe(true);
    expect(replay.value.bid.id).toBe(first.value.bid.id);
    expect(replay.value.bid.submittedAt).toEqual(now);
    expect(repo.bids.size).toBe(1);
    expect(repo.outbox.filter((item) => item.topic === "vendor_bid.submitted.v1")).toHaveLength(1);
  });

  test("a different Idempotency-Key on a submitted token is 409 already_submitted", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));
    expect(await submitBid(repo, submitInput(token, { idempotencyKey: "idem-key-0002" }))).toMatchObject({
      ok: false,
      status: 409,
      error: "already_submitted",
    });
    expect(repo.bids.size).toBe(1);
  });

  test("the same key with a different amount is 409 idempotency_key_reused and stores nothing", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));
    expect(await submitBid(repo, submitInput(token, { amountCop: 9_000_000 }))).toMatchObject({
      ok: false,
      status: 409,
      error: "idempotency_key_reused",
    });
    expect([...repo.bids.values()][0]!.amountCop).toBe(4_500_000);
  });

  test("concurrent submissions with different keys: exactly one bid is created, the other gets 409", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const [a, b] = await Promise.all([
      submitBid(repo, submitInput(token, { idempotencyKey: "idem-key-aaaa" })),
      submitBid(repo, submitInput(token, { idempotencyKey: "idem-key-bbbb" })),
    ]);
    const results = [a, b];
    expect(results.filter((item) => item.ok)).toHaveLength(1);
    expect(results.filter((item) => !item.ok && item.status === 409)).toHaveLength(1);
    expect(repo.bids.size).toBe(1);
  });
});

describe("RN-2 sealed bids: invisible until the registered opening", () => {
  test("no role sees an unopened bid, admin_ph and consejo included", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));

    for (const actor of [admin, presidente, secretario, { kind: "human", role: "accountant" } as Actor]) {
      expect(await listOpenedBids(repo, { actor, copropertyId })).toEqual({ ok: true, value: [] });
    }
  });

  test("roles outside the viewer list and agents are denied the list: 403 forbidden_role", async () => {
    const repo = setup();
    for (const actor of [{ kind: "human", role: "tesorero_consejo" } as Actor, agent]) {
      expect(await listOpenedBids(repo, { actor, copropertyId })).toMatchObject({
        ok: false,
        status: 403,
        error: "forbidden_role",
      });
    }
  });

  test("after the opening, the bid appears in the list for viewer roles and carries its opening record", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const submitted = await submitBid(repo, submitInput(token));
    if (!submitted.ok) throw new Error("setup failed");

    const opened = await openBid(repo, {
      actor: presidente,
      bidId: submitted.value.bid.id,
      openerRoleA: "presidente_consejo",
      openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "secretario_consejo",
      now: new Date(now.getTime() + 3_600_000),
    });
    expect(opened.ok).toBe(true);

    const list = await listOpenedBids(repo, { actor: admin, copropertyId });
    expect(list.ok).toBe(true);
    if (!list.ok) return;
    expect(list.value).toHaveLength(1);
    const [listed] = list.value;
    expect(listed?.id).toBe(submitted.value.bid.id);
    expect(listed?.amountCop).toBe(4_500_000);
    expect(listed?.openedByRoles).toEqual(["presidente_consejo", "secretario_consejo"]);
  });

  test("bids of another copropiedad are not listed", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const submitted = await submitBid(repo, submitInput(token));
    if (!submitted.ok) throw new Error("setup failed");
    await openBid(repo, {
      actor: presidente,
      bidId: submitted.value.bid.id,
      openerRoleA: "presidente_consejo",
      openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "secretario_consejo",
      now,
    });
    expect(
      await listOpenedBids(repo, { actor: admin, copropertyId: "22222222-2222-4222-8222-222222222222" }),
    ).toEqual({ ok: true, value: [] });
  });
});

describe("RN-4 dual opening by distinct consejo roles", () => {
  async function submittedBidId(repo: InMemoryVendorBidRepository): Promise<string> {
    const token = await issuedToken(repo);
    const submitted = await submitBid(repo, submitInput(token));
    if (!submitted.ok) throw new Error("setup failed");
    return submitted.value.bid.id;
  }

  test("presidente and secretario open the bid and the opening event carries no amount or email", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await openBid(repo, {
      actor: presidente,
      bidId,
      openerRoleA: "presidente_consejo",
      openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "secretario_consejo",
      now,
    });
    expect(result.ok).toBe(true);
    const event = repo.outbox.find((item) => item.topic === "vendor_bid.opened.v1");
    expect(Object.keys(event!.payload).sort()).toEqual(["bid_id", "coproperty_id", "event_id", "opened_at"]);
    expect(JSON.stringify(repo.outbox)).not.toContain("4500000");
  });

  test("the same role twice is 409 dual_approval_required and the bid stays sealed", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(
      await openBid(repo, { actor: presidente, bidId, openerRoleA: "presidente_consejo", openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "presidente_consejo", now }),
    ).toMatchObject({ ok: false, status: 409, error: "dual_approval_required" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("admin_ph cannot open, even paired with a consejo role: 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(
      await openBid(repo, { actor: admin, bidId, openerRoleA: "presidente_consejo", openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "admin_ph", now }),
    ).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
  });

  test("tesorero_consejo cannot open: 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(
      await openBid(repo, {
        actor: { kind: "human", role: "tesorero_consejo" },
        bidId,
        openerRoleA: "presidente_consejo",
        openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "tesorero_consejo",
        now,
      }),
    ).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
  });

  test("a bid opens once: a second opening is 409 bid_already_opened", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const input = { actor: presidente, bidId, openerRoleA: "presidente_consejo", openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "secretario_consejo", now };
    expect((await openBid(repo, input)).ok).toBe(true);
    expect(await openBid(repo, input)).toMatchObject({ ok: false, status: 409, error: "bid_already_opened" });
    expect(repo.outbox.filter((item) => item.topic === "vendor_bid.opened.v1")).toHaveLength(1);
  });

  test("an unknown bid id is 404 vendor_bid_not_found", async () => {
    const repo = setup();
    expect(
      await openBid(repo, {
        actor: presidente,
        bidId: "33333333-3333-4333-8333-333333333333",
        openerRoleA: "presidente_consejo",
        openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "secretario_consejo",
        now,
      }),
    ).toMatchObject({ ok: false, status: 404, error: "vendor_bid_not_found" });
  });
});

describe("RN-5 agents never open bids", () => {
  test("an agent gets 403 human_only_action even with two valid consejo roles, and the bid stays sealed", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const submitted = await submitBid(repo, submitInput(token));
    if (!submitted.ok) throw new Error("setup failed");

    const result = await openBid(repo, {
      actor: { kind: "agent", role: "presidente_consejo" },
      bidId: submitted.value.bid.id,
      openerRoleA: "presidente_consejo",
      openerUserIdA: USER_A, openerUserIdB: USER_B, openerRoleB: "secretario_consejo",
      now,
    });
    expect(result).toMatchObject({ ok: false, status: 403, error: "human_only_action" });
    expect(repo.bids.get(submitted.value.bid.id)!.openedAt).toBeNull();
    expect(repo.outbox.some((item) => item.topic === "vendor_bid.opened.v1")).toBe(false);
  });
});

describe("RN-4 two distinct people (D-3)", () => {
  async function submittedBidId(repo: InMemoryVendorBidRepository): Promise<string> {
    const token = await issuedToken(repo);
    const submitted = await submitBid(repo, submitInput(token));
    if (!submitted.ok) throw new Error("setup failed");
    return submitted.value.bid.id;
  }

  test("one user holding both consejo roles cannot open alone: 409 dual_approval_required, bid stays sealed", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await openBid(repo, {
      actor: presidente,
      bidId,
      openerRoleA: "presidente_consejo",
      openerRoleB: "secretario_consejo",
      openerUserIdA: USER_A,
      openerUserIdB: USER_A,
      now,
    });
    expect(result).toMatchObject({ ok: false, status: 409, error: "dual_approval_required" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.outbox.some((item) => item.topic === "vendor_bid.opened.v1")).toBe(false);
  });

  test("the opening record persists both user ids and their roles; the list view does not expose user ids", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await openBid(repo, {
      actor: presidente,
      bidId,
      openerRoleA: "presidente_consejo",
      openerRoleB: "secretario_consejo",
      openerUserIdA: USER_A,
      openerUserIdB: USER_B,
      now,
    });
    expect(result.ok).toBe(true);
    const stored = repo.bids.get(bidId)!;
    expect(stored.openedByUserIdA).toBe(USER_A);
    expect(stored.openedByUserIdB).toBe(USER_B);
    expect(stored.openedByRoleA).toBe("presidente_consejo");
    expect(stored.openedByRoleB).toBe("secretario_consejo");
    if (!result.ok) return;
    expect(JSON.stringify(result.value)).not.toContain(USER_A);
    expect(JSON.stringify(repo.outbox)).not.toContain(USER_A);
  });
});

describe("RN-1/RN-2 bid window closes at closes_at (410 bid_closed)", () => {
  const afterClose = new Date(closesAt.getTime() + 1);

  test("public GET after closes_at answers 410 bid_closed, not 404 and not 200", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    expect(await getInvitationByToken(repo, { token, now: afterClose })).toEqual({
      ok: false,
      status: 410,
      error: "bid_closed",
      message: "La cotización ya cerró.",
    });
  });

  test("public GET at exactly closes_at is still open", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    expect(await getInvitationByToken(repo, { token, now: closesAt })).toMatchObject({ ok: true });
  });

  test("submit after closes_at answers 410 bid_closed and stores nothing", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    expect(await submitBid(repo, submitInput(token, { now: afterClose }))).toEqual({
      ok: false,
      status: 410,
      error: "bid_closed",
      message: "La cotización ya cerró.",
    });
    expect(repo.bids.size).toBe(0);
    expect([...repo.invitations.values()][0]!.usedAt).toBeNull();
    expect(repo.outbox.some((item) => item.topic === "vendor_bid.submitted.v1")).toBe(false);
  });

  test("the atomic repository write also refuses a submit after closes_at (race with the pre-check)", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const invitation = [...repo.invitations.values()][0]!;
    const outcome = await repo.submitBid(
      {
        invitationId: invitation.id,
        now: afterClose,
        bid: {
          id: "44444444-4444-4444-8444-444444444444",
          copropertyId,
          invitationId: invitation.id,
          amountCop: 4_500_000,
          documentRef: "COT-RACE",
          idempotencyKey: KEY,
          submittedAt: afterClose,
        },
      },
      [],
    );
    expect(outcome).toEqual({ kind: "closed" });
    expect(repo.bids.size).toBe(0);
    expect(await submitBid(repo, submitInput(token, { now: afterClose }))).toMatchObject({ status: 410 });
  });

  test("a replay of an already-stored bid still returns it after closes_at", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const first = await submitBid(repo, submitInput(token));
    const replay = await submitBid(repo, submitInput(token, { now: afterClose }));
    expect(first.ok).toBe(true);
    expect(replay).toMatchObject({ ok: true, value: { replayed: true } });
    expect(repo.bids.size).toBe(1);
  });
});
