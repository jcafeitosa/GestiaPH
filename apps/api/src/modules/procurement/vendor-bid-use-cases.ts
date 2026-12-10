// M43 vendor portal use cases (spec §3-§7). Pure orchestration over the domain rules and the repository port.
// No HTTP here: handlers map the Result to responses. User-facing messages are es-CO; identifiers are English.
import { randomUUID } from "node:crypto";
import {
  canSubmitBid,
  checkBidOpening,
  checkInvitation,
  hashInvitationToken,
  isBidClosed,
  type InvitationState,
  issueInvitationToken,
} from "./vendor-bid-domain.ts";
import type { BidRecord, DomainEvent, InvitationRecord, VendorBidRepository } from "./vendor-bid-repository.ts";

/** Human or agent (M52/M53). Agents propose; they never open bids or emit invitations (RN-5, ADR-019 §3). */
export type Actor = { kind: "human" | "agent"; role: string };

export type Failure = { ok: false; status: number; error: string; message: string };
export type Success<T> = { ok: true; value: T };
export type Result<T> = Success<T> | Failure;

/** Roles allowed to see opened bids (spec §3). Nobody sees a bid before its opening (RN-2). */
export const BID_VIEWER_ROLES: readonly string[] = [
  "admin_ph",
  "presidente_consejo",
  "secretario_consejo",
  "accountant",
  "revisor_fiscal",
];

export const IDEMPOTENCY_KEY_MIN = 8;
export const IDEMPOTENCY_KEY_MAX = 128;
export const AMOUNT_COP_MAX = 9_999_999_999_999_999.99; // numeric(18,2)

export const MESSAGES = {
  forbiddenRole: "Tu rol no tiene permiso para esta acción.",
  humanOnlyAction: "Esta acción solo puede realizarla una persona.",
  bidNotFound: "Enlace de cotización inválido o vencido.",
  bidClosed: "La cotización ya cerró.",
  alreadySubmitted: "Ya se envió una propuesta con este enlace.",
  idempotencyKeyReused: "La clave de idempotencia ya se usó con otra propuesta.",
  missingIdempotencyKey: `Idempotency-Key es obligatorio (${IDEMPOTENCY_KEY_MIN} a ${IDEMPOTENCY_KEY_MAX} caracteres).`,
  invalidAmountCop: "El monto de la propuesta debe ser mayor que cero.",
  invalidDocumentRef: "Indica la referencia del documento de la propuesta.",
  invalidContactEmail: "El correo de contacto no es válido.",
  invalidScopeTitle: "Indica el alcance de la convocatoria.",
  invalidClosesAt: "La fecha de cierre debe ser posterior a hoy.",
  dualApprovalRequired: "La apertura requiere dos roles distintos del consejo y dos personas distintas.",
  bidNotFoundInCoproperty: "La propuesta no existe en esta copropiedad.",
  bidAlreadyOpened: "La propuesta ya fue abierta.",
} as const;

/** Maps the persisted record to the shape the pure domain rules read (snake_case, see vendor-bid-domain.ts). */
function toInvitationState(invitation: InvitationRecord): InvitationState {
  return { expires_at: invitation.expiresAt, used_at: invitation.usedAt };
}

function fail(status: number, error: string, message: string): Failure {
  return { ok: false, status, error, message };
}

function ok<T>(value: T): Success<T> {
  return { ok: true, value };
}

// ---------------------------------------------------------------------------
// Views (what callers may see). None of them carries contact_email or coproperty-wide data by default.
// ---------------------------------------------------------------------------

export type IssuedInvitation = {
  id: string;
  copropertyId: string;
  scopeTitle: string;
  closesAt: Date;
  expiresAt: Date;
  /** Clear token, returned once at issuance. Only its hash is stored (RN-1). */
  token: string;
};

export type PublicInvitation = {
  scopeTitle: string;
  closesAt: Date;
};

export type SubmittedBid = {
  id: string;
  submittedAt: Date;
};

export type OpenedBid = {
  id: string;
  copropertyId: string;
  amountCop: number;
  documentRef: string;
  submittedAt: Date;
  openedAt: Date;
  openedByRoles: [string, string];
};

