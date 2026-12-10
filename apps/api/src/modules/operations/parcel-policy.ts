// M4 parcel rules as pure functions. No database, no clock access: callers pass `now`.
// Source: docs/specs/modulos/M4-paqueteria.md (RN-1 to RN-12, D-3 to D-8). Tags follow the M7 convention:
// [DECIDIDO-CEO 2026-12-10, revogavel] for product values taken from the spec recommendation, and
// [RESOLVIDO-PROVISORIO, revisao juridica pendente] for legal or retention questions (conservative choice).

import { hasAnyRole, Role } from "../../auth/roles.ts";

export const PARCEL_POLICY = {
  // RN-1 / D-4 [DECIDIDO-CEO 2026-12-10, revogavel]: notification SLA, 15 min after receipt.
  notifySlaMs: 15 * 60 * 1000,
  // RN-7 / D-5 [DECIDIDO-CEO 2026-12-10, revogavel]: a notified parcel older than 72 h is an alert, not a silent backlog.
  overdueAfterMs: 72 * 60 * 60 * 1000,
  // RN-5 / D-3 [RESOLVIDO-PROVISORIO, revisao juridica pendente]: the source sets no return deadline.
  // null = no automatic return; only an explicit admin_ph return can move a parcel to `returned`.
  returnAfterDays: null as number | null,
  // RN-6: recipient unit identifier length limit (free text is not allowed for the unit column).
  maxRecipientUnitLength: 32,
} as const;

export type ParcelStatus = "received" | "notified" | "delivered" | "returned";
export type ParcelAction = "notify" | "deliver" | "return";
export type ParcelPolicyError =
  | "invalid_transition"
  | "forbidden_role"
  | "delivery_proof_required"
  | "validation_error";
export type ParcelPolicyResult = { ok: true } | { ok: false; code: ParcelPolicyError };

/** RN-2 / RN-4 / RN-3 role matrix (spec section 3). Notify is shared with admin_ph; deliver is portería only. */
const ACTIONS: Record<ParcelAction, { from: ParcelStatus; to: ParcelStatus; roles: readonly string[] }> = {
  notify: { from: "received", to: "notified", roles: [Role.PORTERIA, Role.ADMIN_PH] },
  deliver: { from: "notified", to: "delivered", roles: [Role.PORTERIA] },
  return: { from: "notified", to: "returned", roles: [Role.ADMIN_PH] },
};

/**
 * RN-2: only the three canonical transitions exist. The state is checked before the role, so a wrong
 * state is always 409 `invalid_transition` even for a user who could never run the action.
 */
export function checkTransition(
  status: ParcelStatus,
  action: ParcelAction,
  roles: readonly string[],
): ParcelPolicyResult {
  const rule = ACTIONS[action];
  if (status !== rule.from) return { ok: false, code: "invalid_transition" };
  if (!hasAnyRole(roles, rule.roles)) return { ok: false, code: "forbidden_role" };
  return { ok: true };
}

/** Role gate for a custody action, checked before the parcel is loaded so a wrong role never learns the parcel state. */
export function canRunAction(action: ParcelAction, roles: readonly string[]): boolean {
  return hasAnyRole(roles, ACTIONS[action].roles);
}

/**
 * RN-4: a repeated notify on an already notified parcel is a no-op (200, no second send).
 * Returns true only when the caller should skip the send; the role check still applies.
 */
export function isRepeatNotify(status: ParcelStatus): boolean {
  return status === "notified";
}

/** RN-12 / section 3: who may register a parcel at the gate. */
export function canRegisterParcel(roles: readonly string[]): boolean {
  return hasAnyRole(roles, [Role.PORTERIA]);
}

/** Queue of pending parcels (`GET /v1/parcels/pending`, existing behaviour). */
export function canViewPendingQueue(roles: readonly string[]): boolean {
  return hasAnyRole(roles, [Role.PORTERIA, Role.ADMIN_PH]);
}

/**
 * Lookup of parcels by unit. Staff see any unit of the coproperty. Residents and copropietarios see only the units the
 * M1 user-to-unit link gives them (`unitsOfUser`, directorio/units-of-user.ts); the handler applies that scope.
 */
export function canLookupParcelsByUnit(roles: readonly string[]): boolean {
  return hasAnyRole(roles, [Role.PORTERIA, Role.ADMIN_PH, Role.STAFF, Role.RESIDENTE, Role.COPROPIETARIO]);
}

