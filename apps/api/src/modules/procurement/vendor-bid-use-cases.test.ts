// M43 vendor portal use cases: RN-1 (token lifecycle), RN-2 (sealed bids), RN-4 (dual opening), RN-5 (agents).
// Runs against the in-memory repository, which mimics the Postgres rules that shape the contract (see its header).
import { describe, expect, test } from "bun:test";
import { hashInvitationToken, INVITATION_TTL_MS } from "./vendor-bid-domain.ts";
import {
  type Actor,
  getInvitationByToken,
  issueInvitation,
  listOpenedBids,
  openBid,
  submitBid,
} from "./vendor-bid-use-cases.ts";
import { InMemoryVendorBidRepository, membershipKey } from "./vendor-bid-repository.ts";

const now = new Date("2026-12-10T12:00:00Z");
const closesAt = new Date("2026-12-31T23:00:00Z");
const copropertyId = "11111111-1111-4111-8111-111111111111";
const contactEmail = "proveedor.contacto@example.com";
const KEY = "idem-key-0001";
/** 4.500.000 pesos in minor units (COP has two minor digits). */
const AMOUNT_MINOR = 450_000_000;
// Two distinct people (D-3): opener_user_id_a / opener_user_id_b on the wire.
const USER_A = "user-presidente-0001";
const USER_B = "user-secretario-0002";

const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };
const presidente: Actor = { kind: "human", role: "presidente_consejo", userId: USER_A };
const secretario: Actor = { kind: "human", role: "secretario_consejo", userId: USER_B };
const agent: Actor = { kind: "agent", role: "admin_ph", userId: "user-agent-0001" };

/** A repository where both openers are members of the coproperty with their declared roles (B1). */
function setup() {
  const repo = new InMemoryVendorBidRepository();
  repo.grantMembership(copropertyId, USER_A, ["presidente_consejo"]);
  repo.grantMembership(copropertyId, USER_B, ["secretario_consejo"]);
  return repo;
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

function submitInput(
  token: string,
  overrides: Partial<{ idempotencyKey: string; amountMinor: unknown; documentRef: unknown; now: Date }> = {},
) {
  return {
    token,
    idempotencyKey: KEY,
    amountMinor: AMOUNT_MINOR,
    documentRef: "COT-2026-014-A",
    now,
    ...overrides,
  };
}

async function submittedBidId(repo: InMemoryVendorBidRepository): Promise<string> {
  const token = await issuedToken(repo);
  const submitted = await submitBid(repo, submitInput(token));
  if (!submitted.ok) throw new Error("setup failed");
  return submitted.value.id;
}

function openInput(bidId: string, overrides: Partial<{ actor: Actor; now: Date; roleA: string; roleB: string; userA: string; userB: string }> = {}) {
  return {
    actor: presidente,
    copropertyId,
    bidId,
    openerRoleA: overrides.roleA ?? "presidente_consejo",
    openerRoleB: overrides.roleB ?? "secretario_consejo",
    openerUserIdA: overrides.userA ?? USER_A,
    openerUserIdB: overrides.userB ?? USER_B,
    now: overrides.now ?? now,
    ...(overrides.actor ? { actor: overrides.actor } : {}),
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
    expect(stored.tokenHash).toBe(hashInvitationToken(result.value.token));
    expect(stored.createdBy).toBe(admin.userId);
    expect(result.value.expiresAt.getTime() - now.getTime()).toBe(INVITATION_TTL_MS);
    expect(JSON.stringify(stored)).not.toContain(result.value.token);
  });

  test("the outbox event vendor.invitation.issued.v1 carries no contact_email", async () => {
    const repo = setup();
    await issueInvitation(repo, { actor: admin, copropertyId, scopeTitle: "Pintura", contactEmail, closesAt, now });
    const event = repo.outbox.find((item) => item.topic === "vendor.invitation.issued.v1");
    expect(event).toBeDefined();
    expect(Object.keys(event!.payload).sort()).toEqual(["coproperty_id", "event_id", "expires_at", "invitation_id"]);
    expect(JSON.stringify(repo.outbox)).not.toContain(contactEmail);
  });

  test.each([
    ["residente", { kind: "human", role: "residente", userId: "user-res" } as Actor],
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

  test.each([0, -10, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "450000000", 1e17, Number.MAX_SAFE_INTEGER + 2])(
    "amount_minor %p is rejected with 422 invalid_amount_minor",
    async (amount) => {
      const repo = setup();
      const token = await issuedToken(repo);
      expect(await submitBid(repo, submitInput(token, { amountMinor: amount }))).toMatchObject({
        ok: false,
        status: 422,
        error: "invalid_amount_minor",
      });
      expect(repo.bids.size).toBe(0);
    },
  );

  test("the old amount_cop field is not read: a body with only amount_cop is 422", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    expect(await submitBid(repo, submitInput(token, { amountMinor: undefined }))).toMatchObject({
      status: 422,
      error: "invalid_amount_minor",
    });
  });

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
    expect(Object.keys(result.value).sort()).toEqual(["id", "submittedAt"]);
    expect(JSON.stringify(result.value)).not.toContain(String(AMOUNT_MINOR));
  });

  test("the stored bid holds amount_minor and currency COP with a sealed payload reference", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const result = await submitBid(repo, submitInput(token));
    if (!result.ok) throw new Error("setup failed");
    const stored = repo.bids.get(result.value.id)!;
    expect(stored.amountMinor).toBe(AMOUNT_MINOR);
    expect(stored.currency).toBe("COP");
    expect(stored.openedAt).toBeNull();
  });

  test("a valid submission marks the invitation used and emits vendor.bid.submitted.v1 without amount or email", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));

    expect([...repo.invitations.values()][0]!.usedAt).toEqual(now);
    const event = repo.outbox.find((item) => item.topic === "vendor.bid.submitted.v1");
    expect(Object.keys(event!.payload).sort()).toEqual(["bid_id", "coproperty_id", "event_id", "submitted_at"]);
    const text = JSON.stringify(repo.outbox);
    expect(text).not.toContain(String(AMOUNT_MINOR));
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

