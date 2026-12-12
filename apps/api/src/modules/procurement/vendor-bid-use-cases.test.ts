// M43 vendor portal use cases: RN-1 (token lifecycle), RN-2 (sealed bids), RN-4 and D-12 (opening in two steps:
// request by opener A, countersignature by opener B in his own session), RN-5 (agents).
// Runs against the in-memory repository, which mimics the Postgres rules that shape the contract (see its header).
import { describe, expect, test } from "bun:test";
import { hashInvitationToken, INVITATION_TTL_MS, OPENING_APPROVAL_TTL_MS } from "./vendor-bid-domain.ts";
import {
  type Actor,
  countersignBidOpening,
  getInvitationByToken,
  issueInvitation,
  listOpenedBids,
  listPendingBidOpenings,
  requestBidOpening,
  submitBid,
} from "./vendor-bid-use-cases.ts";
import { InMemoryVendorBidRepository, membershipKey } from "./vendor-bid-repository.ts";
import { openBidPayload, sealBidPayload } from "./vendor-bid-seal.ts";
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";

const KEYRING = testBidSealKeyring();

const now = new Date("2026-12-10T12:00:00Z");
const closesAt = new Date("2026-12-31T23:00:00Z");
/**
 * [DECIDIDO-CEO 2026-12-10, revogável] Openings happen only after closes_at. Requests and countersignatures default to this
 * instant, half an hour after the close, so the approval is fresh and the window has passed.
 */
const openingTime = new Date("2027-01-01T00:30:00Z");
const copropertyId = "11111111-1111-4111-8111-111111111111";
const OTHER_COPROPERTY = "22222222-2222-4222-8222-222222222222";
const contactEmail = "proveedor.contacto@example.com";
const KEY = "idem-key-0001";
const OPEN_KEY = "open-key-0001";
/** 4.500.000 pesos in minor units (COP has two minor digits). */
const AMOUNT_MINOR = 450_000_000;
// Two distinct people (D-3). Their user ids come from their sessions, never from a request body.
const USER_A = "user-presidente-0001";
const USER_B = "user-secretario-0002";

const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };
const presidente: Actor = { kind: "human", role: "presidente_consejo", userId: USER_A };
const secretario: Actor = { kind: "human", role: "secretario_consejo", userId: USER_B };
const agent: Actor = { kind: "agent", role: "presidente_consejo", userId: "user-agent-0001" };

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
    keyring: () => KEYRING,
    ...overrides,
  };
}

async function submittedBidId(repo: InMemoryVendorBidRepository, key = KEY): Promise<string> {
  const token = await issuedToken(repo);
  const submitted = await submitBid(repo, submitInput(token, { idempotencyKey: key }));
  if (!submitted.ok) throw new Error("setup failed");
  return submitted.value.id;
}

/** Step 1 by opener A (his own session, held roles from the membership). */
function requestBy(
  bidId: string,
  overrides: Partial<{ actor: Actor; heldRoles: string[]; requestedRole: string; key: string | undefined; now: Date }> = {},
) {
  return {
    actor: overrides.actor ?? presidente,
    copropertyId,
    bidId,
    heldRoles: overrides.heldRoles ?? ["presidente_consejo"],
    ...(overrides.requestedRole !== undefined ? { requestedRole: overrides.requestedRole } : {}),
    idempotencyKey: "key" in overrides ? overrides.key : OPEN_KEY,
    now: overrides.now ?? openingTime,
  };
}

/** Step 2 by opener B in his own session. */
function countersignBy(bidId: string, overrides: Partial<{ actor: Actor; now: Date }> = {}) {
  return { actor: overrides.actor ?? secretario, copropertyId, bidId, now: overrides.now ?? openingTime, keyring: KEYRING };
}

