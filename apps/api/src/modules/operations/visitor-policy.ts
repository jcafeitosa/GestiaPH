// M3 portería rules as pure functions. No database, no clock access: callers pass `now`.
// Source: docs/specs/modulos/M3-porteria.md (RN-1, RN-2, RN-3, RN-4, RN-5, RN-7, section 3 matrix, section 5 states).
// Markers:
//   [DECIDIDO-CEO 2026-12-10, revogavel]  pending decision (D-n) settled by following the spec's recommendation.
//   [RESOLVIDO-PROVISORIO, revisao juridica pendente]  legal point; the conservative option is coded.
//   [PROVISORIO, ...]  value the spec does not set; a placeholder until the named owner decides.

import { createHash } from "node:crypto";
import { Role, hasAnyRole } from "../../auth/roles.ts";
import { normalizeDocumentNumber } from "./visitor-document-crypto.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const VISIT_POLICY = {
  // Q-8 is open (no default duration in the spec). The cap bounds one pre-authorization window.
  // [PROVISORIO, Q-8 pendente CEO+CPO]
  maxAuthorizationMs: 7 * DAY_MS,
  // One-time access codes (E2 QR / credential) have a short expiry. The spec gives no value.
  // [PROVISORIO, sem fonte na spec; CEO+CPO]
  maxAccessCodeTtlMs: 24 * HOUR_MS,
} as const;

// [DECIDIDO-CEO 2026-12-10, revogavel] D-6: visitor biometrics off by default (spec recommendation, G-DPA-BIO).
// [RESOLVIDO-PROVISORIO, revisao juridica pendente] RN-5: no biometric template is stored in the GestiaPH database.
export const BIOMETRICS_ENABLED = false;

export type VisitStatus = "planned" | "checked_in" | "checked_out" | "expired" | "revoked";
export type VisitKind = "pre_registered" | "walk_in";
export type VisitActor = "porteria" | "admin" | "host" | "system";

export type VisitError =
  | "invalid_range"
  | "window_in_past"
  | "too_long"
  | "visit_not_active"
  | "visit_not_yet_valid"
  | "visit_expired"
  | "reason_required"
  | "invalid_transition"
  | "forbidden"
  | "name_required"
  | "document_required"
  | "biometrics_disabled"
  | "blacklist_not_enabled"
  | "code_revoked"
  | "code_consumed"
  | "code_expired"
  | "invalid_ttl"
  | "invalid_client_event_id"
  | "invalid_field"
  | "invalid_document_number";

export type VisitResult = { ok: true } | { ok: false; code: VisitError };

const OK: VisitResult = { ok: true };
const fail = (code: VisitError): VisitResult => ({ ok: false, code });

export type AuthorizationWindow = { validFrom: Date; validTo: Date };

/**
 * Pre-authorization window (RN-2 fixes that every authorization has valid_to). The window must be a real range,
 * must not already be over at `now`, and must not exceed the provisional cap.
 */
export function checkAuthorizationWindow(w: AuthorizationWindow, now: Date): VisitResult {
  const from = w.validFrom.getTime();
  const to = w.validTo.getTime();
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) return fail("invalid_range");
  if (to <= now.getTime()) return fail("window_in_past");
  if (to - from > VISIT_POLICY.maxAuthorizationMs) return fail("too_long");
  return OK;
}

/**
 * RN-2: a planned visit whose valid_to has passed becomes `expired`. Other states do not change with time.
 * Read-side helper: the store writes the new state on the next action, it does not run a timer.
 */
export function statusAt(visit: { status: VisitStatus; validTo: Date }, now: Date): VisitStatus {
  if (visit.status === "planned" && now.getTime() >= visit.validTo.getTime()) return "expired";
  return visit.status;
}

/**
 * Check-in of a pre-registered visit (US-3, RN-2, T-3). The window is half-open: at valid_to the visit is already
 * expired. Walk-ins do not go through here; they are registered directly as checked in.
 */
export function checkEntry(
  visit: { status: VisitStatus; validFrom: Date; validTo: Date },
  now: Date,
): VisitResult {
  if (statusAt({ status: visit.status, validTo: visit.validTo }, now) === "expired") return fail("visit_expired");
  if (visit.status !== "planned") return fail("visit_not_active");
  if (now.getTime() < visit.validFrom.getTime()) return fail("visit_not_yet_valid");
  return OK;
}

// Visit state machine (spec section 5 status enum). Anything not listed here is an invalid transition.
const VISIT_TRANSITIONS: Record<VisitStatus, readonly VisitStatus[]> = {
  planned: ["checked_in", "revoked", "expired"],
  checked_in: ["checked_out"],
  checked_out: [],
  expired: [],
  revoked: [],
};

