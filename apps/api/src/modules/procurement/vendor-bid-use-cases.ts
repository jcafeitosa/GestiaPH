// M43 vendor portal use cases (spec §3-§7). Pure orchestration over the domain rules and the repository port.
// No HTTP here: handlers map the Result to responses. User-facing messages are es-CO; identifiers are English.
import { randomUUID } from "node:crypto";
import {
  isBidClosed,
  isOpeningRole,
  checkInvitation,
  hashInvitationToken,
  isValidAmountMinor,
  issueInvitationToken,
  OPENING_ROLES,
  openingApprovalExpiry,
  requesterRoleFor,
  type InvitationState,
  type OpeningRole,
  VENDOR_ANONYMOUS_USER,
  VENDOR_COUNTRY_CODE,
  VENDOR_CURRENCY,
} from "./vendor-bid-domain.ts";
import { BidSealError, openBidPayload, sealBidPayload, type BidSealKeyring } from "./vendor-bid-seal.ts";
import { computeBidCommitment } from "./vendor-bid-commitment.ts";
import { unsealedBid } from "./vendor-bid-unsealed.ts";
import type {
  BidRecord,
  DomainEvent,
  InvitationRecord,
  SealedBidRow,
  UnsealedBid,
  VendorAuditEntry,
  VendorBidRepository,
} from "./vendor-bid-repository.ts";
import { logWarn } from "../../observability/logger.ts";

/** Human or agent (M52/M53). Agents propose; they never open bids or emit invitations (RN-5, ADR-019 §3). */
export type Actor = { kind: "human" | "agent"; role: string; userId: string };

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

export const MESSAGES = {
  forbiddenRole: "Tu rol no tiene permiso para esta acción.",
  humanOnlyAction: "Esta acción solo puede realizarla una persona.",
  bidNotFound: "Enlace de cotización inválido o vencido.",
  bidClosed: "La cotización ya cerró.",
  alreadySubmitted: "Ya se envió una propuesta con este enlace.",
  missingIdempotencyKey: `Idempotency-Key es obligatorio (${IDEMPOTENCY_KEY_MIN} a ${IDEMPOTENCY_KEY_MAX} caracteres).`,
  invalidAmountMinor: "El monto de la propuesta debe ser un número entero de centavos mayor que cero.",
  invalidDocumentRef: "Indica la referencia del documento de la propuesta.",
  invalidContactEmail: "El correo de contacto no es válido.",
  invalidScopeTitle: "Indica el alcance de la convocatoria.",
  invalidClosesAt: "La fecha de cierre debe ser posterior a hoy.",
  dualApprovalRequired: "La apertura requiere dos roles distintos del consejo y dos personas distintas.",
  bidNotFoundInCoproperty: "La propuesta no existe en esta copropiedad.",
  bidAlreadyOpened: "La propuesta ya fue abierta.",
  openingAlreadyRequested: "Ya hay una solicitud de apertura pendiente para esta propuesta.",
  openingNotRequested: "No hay una solicitud de apertura pendiente para esta propuesta.",
  openingApprovalExpired: "La solicitud de apertura venció. Vuelve a solicitarla.",
  openingBeforeClose: "Los sobres solo se pueden abrir después de la fecha de cierre de la convocatoria.",
  invalidOpenerRole: "El rol para abrir debe ser presidente o secretario del consejo.",
  bidUnsealFailed:
    "No se pudo abrir la propuesta: la verificación de integridad falló. La propuesta sigue sellada; avisa al administrador.",
  bidCommitmentMismatch:
    "No se pudo abrir la propuesta: los valores no coinciden con el compromiso registrado al enviarla. La propuesta sigue sellada; avisa al administrador.",
  sealUnavailable: "El cifrado de propuestas no está configurado. Avisa al administrador.",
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
// Views (what callers may see). None of them carries contact_email or the sealed payload reference.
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
  amountMinor: number;
  currency: string;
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
    amountMinor: bid.amountMinor,
    currency: bid.currency,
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
  const audit: VendorAuditEntry = {
    action: "vendor.invitation.create",
    userId: input.actor.userId,
    copropertyId: input.copropertyId,
    countryCode: VENDOR_COUNTRY_CODE,
  };
  const event: DomainEvent = {
    topic: "vendor.invitation.issued.v1",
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
      createdBy: input.actor.userId,
      countryCode: VENDOR_COUNTRY_CODE,
    },
    [event],
    audit,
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
  /** Integer minor units (COP cents). The form converts whole pesos to this before the call. */
  amountMinor: unknown;
  documentRef: unknown;
  now: Date;
  /**
   * Master keys for sealing the payload (CISO M3 §2), loaded lazily: only after the token and the invitation are known to
   * be usable. An anonymous caller with a dead or unknown link never reaches the seal configuration, so it cannot probe
   * it. A BidSealError from the loader answers 500 vendor_bid_seal_unavailable (nothing is stored).
   */
  keyring: () => BidSealKeyring;
};