/** Both steps, as the two consejo members would run them. Fails the test if either step is refused. */
async function openInTwoSteps(repo: InMemoryVendorBidRepository, bidId: string) {
  const requested = await requestBidOpening(repo, requestBy(bidId));
  if (!requested.ok) throw new Error(`request refused: ${requested.error}`);
  const opened = await countersignBidOpening(repo, countersignBy(bidId));
  if (!opened.ok) throw new Error(`countersign refused: ${opened.error}`);
  return opened.value;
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

  test("the stored bid holds only the sealed payload and key version, never the clear amount or reference", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const result = await submitBid(repo, submitInput(token));
    if (!result.ok) throw new Error("setup failed");
    const stored = repo.bids.get(result.value.id)!;
    expect(stored.sealedPayloadEnc.startsWith("v1:")).toBe(true);
    expect(stored.sealedPayloadEnc).not.toContain(String(AMOUNT_MINOR));
    expect(stored.sealedPayloadEnc).not.toContain("COT-2026-014-A");
    expect(stored.keyVersion).toBe(1);
    expect(stored).not.toHaveProperty("amountMinor");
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

describe("submitBid idempotency (T-9, scoped per invitation)", () => {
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
    const row = [...repo.bids.values()][0]!;
    expect(
      openBidPayload(KEYRING, { copropertyId, invitationId: row.invitationId, bidId: row.id }, { ciphertext: row.sealedPayloadEnc, keyVersion: row.keyVersion })
        .amount_minor,
    ).toBe(AMOUNT_MINOR);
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

  test("the same key on two different invitations of one coproperty is accepted: the key is scoped per invitation", async () => {
    const repo = setup();
    const tokenA = await issuedToken(repo);
    const tokenB = await issuedToken(repo);
    expect((await submitBid(repo, submitInput(tokenA))).ok).toBe(true);
    expect((await submitBid(repo, submitInput(tokenB))).ok).toBe(true);
    expect(repo.bids.size).toBe(2);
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
    await openInTwoSteps(repo, bidId);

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
    await openInTwoSteps(repo, bidId);
    expect(await listOpenedBids(repo, { actor: admin, copropertyId: OTHER_COPROPERTY })).toEqual({ ok: true, value: [] });
  });

  test("the pending list shows the bid and the requester's role but no amount, and never the requester's user id", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    const pending = await listPendingBidOpenings(repo, { actor: secretario, copropertyId, now });
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    expect(pending.value).toHaveLength(1);
    expect(pending.value[0]).toMatchObject({ bidId, openerRole: "presidente_consejo", requestedByYou: false });
    const text = JSON.stringify(pending.value);
    expect(text).not.toContain(String(AMOUNT_MINOR));
    expect(text).not.toContain(USER_A);
  });

  test("admin_ph and agents cannot read the pending list: 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    for (const actor of [admin, agent]) {
      expect(await listPendingBidOpenings(repo, { actor, copropertyId, now })).toMatchObject({
        ok: false,
        status: 403,
        error: "forbidden_role",
      });
    }
  });

  test("expired and opened approvals are not listed as pending", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    const later = new Date(openingTime.getTime() + OPENING_APPROVAL_TTL_MS + 1);
    expect(await listPendingBidOpenings(repo, { actor: secretario, copropertyId, now: later })).toEqual({ ok: true, value: [] });
  });
});