/**
 * Who may move a visit. Entry and exit belong to the gate (portería, admin). The host may revoke only their own
 * planned visit (matrix, section 3). Expiry is a system step (RN-2). Terminal states never move again.
 */
export function checkVisitTransition(from: VisitStatus, to: VisitStatus, actor: VisitActor): VisitResult {
  if (!VISIT_TRANSITIONS[from].includes(to)) return fail("invalid_transition");
  switch (to) {
    case "checked_in":
    case "checked_out":
      return actor === "porteria" || actor === "admin" ? OK : fail("forbidden");
    case "revoked":
      return actor === "admin" || actor === "host" ? OK : fail("forbidden");
    case "expired":
      return actor === "system" ? OK : fail("forbidden");
    default:
      return fail("invalid_transition");
  }
}

/**
 * Coded reasons for the visit bitácora (CISO review P2). Free text is not stored: visit_events.reason takes only these
 * values (CHECK in migration 0124). Keep this list identical to visit_events_reason_code_check.
 */
export const VISIT_EVENT_REASON_CODES = [
  "security_incident",
  "resident_request",
  "visit_cancelled",
  "credential_lost",
  "technical_fault",
  "emergency_access",
  "administrative_decision",
  "other",
] as const;

export type VisitEventReasonCode = (typeof VISIT_EVENT_REASON_CODES)[number];

/** RN-3 / RN-4: a revocation or a remote unlock needs a coded reason. */
export function checkReason(reason: unknown): VisitResult {
  if (typeof reason !== "string" || !(VISIT_EVENT_REASON_CODES as readonly string[]).includes(reason)) {
    return fail("reason_required");
  }
  return OK;
}

/** Normalised document number (see normalizeDocumentNumber in visitor-document-crypto.ts): 4 to 20 letters or digits. */
export function checkDocumentNumberShape(normalized: string): VisitResult {
  return /^[A-Z0-9]{4,20}$/.test(normalized) ? OK : fail("invalid_document_number");
}

/**
 * RN-1: a walk-in needs a visitor name and a document number. The document type list is country data (CO: pending
 * the legal advisor), so only presence is checked here.
 *
 * RF-149 (#421) minimisation: in synthetic development intake the document is optional (a synthetic
 * walk-in may carry no document at all); a document that is sent still has to be well-formed. Photo is
 * never collected on any path (it stays outside the allow-list in checkWalkInFields).
 */
export function checkWalkInIdentity(
  input: { visitor_name?: unknown; document_number?: unknown },
  opts: { documentOptional?: boolean } = {},
): VisitResult {
  if (typeof input.visitor_name !== "string" || input.visitor_name.trim().length === 0) return fail("name_required");
  if (typeof input.document_number !== "string" || input.document_number.trim().length === 0) {
    return opts.documentOptional ? OK : fail("document_required");
  }
  return checkDocumentNumberShape(normalizeDocumentNumber(input.document_number));
}

/**
 * Strict body of a walk-in (CISO review P1). Only these keys are accepted; any other key, including the raw scan
 * (`raw`), RH, minutiae, birth date or photo, is refused. `unit_id` is the unit that receives the visitor and
 * `destination` a short desk note (1 to 80 characters, migration 0124). Neither is echoed in an error.
 */
export const WALK_IN_ALLOWED_FIELDS: readonly string[] = [
  "document_type",
  "document_number",
  "visitor_name",
  "client_event_id",
  "kind",
  "unit_id",
  "destination",
];

/** [DECIDIDO-CEO 2026-12-10, revogavel] Maximum length of the walk-in destination (CHECK in migration 0124, same bound). */
export const DESTINATION_MAX_LENGTH = 80;

/**
 * Rejects any key outside the walk-in allow-list, and the optional fields that have a fixed shape. The answer is a
 * code only: it never names the key or echoes the value.
 */
export function checkWalkInFields(body: Record<string, unknown>): VisitResult {
  for (const key of Object.keys(body)) {
    if (!WALK_IN_ALLOWED_FIELDS.includes(key)) return fail("invalid_field");
  }
  if (body.document_type !== undefined && body.document_type !== "CC") return fail("invalid_field");
  if (body.unit_id !== undefined && (typeof body.unit_id !== "string" || !UUID.test(body.unit_id))) {
    return fail("invalid_field");
  }
  if (body.destination !== undefined) {
    if (typeof body.destination !== "string") return fail("invalid_field");
    if (body.destination.trim().length > DESTINATION_MAX_LENGTH) return fail("invalid_field");
  }
  return OK;
}

/**
 * Body of a pre-authorization. The document is not part of it: a host pre-authorizes a name and a window, and the
 * document is taken at the gate (walk-in), so no document number is stored before the visit happens.
 */