/**
 * Sealed-bid submission (RN-2). Requires Idempotency-Key. One bid per token.
 *
 * Replay is not served: the stored bid is invisible to the vendor's session (RESTRICTIVE policy, migration 0092),
 * so a repeated call with the same key gets the same 409 already_submitted as a second key. A used token is 409 too,
 * because the token was consumed by a bid. Unknown, expired and closed tokens keep their 404 and 410.
 */
export async function submitBid(repo: VendorBidRepository, input: SubmitBidInput): Promise<Result<SubmittedBid>> {
  if (!isValidIdempotencyKey(input.idempotencyKey)) {
    return fail(400, "missing_idempotency_key", MESSAGES.missingIdempotencyKey);
  }
  if (!isValidAmountMinor(input.amountMinor)) {
    return fail(422, "invalid_amount_minor", MESSAGES.invalidAmountMinor);
  }
  const documentRef = typeof input.documentRef === "string" ? input.documentRef.trim() : "";
  if (documentRef.length === 0 || documentRef.length > 255) {
    return fail(422, "invalid_document_ref", MESSAGES.invalidDocumentRef);
  }
  const idempotencyKey = input.idempotencyKey.trim();
  const tokenHash = hashInvitationToken(input.token);

  const invitation = await repo.findInvitationByTokenHash(tokenHash);
  if (!invitation) return fail(404, "bid_not_found", MESSAGES.bidNotFound);

  const state = checkInvitation(toInvitationState(invitation), input.now);
  if (state === "used") return fail(409, "already_submitted", MESSAGES.alreadySubmitted);
  if (state !== "ok") return fail(404, "bid_not_found", MESSAGES.bidNotFound);
  if (isBidClosed(invitation.closesAt, input.now)) return fail(410, "bid_closed", MESSAGES.bidClosed);

  let keyring: BidSealKeyring;
  try {
    keyring = input.keyring();
  } catch (err) {
    if (err instanceof BidSealError) return fail(500, "vendor_bid_seal_unavailable", MESSAGES.sealUnavailable);
    throw err;
  }

  const bidId = randomUUID();
  const payload = { amount_minor: input.amountMinor, currency: VENDOR_CURRENCY, document_ref: documentRef };
  // Sealed before the repository is called: the port and the table only ever see the ciphertext (RN-2).
  const sealed = sealBidPayload(keyring, { copropertyId: invitation.copropertyId, invitationId: invitation.id, bidId }, payload);
  // The commitment (P1a) is stored in the same transaction as the sealed payload; the opening checks it before it writes.
  const bidCommitment = computeBidCommitment(
    keyring,
    { copropertyId: invitation.copropertyId, bidId, keyVersion: sealed.keyVersion },
    payload,
  );
  const audit: VendorAuditEntry = {
    action: "vendor.bid.submit",
    userId: VENDOR_ANONYMOUS_USER,
    copropertyId: invitation.copropertyId,
    countryCode: VENDOR_COUNTRY_CODE,
  };
  const event: DomainEvent = {
    topic: "vendor.bid.submitted.v1",
    payload: {
      event_id: randomUUID(),
      bid_id: bidId,
      coproperty_id: invitation.copropertyId,
      submitted_at: input.now.toISOString(),
    },
  };

  const outcome = await repo.submitBid(
    {
      tokenHash,
      invitationId: invitation.id,
      now: input.now,
      bid: {
        id: bidId,
        copropertyId: invitation.copropertyId,
        invitationId: invitation.id,
        sealedPayloadEnc: sealed.ciphertext,
        keyVersion: sealed.keyVersion,
        bidCommitment,
        idempotencyKey,
        submittedAt: input.now,
        countryCode: VENDOR_COUNTRY_CODE,
      },
    },
    [event],
    audit,
  );

  if (outcome.kind === "created") return ok({ id: outcome.bidId, submittedAt: outcome.submittedAt });
  if (outcome.kind === "already_submitted") return fail(409, "already_submitted", MESSAGES.alreadySubmitted);
  if (outcome.kind === "closed") return fail(410, "bid_closed", MESSAGES.bidClosed);
  return fail(404, "bid_not_found", MESSAGES.bidNotFound);
}