describe("D-12 step 1: opener A requests the opening", () => {
  test("a consejo member records one pending approval: his id and role from the session, 24 h expiry, no amount", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await requestBidOpening(repo, requestBy(bidId));
    expect(result).toEqual({
      ok: true,
      value: {
        replayed: false,
        approval: {
          bidId,
          openerRole: "presidente_consejo",
          requestedAt: openingTime,
          expiresAt: new Date(openingTime.getTime() + OPENING_APPROVAL_TTL_MS),
        },
      },
    });
    const stored = repo.approvals.get(bidId)!;
    expect(stored.openerUserId).toBe(USER_A);
    expect(stored.idempotencyKey).toBe(OPEN_KEY);
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("the request emits vendor.bid.opening_requested.v1 with no user id, role or amount, and one audit row", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    const event = repo.outbox.find((item) => item.topic === "vendor.bid.opening_requested.v1");
    expect(Object.keys(event!.payload).sort()).toEqual(["bid_id", "coproperty_id", "event_id", "requested_at"]);
    expect(JSON.stringify(repo.outbox)).not.toContain(USER_A);
    expect(JSON.stringify(repo.outbox)).not.toContain(String(AMOUNT_MINOR));
    expect(repo.auditTrail.map((row) => row.action)).toEqual(["vendor.invitation.create", "vendor.bid.submit", "vendor.bid.open_request"]);
    expect(repo.auditTrail.at(-1)!.userId).toBe(USER_A);
  });

  test("the secretario can be opener A too; the role is the one he holds", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    const result = await requestBidOpening(repo, requestBy(bidId, { actor: secretario, heldRoles: ["secretario_consejo"] }));
    expect(result).toMatchObject({ ok: true, value: { approval: { openerRole: "secretario_consejo" } } });
  });

  test("a session holding both consejo roles picks the one named in the request, and only one of the held roles", async () => {
    const repo = setup();
    repo.grantMembership(copropertyId, USER_A, ["presidente_consejo", "secretario_consejo"]);
    const bidId = await submittedBidId(repo);
    const held = { heldRoles: ["presidente_consejo", "secretario_consejo"] };
    expect(await requestBidOpening(repo, requestBy(bidId, { ...held, requestedRole: "secretario_consejo" }))).toMatchObject({
      ok: true,
      value: { approval: { openerRole: "secretario_consejo" } },
    });
  });

  test("a requested role the session does not hold is 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await requestBidOpening(repo, requestBy(bidId, { requestedRole: "secretario_consejo" }))).toMatchObject({
      ok: false,
      status: 403,
      error: "forbidden_role",
    });
    expect(repo.approvals.size).toBe(0);
  });

  test("a requested role that is not a consejo opening role is 422 invalid_opener_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await requestBidOpening(repo, requestBy(bidId, { requestedRole: "admin_ph" }))).toMatchObject({
      ok: false,
      status: 422,
      error: "invalid_opener_role",
    });
  });

  test.each([
    ["residente", { kind: "human", role: "residente", userId: "user-res" } as Actor, ["residente"]],
    ["admin_ph", admin, ["admin_ph"]],
    ["tesorero_consejo", { kind: "human", role: "tesorero_consejo", userId: "user-t" } as Actor, ["tesorero_consejo"]],
  ])("%s cannot request an opening: 403 forbidden_role", async (_label, actor, roles) => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await requestBidOpening(repo, requestBy(bidId, { actor, heldRoles: roles }))).toMatchObject({
      ok: false,
      status: 403,
      error: "forbidden_role",
    });
    expect(repo.approvals.size).toBe(0);
  });

  test("the Idempotency-Key is required: missing or too short is 400 missing_idempotency_key", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await requestBidOpening(repo, requestBy(bidId, { key: undefined }))).toMatchObject({
      ok: false,
      status: 400,
      error: "missing_idempotency_key",
    });
    expect(await requestBidOpening(repo, requestBy(bidId, { key: "short" }))).toMatchObject({ status: 400 });
  });

  test("the same requester repeating the same key gets the stored approval back: replayed, no second event or audit row", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    const eventsBefore = repo.outbox.length;
    const auditBefore = repo.auditTrail.length;
    const replay = await requestBidOpening(repo, requestBy(bidId, { now: new Date(now.getTime() + 60_000) }));
    expect(replay).toMatchObject({ ok: true, value: { replayed: true, approval: { openerRole: "presidente_consejo" } } });
    expect(repo.outbox.length).toBe(eventsBefore);
    expect(repo.auditTrail.length).toBe(auditBefore);
    expect(repo.approvals.size).toBe(1);
  });

  test("a different key while one approval is pending is 409 opening_already_requested", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    expect(await requestBidOpening(repo, requestBy(bidId, { key: "open-key-0002" }))).toMatchObject({
      ok: false,
      status: 409,
      error: "opening_already_requested",
    });
  });

  test("the other consejo member cannot take over a pending approval with his own key: 409 opening_already_requested", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    expect(
      await requestBidOpening(repo, requestBy(bidId, { actor: secretario, heldRoles: ["secretario_consejo"] })),
    ).toMatchObject({ ok: false, status: 409, error: "opening_already_requested" });
    expect(repo.approvals.get(bidId)!.openerUserId).toBe(USER_A);
  });

  test("an expired approval is replaced by a new request", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    const later = new Date(openingTime.getTime() + OPENING_APPROVAL_TTL_MS + 1);
    const again = await requestBidOpening(repo, requestBy(bidId, { key: "open-key-0003", now: later }));
    expect(again).toMatchObject({ ok: true, value: { replayed: false } });
    expect(repo.approvals.get(bidId)!.idempotencyKey).toBe("open-key-0003");
  });

  test("an agent cannot request an opening: 403 human_only_action", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await requestBidOpening(repo, requestBy(bidId, { actor: agent, heldRoles: ["presidente_consejo"] }))).toMatchObject({
      ok: false,
      status: 403,
      error: "human_only_action",
    });
    expect(repo.approvals.size).toBe(0);
  });

  test("the requester must still be a member of the coproperty with the role, checked by the repository: 403", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    repo.memberships.delete(membershipKey(copropertyId, USER_A));
    expect(await requestBidOpening(repo, requestBy(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
    expect(repo.approvals.size).toBe(0);
  });

  test("an unknown bid is 404 vendor_bid_not_found, and a bid of another coproperty too", async () => {
    const repo = setup();
    expect(await requestBidOpening(repo, requestBy("33333333-3333-4333-8333-333333333333"))).toMatchObject({
      ok: false,
      status: 404,
      error: "vendor_bid_not_found",
    });
    const bidId = await submittedBidId(repo);
    repo.grantMembership(OTHER_COPROPERTY, USER_A, ["presidente_consejo"]);
    expect(await requestBidOpening(repo, { ...requestBy(bidId), copropertyId: OTHER_COPROPERTY })).toMatchObject({
      ok: false,
      status: 404,
      error: "vendor_bid_not_found",
    });
  });

  test("a request on an opened bid is 409 bid_already_opened", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await openInTwoSteps(repo, bidId);
    expect(await requestBidOpening(repo, requestBy(bidId, { key: "open-key-9999" }))).toMatchObject({
      ok: false,
      status: 409,
      error: "bid_already_opened",
    });
  });
});