export const PRE_AUTHORIZATION_ALLOWED_FIELDS: readonly string[] = [
  "kind",
  "unit_id",
  "visitor_name",
  "valid_from",
  "valid_to",
  "client_event_id",
];

/** Same rule as checkWalkInFields, for the pre-authorization shape: any other key is refused, value never echoed. */
export function checkPreAuthorizationFields(body: Record<string, unknown>): VisitResult {
  for (const key of Object.keys(body)) {
    if (!PRE_AUTHORIZATION_ALLOWED_FIELDS.includes(key)) return fail("invalid_field");
  }
  return OK;
}

export type BlockKind = "admin_revocation" | "arrears" | "blacklist";

/**
 * Blocking a visitor (RN-7, D-12, D-13).
 * - arrears: never. A visitor cannot be blocked for the unit's debt until a Legal ADR exists (RN-7).
 *   [DECIDIDO-CEO 2026-12-10, revogavel] D-12, spec recommendation.
 * - blacklist: not enabled. D-13 waits for the legal text. [RESOLVIDO-PROVISORIO, revisao juridica pendente]
 * - admin_revocation: admin only, with a reason (RN-3 style). A revoked visit then refuses check-in (checkEntry).
 */
export function checkBlock(kind: BlockKind, actor: VisitActor, reason?: unknown): VisitResult {
  if (kind === "arrears") return fail("forbidden");
  if (kind === "blacklist") return fail("blacklist_not_enabled");
  if (actor !== "admin") return fail("forbidden");
  return checkReason(reason);
}

/** Roles that may register an entry (walk-in or check-in). Matrix, section 3. Vigilancia is left out (Q-11 open). */
export function canRegisterEntry(roles: readonly string[]): boolean {
  return hasAnyRole(roles, [Role.PORTERIA, Role.ADMIN_PH]);
}

/**
 * Who may create a pre-authorization. Until the user-to-unit link exists (no link in the code today, see the
 * reservation handlers), residents are refused and only the operations staff may create one.
 * Residents need the link and must target their own unit.
 */
export function canPreAuthorize(input: { roles: readonly string[]; hasUnitLink: boolean; unitIsOwn: boolean }): VisitResult {
  if (hasAnyRole(input.roles, [Role.ADMIN_PH, Role.PORTERIA])) return OK;
  const resident = hasAnyRole(input.roles, [Role.RESIDENTE, Role.COPROPIETARIO]);
  if (resident && input.hasUnitLink && input.unitIsOwn) return OK;
  return fail("forbidden");
}

/** RN-5 / D-6: a biometric template may be enrolled only when biometrics are enabled. Off by default. */
export function checkBiometricEnrolment(enabled: boolean = BIOMETRICS_ENABLED): VisitResult {
  return enabled ? OK : fail("biometrics_disabled");
}

export type AccessCodeState = { expiresAt: Date; consumedAt: Date | null; revokedAt: Date | null };

/**
 * One-time access code (E2 QR or credential). A code redeems once, before its expiry, and never after revocation.
 * Checked in this order: revoked, consumed, expired.
 */
export function checkAccessCodeRedeem(code: AccessCodeState, now: Date): VisitResult {
  if (code.revokedAt !== null) return fail("code_revoked");
  if (code.consumedAt !== null) return fail("code_consumed");
  if (now.getTime() >= code.expiresAt.getTime()) return fail("code_expired");
  return OK;
}

/** A requested TTL must be positive and within the provisional cap. */
export function checkAccessCodeTtl(ttlMs: number): VisitResult {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0 || ttlMs > VISIT_POLICY.maxAccessCodeTtlMs) return fail("invalid_ttl");
  return OK;
}

/**
 * Offline idempotency (M3 walk-in). The client (PWA) may send `client_event_id`, a UUID created on the device, so a
 * replayed request after a lost connection registers one entry, not two. Optional: absent or null is accepted.
 */
export function checkClientEventId(value: unknown): VisitResult {
  if (value === undefined || value === null) return OK;
  if (typeof value !== "string" || !UUID.test(value)) return fail("invalid_client_event_id");
  return OK;
}

/**
 * Pure idempotency key for a walk-in event. Scoped by coproperty so the same UUID from two tenants never collides.
 * Returns a fixed-size hex digest (64 chars) suitable for a unique column. The storage that enforces it does not
 * exist yet (see the M3 report: it needs a migration, not created here).
 */
export function walkInIdempotencyKey(input: { copropertyId: string; clientEventId: string }): string {
  const canonical = `walk_in|${input.copropertyId.toLowerCase()}|${input.clientEventId.toLowerCase()}`;
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