// ---------------------------------------------------------------------------
// Opening in two steps (D-12). A consejo member (opener A) requests the opening; the other consejo member (opener B),
// in his own session, countersigns it. Neither step takes a second person from a request body: A's identity and role
// come from A's session, B's from B's session. Both are checked against memberships under FOR SHARE (in the repository).
// ---------------------------------------------------------------------------

export type OpeningApprovalView = {
  bidId: string;
  openerRole: string;
  requestedAt: Date;
  expiresAt: Date;
};

export type RequestOpeningInput = {
  actor: Actor;
  copropertyId: string;
  bidId: string;
  /** Consejo roles the session holds in the active coproperty (requireTenantContext). */
  heldRoles: readonly string[];
  /** The role A opens with, when the session holds more than one consejo role. */
  requestedRole?: string;
  idempotencyKey: string | undefined | null;
  now: Date;
};

/**
 * Step 1 (opener A). Records one pending approval for the bid (RN-4, D-12). Expires 24 h later. The Idempotency-Key is
 * stored with the approval: the same requester repeating the same key gets the stored approval back (`replayed`); any
 * other request while one is pending is 409 opening_already_requested. Agents never request an opening (RN-5).
 */
export async function requestBidOpening(
  repo: VendorBidRepository,
  input: RequestOpeningInput,
): Promise<Result<{ approval: OpeningApprovalView; replayed: boolean }>> {
  if (input.actor.kind === "agent") return fail(403, "human_only_action", MESSAGES.humanOnlyAction);
  // Authorization before input validation: a caller with no consejo role gets 403, whatever the rest of the request says.
  if (!input.heldRoles.some((role) => isOpeningRole(role))) return fail(403, "forbidden_role", MESSAGES.forbiddenRole);
  if (!isValidIdempotencyKey(input.idempotencyKey)) {
    return fail(400, "missing_idempotency_key", MESSAGES.missingIdempotencyKey);
  }
  if (input.requestedRole !== undefined && !isOpeningRole(input.requestedRole)) {
    return fail(422, "invalid_opener_role", MESSAGES.invalidOpenerRole);
  }
  const openerRole: OpeningRole | null = requesterRoleFor(input.heldRoles, input.requestedRole);
  if (!openerRole) return fail(403, "forbidden_role", MESSAGES.forbiddenRole);

  const requestedAt = input.now;
  const event: DomainEvent = {
    topic: "vendor.bid.opening_requested.v1",
    payload: {
      event_id: randomUUID(),
      bid_id: input.bidId,
      coproperty_id: input.copropertyId,
      requested_at: requestedAt.toISOString(),
    },
  };
  const audit: VendorAuditEntry = {
    action: "vendor.bid.open_request",
    userId: input.actor.userId,
    copropertyId: input.copropertyId,
    countryCode: VENDOR_COUNTRY_CODE,
  };

  const outcome = await repo.requestOpening(
    {
      tenant: { copropertyId: input.copropertyId, userId: input.actor.userId },
      bidId: input.bidId,
      openerRole,
      idempotencyKey: input.idempotencyKey.trim(),
      requestedAt,
      expiresAt: openingApprovalExpiry(requestedAt),
    },
    [event],
    audit,
  );

  if (outcome.kind === "requested" || outcome.kind === "replayed") {
    return ok({
      approval: toApprovalView(outcome.approval),
      replayed: outcome.kind === "replayed",
    });
  }
  if (outcome.kind === "already_requested") return fail(409, "opening_already_requested", MESSAGES.openingAlreadyRequested);
  if (outcome.kind === "opener_not_member") return fail(403, "forbidden_role", MESSAGES.forbiddenRole);
  if (outcome.kind === "already_opened") return fail(409, "bid_already_opened", MESSAGES.bidAlreadyOpened);
  return fail(404, "vendor_bid_not_found", MESSAGES.bidNotFoundInCoproperty);
}