describe("D-12 step 2: opener B countersigns in his own session", () => {
  test("B's countersignature completes the opening: both roles, both user ids from the sessions, one opened event", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    const result = await countersignBidOpening(repo, countersignBy(bidId));
    expect(result).toMatchObject({
      ok: true,
      value: { id: bidId, amountMinor: AMOUNT_MINOR, currency: "COP", openedByRoles: ["presidente_consejo", "secretario_consejo"] },
    });
    const stored = repo.bids.get(bidId)!;
    expect(stored.openedByUserIdA).toBe(USER_A);
    expect(stored.openedByUserIdB).toBe(USER_B);
    expect(stored.openedByRoleA).toBe("presidente_consejo");
    expect(stored.openedByRoleB).toBe("secretario_consejo");
    expect(repo.approvals.has(bidId)).toBe(false);
    const event = repo.outbox.find((item) => item.topic === "vendor.bid.opened.v1");
    expect(Object.keys(event!.payload).sort()).toEqual(["bid_id", "coproperty_id", "event_id", "opened_at"]);
    expect(JSON.stringify(repo.outbox)).not.toContain(String(AMOUNT_MINOR));
    expect(JSON.stringify(repo.outbox)).not.toContain(USER_A);
    expect(JSON.stringify(result)).not.toContain(USER_A);
    expect(JSON.stringify(result)).not.toContain(USER_B);
  });

  test("the countersignature writes the vendor.bid.open audit row for B", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await openInTwoSteps(repo, bidId);
    expect(repo.auditTrail.map((row) => row.action)).toEqual([
      "vendor.invitation.create",
      "vendor.bid.submit",
      "vendor.bid.open_request",
      "vendor.bid.open",
    ]);
    expect(repo.auditTrail.at(-1)!.userId).toBe(USER_B);
  });

  test("the same user cannot countersign his own request: 409 dual_approval_required, and the approval stays pending", async () => {
    const repo = setup();
    repo.grantMembership(copropertyId, USER_A, ["presidente_consejo", "secretario_consejo"]);
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    expect(await countersignBidOpening(repo, countersignBy(bidId, { actor: presidente }))).toMatchObject({
      ok: false,
      status: 409,
      error: "dual_approval_required",
    });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    // The approval survived the refusal, so the other member can still complete it.
    expect(repo.approvals.has(bidId)).toBe(true);
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({ ok: true });
  });

  test("a countersigner holding only the requester's role is 409 dual_approval_required (same role twice)", async () => {
    const repo = setup();
    repo.grantMembership(copropertyId, USER_B, ["presidente_consejo"]);
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({
      ok: false,
      status: 409,
      error: "dual_approval_required",
    });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("a countersigner who is a member only of another coproperty is 403 forbidden_role; the approval stays pending", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    repo.memberships.delete(membershipKey(copropertyId, USER_B));
    repo.grantMembership(OTHER_COPROPERTY, USER_B, ["secretario_consejo"]);
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.approvals.has(bidId)).toBe(true);
    expect(repo.outbox.some((item) => item.topic === "vendor.bid.opened.v1")).toBe(false);
  });

  test("a countersigner without a consejo role in this coproperty is 403 forbidden_role", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    repo.grantMembership(copropertyId, USER_B, ["tesorero_consejo"]);
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
  });

  test("a non-consejo tenant member (admin_ph) cannot countersign: 403 forbidden_role, nothing opens, the approval stays pending", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    repo.grantMembership(copropertyId, USER_B, ["admin_ph"]);
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.approvals.has(bidId)).toBe(true);
  });

  test("a requester whose membership was revoked after requesting cannot be completed: 403, and the bid stays sealed", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    repo.memberships.delete(membershipKey(copropertyId, USER_A));
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({ ok: false, status: 403, error: "forbidden_role" });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("CEO decision: an opening at or before closes_at is 409 opening_before_close; nothing opens, the approval stays pending", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    // At the close instant the window is still closed: the envelope opens strictly after closes_at.
    expect(await countersignBidOpening(repo, countersignBy(bidId, { now: closesAt }))).toMatchObject({
      ok: false,
      status: 409,
      error: "opening_before_close",
    });
    expect(await countersignBidOpening(repo, countersignBy(bidId, { now: now }))).toMatchObject({
      ok: false,
      error: "opening_before_close",
    });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.approvals.has(bidId)).toBe(true);
    expect(repo.outbox.some((item) => item.topic === "vendor.bid.opened.v1")).toBe(false);
    expect(repo.auditTrail.map((row) => row.action)).not.toContain("vendor.bid.open");

    // The same approval opens the bid once the window has passed.
    expect(await countersignBidOpening(repo, countersignBy(bidId, { now: new Date(closesAt.getTime() + 1) }))).toMatchObject({ ok: true });
  });

  test("an expired approval is 409 opening_approval_expired and nothing is opened", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    const later = new Date(openingTime.getTime() + OPENING_APPROVAL_TTL_MS + 1);
    expect(await countersignBidOpening(repo, countersignBy(bidId, { now: later }))).toMatchObject({
      ok: false,
      status: 409,
      error: "opening_approval_expired",
    });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("an approval exactly at its expiry is expired (the instant is not open)", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    const atExpiry = new Date(openingTime.getTime() + OPENING_APPROVAL_TTL_MS);
    expect(await countersignBidOpening(repo, countersignBy(bidId, { now: atExpiry }))).toMatchObject({ status: 409, error: "opening_approval_expired" });
  });

  test("no pending approval (never requested, or an unknown bid) is 409 opening_not_requested", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({ ok: false, status: 409, error: "opening_not_requested" });
    expect(await countersignBidOpening(repo, countersignBy("33333333-3333-4333-8333-333333333333"))).toMatchObject({
      ok: false,
      status: 409,
      error: "opening_not_requested",
    });
  });

  test("an approval is consumed by its countersignature: a second countersignature is 409 bid_already_opened", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await openInTwoSteps(repo, bidId);
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({ ok: false, status: 409, error: "bid_already_opened" });
    expect(repo.outbox.filter((item) => item.topic === "vendor.bid.opened.v1")).toHaveLength(1);
  });

  test("an agent cannot countersign: 403 human_only_action, and the approval stays pending", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    await requestBidOpening(repo, requestBy(bidId));
    expect(await countersignBidOpening(repo, countersignBy(bidId, { actor: { ...agent, role: "secretario_consejo" } }))).toMatchObject({
      ok: false,
      status: 403,
      error: "human_only_action",
    });
    expect(repo.approvals.has(bidId)).toBe(true);
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
  });

  test("a bid cannot be opened without the two-step: no approval means no opening, whatever the second session claims", async () => {
    const repo = setup();
    const bidId = await submittedBidId(repo);
    expect(await countersignBidOpening(repo, countersignBy(bidId))).toMatchObject({ ok: false, status: 409 });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.outbox.some((item) => item.topic === "vendor.bid.opened.v1")).toBe(false);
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
          sealedPayloadEnc: sealBidPayload(
            KEYRING,
            { copropertyId, invitationId: invitation.id, bidId: "44444444-4444-4444-8444-444444444444" },
            { amount_minor: AMOUNT_MINOR, currency: "COP", document_ref: "COT-RACE" },
          ).ciphertext,
          keyVersion: 1,
          bidCommitment: "0".repeat(64),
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

describe("S8 audit trail: one row per issuance, submission, opening request and opening", () => {
  test("the four actions write audit rows in order, and the rows carry no token, contact email or amount", async () => {
    const repo = setup();
    const token = await issuedToken(repo);
    const submitted = await submitBid(repo, submitInput(token));
    if (!submitted.ok) throw new Error("setup failed");
    await openInTwoSteps(repo, submitted.value.id);

    expect(repo.auditTrail.map((row) => row.action)).toEqual([
      "vendor.invitation.create",
      "vendor.bid.submit",
      "vendor.bid.open_request",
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