/** True when the caller may read any unit of the coproperty; otherwise the lookup is scoped to the caller's own units. */
export function seesAllUnits(roles: readonly string[]): boolean {
  return hasAnyRole(roles, [Role.PORTERIA, Role.ADMIN_PH, Role.STAFF]);
}

export type DeliveryProof =
  | { method: "otp"; otpCode: string }
  | { method: "signature"; signatureRef: string };

/**
 * RN-3 / D-6 [DECIDIDO-CEO 2026-12-10, revogavel]: delivery needs the recipient's name and one proof
 * (OTP or signature). Missing either answers 400 `delivery_proof_required`.
 */
export function checkDeliveryProof(
  deliveredToPerson: string | null | undefined,
  proof: DeliveryProof | null | undefined,
): ParcelPolicyResult {
  if (!deliveredToPerson || deliveredToPerson.trim().length === 0) {
    return { ok: false, code: "delivery_proof_required" };
  }
  if (!proof) return { ok: false, code: "delivery_proof_required" };
  if (proof.method === "otp") {
    return proof.otpCode.trim().length > 0 ? { ok: true } : { ok: false, code: "delivery_proof_required" };
  }
  if (proof.method === "signature") {
    return proof.signatureRef.trim().length > 0 ? { ok: true } : { ok: false, code: "delivery_proof_required" };
  }
  return { ok: false, code: "delivery_proof_required" };
}

/** RN-7: a notified, undelivered parcel is overdue when more than 72 h have passed since notification (strict). */
export function isOverdue(status: ParcelStatus, notifiedAt: Date, now: Date): boolean {
  if (status !== "notified") return false;
  return now.getTime() - notifiedAt.getTime() > PARCEL_POLICY.overdueAfterMs;
}

/**
 * RN-5: automatic return is due only when a per-coproperty `returnAfterDays` is set. With no value (today)
 * nothing is returned automatically.
 */
export function isReturnDue(
  status: ParcelStatus,
  notifiedAt: Date,
  now: Date,
  returnAfterDays: number | null = PARCEL_POLICY.returnAfterDays,
): boolean {
  if (status !== "notified" || returnAfterDays === null) return false;
  return now.getTime() - notifiedAt.getTime() >= returnAfterDays * 24 * 60 * 60 * 1000;
}

/**
 * Unit identifier from the request body or query. Trimmed, 1 to 32 characters. The unit column is NOT NULL,
 * so the RN-6 «Sin identificar» case (null unit) cannot be stored yet and is rejected here.
 */
export function checkRecipientUnit(raw: unknown): { ok: true; unit: string } | { ok: false; code: "validation_error" } {
  if (typeof raw !== "string") return { ok: false, code: "validation_error" };
  const unit = raw.trim();
  if (unit.length === 0 || unit.length > PARCEL_POLICY.maxRecipientUnitLength) {
    return { ok: false, code: "validation_error" };
  }
  return { ok: true, unit };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Optional unit reference (uuid of a unit of this coproperty; existence is checked in the store). Absent means null. */
export function checkOptionalUnitId(raw: unknown): { ok: true; unitId: string | null } | { ok: false; code: "validation_error" } {
  if (raw === undefined || raw === null) return { ok: true, unitId: null };
  if (typeof raw !== "string" || !UUID_PATTERN.test(raw)) return { ok: false, code: "validation_error" };
  return { ok: true, unitId: raw.toLowerCase() };
}

/** Optional client-generated id for idempotent registration (OPS-1, offline replay). Absent means no idempotency. */
export function checkClientEventId(raw: unknown): { ok: true; clientEventId: string | null } | { ok: false; code: "validation_error" } {
  if (raw === undefined || raw === null) return { ok: true, clientEventId: null };
  if (typeof raw !== "string" || !UUID_PATTERN.test(raw)) return { ok: false, code: "validation_error" };
  return { ok: true, clientEventId: raw.toLowerCase() };
}

/** Optional free-text carrier or tracking code: trimmed, at most 80 characters, empty means null. */
export function checkOptionalText(raw: unknown): { ok: true; value: string | null } | { ok: false; code: "validation_error" } {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, code: "validation_error" };
  const value = raw.trim();
  if (value.length > 80) return { ok: false, code: "validation_error" };
  return { ok: true, value: value.length === 0 ? null : value };
}