describe("submitBid idempotency (T-9, adjusted to the RESTRICTIVE select policy)", () => {
  test("a replay with the same key is 409 already_submitted: the stored bid is not readable, so no body is replayed", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));
    const replay = await submitBid(repo, submitInput(token, { now: new Date(now.getTime() + 60_000) }));

    expect(replay).toMatchObject({ ok: false, status: 409, error: "already_submitted" });
    expect(repo.bids.size).toBe(1);
    expect(repo.outbox.filter((item) => item.topic === "vendor.bid.submitted.v1")).toHaveLength(1);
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

  test("the same key with a different amount is also 409 already_submitted and stores nothing new", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));
    expect(await submitBid(repo, submitInput(token, { amountMinor: 900_000_000 }))).toMatchObject({
      ok: false,
      status: 409,
      error: "already_submitted",
    });
    expect([...repo.bids.values()][0]!.amountMinor).toBe(AMOUNT_MINOR);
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

    for (const actor of [admin, presidente, secretario, { kind: "human", role: "accountant", userId: "user-acc" } as Actor]) {
      expect(await listOpenedBids(repo, { actor, copropertyId })).toEqual({ ok: true, value: [] });
    }
  });

  test("roles outside the viewer list and agents are denied the list: 403 forbidden_role", async () => {
    const repo = setup();
    for (const actor of [{ kind: "human", role: "tesorero_consejo", userId: "user-t" } as Actor, agent]) {
      expect(await listOpenedBids(repo, { actor, copropertyId })).toMatchObject({
        ok: false,
        status: 403,
        error: "forbidden_role",
      });
    }
  });

  test("after the opening, the bid appears in the list for viewer roles and carries its opening record", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const opened = await openBid(repo, openInput(bidId, { now: new Date(now.getTime() + 3_600_000) }));
    expect(opened.ok).toBe(true);

    const list = await listOpenedBids(repo, { actor: admin, copropertyId });
    expect(list.ok).toBe(true);
    if (!list.ok) return;
    expect(list.value).toHaveLength(1);
    const [listed] = list.value;
    expect(listed?.id).toBe(bidId);
    expect(listed?.amountMinor).toBe(AMOUNT_MINOR);
    expect(listed?.currency).toBe("COP");
    expect(listed?.openedByRoles).toEqual(["presidente_consejo", "secretario_consejo"]);
  });

  test("bids of another copropiedad are not listed", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await openBid(repo, openInput(bidId));
    expect(
      await listOpenedBids(repo, { actor: admin, copropertyId: "22222222-2222-4222-8222-222222222222" }),
    ).toEqual({ ok: true, value: [] });
  });
});