export type CountersignOpeningInput = {
  actor: Actor;
  copropertyId: string;
  bidId: string;
  now: Date;
  /** Master keys for opening the sealed payload (CISO M3 §2). Used only by this step. */
  keyring: BidSealKeyring;
};

/**
 * The unseal step the repository runs inside the countersignature transaction. The context is the stored row's own
 * identity, so a ciphertext moved to another bid, invitation or tenant fails authentication (AAD).
 */
function revealSealedBid(keyring: BidSealKeyring): (sealed: SealedBidRow) => UnsealedBid {
  return (sealed) => {
    try {
      const payload = openBidPayload(
        keyring,
        { copropertyId: sealed.copropertyId, invitationId: sealed.invitationId, bidId: sealed.id },
        { ciphertext: sealed.sealedPayloadEnc, keyVersion: sealed.keyVersion },
      );
      // The commitment (P1a) is recomputed from the unsealed values. The repository compares it with the stored one inside
      // vendor_open_bid_countersigned, before anything is written: the app role cannot read the stored value.
      const commitment = computeBidCommitment(
        keyring,
        { copropertyId: sealed.copropertyId, bidId: sealed.id, keyVersion: sealed.keyVersion },
        payload,
      );
      // The only UnsealedBid constructor (CEO condition 3): the values are the ones the seal opened, never the request's.
      return unsealedBid(payload, commitment);
    } catch (err) {
      // The warning carries the reason and the bid id only: never the payload, the ciphertext or the key.
      if (err instanceof BidSealError) {
        logWarn("vendor_bid_unseal_failed", { reason: err.reason, bidId: sealed.id });
      }
      throw err;
    }
  };
}

/**
 * Step 2 (opener B, his own session). Completes the opening in one transaction (repository): reads the sealed row through
 * vendor_read_sealed_bid (the approval proves the countersignature), then vendor_open_bid_countersigned consumes the pending
 * approval and records the opening, with the requester's user id (from the approval) and the countersigner's (from this
 * session). Refusals roll the transaction back, so the approval stays pending.
 *   - same user twice, or the same role twice: 409 dual_approval_required;
 *   - a user without a consejo role in this coproperty (or one not held under FOR SHARE as the declared role): 403
 *     forbidden_role (vendor_open_bid_countersigned.not_consejo);
 *   - no pending approval (never requested, already countersigned, unknown bid): 409 opening_not_requested;
 *   - expired approval: 409 opening_approval_expired;
 *   - closes_at not passed yet: 409 opening_before_close (the envelope opens only after it, CEO decision);
 *   - already opened: 409 bid_already_opened.
 */