function toOpenedBid(bid: BidRecord): OpenedBid {
  if (!bid.openedAt || !bid.openedByRoleA || !bid.openedByRoleB) {
    throw new Error("toOpenedBid called on an unopened bid");
  }
  return {
    id: bid.id,
    copropertyId: bid.copropertyId,
    amountCop: bid.amountCop,
    documentRef: bid.documentRef,
    submittedAt: bid.submittedAt,
    openedAt: bid.openedAt,
    openedByRoles: [bid.openedByRoleA, bid.openedByRoleB],
  };
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidIdempotencyKey(key: string | undefined | null): key is string {
  if (typeof key !== "string") return false;
  const length = key.trim().length;
  return length >= IDEMPOTENCY_KEY_MIN && length <= IDEMPOTENCY_KEY_MAX;
}

function isValidAmountCop(amount: unknown): amount is number {
  return typeof amount === "number" && Number.isFinite(amount) && amount > 0 && amount <= AMOUNT_COP_MAX;
}

// ---------------------------------------------------------------------------
// Use cases
// ---------------------------------------------------------------------------

export type IssueInvitationInput = {
  actor: Actor;
  copropertyId: string;
  scopeTitle: string;
  contactEmail: string;
  closesAt: Date;
  now: Date;
};

/** D-2: only admin_ph emits invitations. Agents propose; a human emits (spec §3). */
export async function issueInvitation(
  repo: VendorBidRepository,
  input: IssueInvitationInput,
): Promise<Result<IssuedInvitation>> {
  if (input.actor.kind === "agent" || input.actor.role !== "admin_ph") {
    return fail(403, "forbidden_role", MESSAGES.forbiddenRole);
  }

  const scopeTitle = input.scopeTitle.trim();
  if (scopeTitle.length === 0) return fail(422, "invalid_scope_title", MESSAGES.invalidScopeTitle);

  const contactEmail = input.contactEmail.trim();
  if (!EMAIL_PATTERN.test(contactEmail)) return fail(422, "invalid_contact_email", MESSAGES.invalidContactEmail);

  if (Number.isNaN(input.closesAt.getTime()) || input.closesAt.getTime() <= input.now.getTime()) {
    return fail(422, "invalid_closes_at", MESSAGES.invalidClosesAt);
  }

  const issued = issueInvitationToken(input.now);
  const id = randomUUID();
  const event: DomainEvent = {
    topic: "vendor_invitation.issued.v1",
    payload: {
      event_id: randomUUID(),
      invitation_id: id,
      coproperty_id: input.copropertyId,
      expires_at: issued.expiresAt.toISOString(),
    },
  };

  const record = await repo.createInvitation(
    {
      id,
      copropertyId: input.copropertyId,
      tokenHash: issued.tokenHash,
      scopeTitle,
      contactEmail,
      closesAt: input.closesAt,
      expiresAt: issued.expiresAt,
    },
    [event],
  );

  return ok({
    id: record.id,
    copropertyId: record.copropertyId,
    scopeTitle: record.scopeTitle,
    closesAt: record.closesAt,
    expiresAt: record.expiresAt,
    token: issued.token,
  });
}

export type GetInvitationInput = { token: string; now: Date };

/**
 * Public read by token (no session). Unknown, expired and used tokens get the same 404, so the
 * response never reveals whether a token existed (RN-1). A usable token whose bid window has closed
 * (after closes_at) answers 410 bid_closed.
 */
export async function getInvitationByToken(
  repo: VendorBidRepository,
  input: GetInvitationInput,
): Promise<Result<PublicInvitation>> {
  const invitation = await repo.findInvitationByTokenHash(hashInvitationToken(input.token));
  if (!invitation || checkInvitation(toInvitationState(invitation), input.now) !== "ok") {
    return fail(404, "bid_not_found", MESSAGES.bidNotFound);
  }
  if (isBidClosed(invitation.closesAt, input.now)) return fail(410, "bid_closed", MESSAGES.bidClosed);
  return ok({ scopeTitle: invitation.scopeTitle, closesAt: invitation.closesAt });
}

export type SubmitBidInput = {
  token: string;
  idempotencyKey: string | undefined | null;
  amountCop: unknown;
  documentRef: unknown;
  now: Date;
};

export type SubmitBidValue = { bid: SubmittedBid; replayed: boolean };

/**
 * Sealed-bid submission (RN-2). Requires Idempotency-Key. A repeated call with the same key and the same
 * payload returns the original bid without a new event (replay). A different key, or the same key with a
 * different payload, is rejected: 409 already_submitted or idempotency_key_reused.
 */
export async function submitBid(repo: VendorBidRepository, input: SubmitBidInput): Promise<Result<SubmitBidValue>> {
  if (!isValidIdempotencyKey(input.idempotencyKey)) {
    return fail(400, "missing_idempotency_key", MESSAGES.missingIdempotencyKey);
  }
  if (!isValidAmountCop(input.amountCop)) {
    return fail(422, "invalid_amount_cop", MESSAGES.invalidAmountCop);
  }
  const documentRef = typeof input.documentRef === "string" ? input.documentRef.trim() : "";
  if (documentRef.length === 0 || documentRef.length > 255) {
    return fail(422, "invalid_document_ref", MESSAGES.invalidDocumentRef);
  }
  const idempotencyKey = input.idempotencyKey.trim();

  const invitation = await repo.findInvitationByTokenHash(hashInvitationToken(input.token));
  if (!invitation) return fail(404, "bid_not_found", MESSAGES.bidNotFound);

  const existing = await repo.findBidByInvitationId(invitation.id);
  if (existing) return resolveExistingBid(existing, { amountCop: input.amountCop, documentRef, idempotencyKey });

  if (!canSubmitBid(toInvitationState(invitation), input.now)) return fail(404, "bid_not_found", MESSAGES.bidNotFound);
  if (isBidClosed(invitation.closesAt, input.now)) return fail(410, "bid_closed", MESSAGES.bidClosed);

  const bidId = randomUUID();
  const event: DomainEvent = {
    topic: "vendor_bid.submitted.v1",
    payload: {
      event_id: randomUUID(),
      bid_id: bidId,
      coproperty_id: invitation.copropertyId,
      submitted_at: input.now.toISOString(),
    },
  };

  const outcome = await repo.submitBid(
    {
      invitationId: invitation.id,
      now: input.now,
      bid: {
        id: bidId,
        copropertyId: invitation.copropertyId,
        invitationId: invitation.id,
        amountCop: input.amountCop,
        documentRef,
        idempotencyKey,
        submittedAt: input.now,
      },
    },
    [event],
  );

  if (outcome.kind === "created") {
    return ok({ bid: { id: outcome.bid.id, submittedAt: outcome.bid.submittedAt }, replayed: false });
  }
  if (outcome.kind === "already_submitted") {
    return resolveExistingBid(outcome.bid, { amountCop: input.amountCop, documentRef, idempotencyKey });
  }
  if (outcome.kind === "closed") return fail(410, "bid_closed", MESSAGES.bidClosed);
  return fail(404, "bid_not_found", MESSAGES.bidNotFound);
}

function resolveExistingBid(
  existing: BidRecord,
  incoming: { amountCop: number; documentRef: string; idempotencyKey: string },
): Result<SubmitBidValue> {
  if (existing.idempotencyKey !== incoming.idempotencyKey) {
    return fail(409, "already_submitted", MESSAGES.alreadySubmitted);
  }
  if (existing.amountCop !== incoming.amountCop || existing.documentRef !== incoming.documentRef) {
    return fail(409, "idempotency_key_reused", MESSAGES.idempotencyKeyReused);
  }
  return ok({ bid: { id: existing.id, submittedAt: existing.submittedAt }, replayed: true });
}

export type OpenBidInput = {
  actor: Actor;
  bidId: string;
  openerRoleA: string;
  openerRoleB: string;
  /** Wire names opener_user_id_a / opener_user_id_b. Must belong to two different people. */
  openerUserIdA: string;
  openerUserIdB: string;
  now: Date;
};

/**
 * Opens one sealed bid (RN-4, D-3). Agents get human_only_action (RN-5). Two distinct consejo roles and two
 * distinct people (user ids) are required; the same user twice is 409 dual_approval_required.
 * Opening is recorded once and emits vendor_bid.opened.v1 in the same atomic write.
 */
export async function openBid(repo: VendorBidRepository, input: OpenBidInput): Promise<Result<OpenedBid>> {
  if (input.actor.kind === "agent") return fail(403, "human_only_action", MESSAGES.humanOnlyAction);

  const decision = checkBidOpening(input.openerRoleA, input.openerRoleB, input.openerUserIdA, input.openerUserIdB);
  if (!decision.ok) {
    return decision.error === "forbidden_role"
      ? fail(403, "forbidden_role", MESSAGES.forbiddenRole)
      : fail(409, "dual_approval_required", MESSAGES.dualApprovalRequired);
  }

  const bid = await repo.findBidById(input.bidId);
  if (!bid) return fail(404, "vendor_bid_not_found", MESSAGES.bidNotFoundInCoproperty);

  const event: DomainEvent = {
    topic: "vendor_bid.opened.v1",
    payload: {
      event_id: randomUUID(),
      bid_id: bid.id,
      coproperty_id: bid.copropertyId,
      opened_at: input.now.toISOString(),
    },
  };

  const outcome = await repo.openBid(
    {
      bidId: bid.id,
      openedByRoleA: input.openerRoleA,
      openedByRoleB: input.openerRoleB,
      openedByUserIdA: input.openerUserIdA,
      openedByUserIdB: input.openerUserIdB,
      openedAt: input.now,
    },
    [event],
  );

  if (outcome.kind === "opened") return ok(toOpenedBid(outcome.bid));
  if (outcome.kind === "already_opened") return fail(409, "bid_already_opened", MESSAGES.bidAlreadyOpened);
  return fail(404, "vendor_bid_not_found", MESSAGES.bidNotFoundInCoproperty);
}

export type ListBidsInput = { actor: Actor; copropertyId: string };

/**
 * Lists only opened bids. Unopened bids are absent for every role, admin_ph included, so the response
 * does not reveal even how many sealed bids exist (RN-2).
 */
export async function listOpenedBids(repo: VendorBidRepository, input: ListBidsInput): Promise<Result<OpenedBid[]>> {
  if (input.actor.kind === "agent" || !BID_VIEWER_ROLES.includes(input.actor.role)) {
    return fail(403, "forbidden_role", MESSAGES.forbiddenRole);
  }
  const bids = await repo.listOpenedBids(input.copropertyId);
  return ok(bids.map(toOpenedBid));
}