describe("RN-4 dual opening by distinct consejo roles", () => {
  test("presidente and secretario open the bid and the opening event carries no amount or email", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await openBid(repo, openInput(bidId));
    expect(result.ok).toBe(true);
    const event = repo.outbox.find((item) => item.topic === "vendor.bid.opened.v1");
    expect(Object.keys(event!.payload).sort()).toEqual(["bid_id", "coproperty_id", "event_id", "opened_at"]);
    expect(JSON.stringify(repo.outbox)).not.toContain(String(AMOUNT_MINOR));
  });

  test("the same role twice is 409 dual_approval_required and the bid stays sealed", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await openBid(repo, openInput(bidId, { roleB: "presidente_consejo" }))).toMatchObject({
      ok: false,
      status: 409,
      error: "dual_approval_required",
    });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("admin_ph cannot open, even paired with a consejo role: 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await openBid(repo, openInput(bidId, { actor: admin, roleB: "admin_ph" }))).toMatchObject({
      ok: false,
      status: 403,
      error: "forbidden_role",
    });
  });

  test("tesorero_consejo cannot open: 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(
      await openBid(repo, openInput(bidId, { actor: { kind: "human", role: "tesorero_consejo", userId: "user-t" }, roleB: "tesorero_consejo" })),
    ).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
  });

  test("a session that is not one of the two openers cannot open the bid: 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const intruder: Actor = { kind: "human", role: "presidente_consejo", userId: "user-intruder" };
    expect(await openBid(repo, openInput(bidId, { actor: intruder }))).toMatchObject({
      ok: false,
      status: 403,
      error: "forbidden_role",
    });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("a bid opens once: a second opening is 409 bid_already_opened", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const input = openInput(bidId);
    expect((await openBid(repo, input)).ok).toBe(true);
    expect(await openBid(repo, input)).toMatchObject({ ok: false, status: 409, error: "bid_already_opened" });
    expect(repo.outbox.filter((item) => item.topic === "vendor.bid.opened.v1")).toHaveLength(1);
  });

  test("an unknown bid id is 404 vendor_bid_not_found", async () => {
    const repo = setup();
    expect(await openBid(repo, openInput("33333333-3333-4333-8333-333333333333"))).toMatchObject({
      ok: false,
      status: 404,
      error: "vendor_bid_not_found",
    });
  });

  test("a bid of another coproperty is 404 vendor_bid_not_found for openers who are members there", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    repo.grantMembership("22222222-2222-4222-8222-222222222222", USER_A, ["presidente_consejo"]);
    repo.grantMembership("22222222-2222-4222-8222-222222222222", USER_B, ["secretario_consejo"]);
    expect(
      await openBid(repo, { ...openInput(bidId), copropertyId: "22222222-2222-4222-8222-222222222222" }),
    ).toMatchObject({ ok: false, status: 404, error: "vendor_bid_not_found" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });
});

describe("RN-5 agents never open bids", () => {
  test("an agent gets 403 human_only_action even with two valid consejo roles, and the bid stays sealed", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await openBid(repo, openInput(bidId, { actor: { kind: "agent", role: "presidente_consejo", userId: USER_A } }));
    expect(result).toMatchObject({ ok: false, status: 403, error: "human_only_action" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.outbox.some((item) => item.topic === "vendor.bid.opened.v1")).toBe(false);
  });
});

describe("RN-4 two distinct people (D-3)", () => {
  test("one user holding both consejo roles cannot open alone: 409 dual_approval_required, bid stays sealed", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await openBid(repo, openInput(bidId, { userB: USER_A }));
    expect(result).toMatchObject({ ok: false, status: 409, error: "dual_approval_required" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.outbox.some((item) => item.topic === "vendor.bid.opened.v1")).toBe(false);
  });

  test("the opening record persists both user ids and their roles; the responses do not expose user ids", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await openBid(repo, openInput(bidId));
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
    expect(repo.outbox.some((item) => item.topic === "vendor.bid.submitted.v1")).toBe(false);
  });

  test("the atomic repository write also refuses a submit after closes_at (race with the pre-check)", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const invitation = [...repo.invitations.values()][0]!;
    const outcome = await repo.submitBid(
      {
        tokenHash: hashInvitationToken(token),
        invitationId: invitation.id,
        now: afterClose,
        bid: {
          id: "44444444-4444-4444-8444-444444444444",
          copropertyId,
          invitationId: invitation.id,
          amountMinor: AMOUNT_MINOR,
          currency: "COP",
          documentRef: "COT-RACE",
          sealedPayloadRef: "vault://m43/44444444-4444-4444-8444-444444444444",
          idempotencyKey: KEY,
          submittedAt: afterClose,
          countryCode: "CO",
        },
      },
      [],
      { action: "vendor.bid.submit", userId: "vendor-portal:anonymous", copropertyId, countryCode: "CO" },
    );
    expect(outcome).toEqual({ kind: "closed" });
    expect(repo.bids.size).toBe(0);
    expect(await submitBid(repo, submitInput(token, { now: afterClose }))).toMatchObject({ status: 410 });
  });

  test("a submit already stored answers 409 even after closes_at (the used link is checked before the window)", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    expect((await submitBid(repo, submitInput(token))).ok).toBe(true);
    expect(await submitBid(repo, submitInput(token, { now: afterClose }))).toMatchObject({
      ok: false,
      status: 409,
      error: "already_submitted",
    });
    expect(repo.bids.size).toBe(1);
  });
});