export async function countersignBidOpening(
  repo: VendorBidRepository,
  input: CountersignOpeningInput,
): Promise<Result<OpenedBid>> {
  if (input.actor.kind === "agent") return fail(403, "human_only_action", MESSAGES.humanOnlyAction);

  const event: DomainEvent = {
    topic: "vendor.bid.opened.v1",
    payload: {
      event_id: randomUUID(),
      bid_id: input.bidId,
      coproperty_id: input.copropertyId,
      opened_at: input.now.toISOString(),
    },
  };
  const audit: VendorAuditEntry = {
    action: "vendor.bid.open",
    userId: input.actor.userId,
    copropertyId: input.copropertyId,
    countryCode: VENDOR_COUNTRY_CODE,
  };

  const outcome = await repo.countersignOpening(
    {
      tenant: { copropertyId: input.copropertyId, userId: input.actor.userId },
      bidId: input.bidId,
      now: input.now,
      unseal: revealSealedBid(input.keyring),
    },
    [event],
    audit,
  );

  if (outcome.kind === "opened") return ok(toOpenedBid(outcome.bid));
  if (outcome.kind === "not_requested") return fail(409, "opening_not_requested", MESSAGES.openingNotRequested);
  if (outcome.kind === "expired") return fail(409, "opening_approval_expired", MESSAGES.openingApprovalExpired);
  if (outcome.kind === "before_close") return fail(409, "opening_before_close", MESSAGES.openingBeforeClose);
  if (outcome.kind === "dual_approval_required") return fail(409, "dual_approval_required", MESSAGES.dualApprovalRequired);
  if (outcome.kind === "opener_not_member") return fail(403, "forbidden_role", MESSAGES.forbiddenRole);
  if (outcome.kind === "not_consejo") return fail(403, "forbidden_role", MESSAGES.forbiddenRole);
  if (outcome.kind === "commitment_mismatch") return fail(409, "bid_commitment_mismatch", MESSAGES.bidCommitmentMismatch);
  if (outcome.kind === "unseal_failed") return fail(500, "bid_unseal_failed", MESSAGES.bidUnsealFailed);
  return fail(409, "bid_already_opened", MESSAGES.bidAlreadyOpened);
}

export type PendingOpeningView = OpeningApprovalView & {
  /** True when the viewer is the one who requested it (only the countersigner can complete it). */
  requestedByYou: boolean;
};

export type ListPendingInput = { actor: Actor; copropertyId: string; now: Date };

/**
 * Pending opening approvals of the coproperty, for the consejo roles only (D-12). Shows the bid id, the requester's role
 * and the expiry, never an amount. The requester's user id is not returned; only whether it is the viewer.
 */
export async function listPendingBidOpenings(
  repo: VendorBidRepository,
  input: ListPendingInput,
): Promise<Result<PendingOpeningView[]>> {
  if (input.actor.kind === "agent" || !(OPENING_ROLES as readonly string[]).includes(input.actor.role)) {
    return fail(403, "forbidden_role", MESSAGES.forbiddenRole);
  }
  const rows = await repo.listPendingOpenings(
    { copropertyId: input.copropertyId, userId: input.actor.userId },
    input.now,
  );
  return ok(
    rows.map((row) => ({
      bidId: row.bidId,
      openerRole: row.openerRole,
      requestedAt: row.requestedAt,
      expiresAt: row.expiresAt,
      requestedByYou: row.requestedByUserId === input.actor.userId,
    })),
  );
}

function toApprovalView(approval: { bidId: string; openerRole: string; requestedAt: Date; expiresAt: Date }): OpeningApprovalView {
  return { bidId: approval.bidId, openerRole: approval.openerRole, requestedAt: approval.requestedAt, expiresAt: approval.expiresAt };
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
  const bids = await repo.listOpenedBids({ copropertyId: input.copropertyId, userId: input.actor.userId });
  return ok(bids.map(toOpenedBid));
}