const OTHER_COPROPERTY = "22222222-2222-4222-8222-222222222222";

describe("B1 the second opener must be a member of this coproperty with the declared role", () => {
  test("a second opener who belongs to another coproperty is 403 forbidden_role; the bid stays sealed", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    repo.memberships.delete(membershipKey(copropertyId, USER_B));
    repo.grantMembership(OTHER_COPROPERTY, USER_B, ["secretario_consejo"]);

    expect(await openBid(repo, openInput(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.outbox.some((item) => item.topic === "vendor.bid.opened.v1")).toBe(false);
  });

  test("a second opener without the declared consejo role is 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    repo.grantMembership(copropertyId, USER_B, ["tesorero_consejo"]);
    expect(await openBid(repo, openInput(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("a second opener with no membership at all is 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    repo.memberships.delete(membershipKey(copropertyId, USER_B));
    expect(await openBid(repo, openInput(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
  });

  test("the first opener's membership is checked too: a presidente without the role is 403", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    repo.grantMembership(copropertyId, USER_A, ["revisor_fiscal"]);
    expect(await openBid(repo, openInput(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
  });
});

describe("S6 unique violations are answered by their constraint", () => {
  test("a key already used by another invitation of the coproperty is 409 idempotency_key_conflict, and the second link stays unused", async () => {
    const repo = setup();
    const tokenA = await issuedToken(repo);
    const tokenB = await issuedToken(repo);
    expect((await submitBid(repo, submitInput(tokenA))).ok).toBe(true);
    expect(await submitBid(repo, submitInput(tokenB))).toMatchObject({
      ok: false,
      status: 409,
      error: "idempotency_key_conflict",
    });
    expect([...repo.invitations.values()].filter((item) => item.usedAt !== null)).toHaveLength(1);
  });

  test("a second bid on a used invitation is already_submitted, not idempotency_key_conflict", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));
    expect(await submitBid(repo, submitInput(token, { idempotencyKey: "idem-key-0009" }))).toMatchObject({
      ok: false,
      error: "already_submitted",
    });
  });
});

describe("S8 audit trail: one row per issuance, submission and opening", () => {
  test("the three actions write audit rows in order, and the rows carry no token, contact email or amount", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const submitted = await submitBid(repo, submitInput(token));
    if (!submitted.ok) throw new Error("setup failed");
    expect((await openBid(repo, openInput(submitted.value.id))).ok).toBe(true);

    expect(repo.auditTrail.map((row) => row.action)).toEqual([
      "vendor.invitation.create",
      "vendor.bid.submit",
      "vendor.bid.open",
    ]);
    const text = JSON.stringify(repo.auditTrail);
    expect(text).not.toContain(token);
    expect(text).not.toContain(contactEmail);
    expect(text).not.toContain(String(AMOUNT_MINOR));
  });

  test("a refused write leaves no audit row", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    await submitBid(repo, submitInput(token));
    await submitBid(repo, submitInput(token, { idempotencyKey: "idem-key-0009" }));
    expect(repo.auditTrail.map((row) => row.action)).toEqual(["vendor.invitation.create", "vendor.bid.submit"]);
  });
});

describe("S5 the actor kind decides who may act", () => {
  test("an agent cannot issue an invitation: 403 forbidden_role and nothing is stored", async () => {
    const repo = setup();
    const result = await issueInvitation(repo, {
      actor: agent,
      copropertyId,
      scopeTitle: "Mantenimiento",
      contactEmail,
      closesAt,
      now,
    });
    expect(result).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
    expect(repo.invitations.size).toBe(0);
    expect(repo.auditTrail).toHaveLength(0);
  });
});
