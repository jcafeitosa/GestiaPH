// M7 reservation rules as pure functions. No database, no clock access: callers pass `now`.
// Decisions D-2, D-3, D-4 and the RN-9 window come from docs/specs/modulos/M7-reservas.md and are
// marked [DECIDIDO-CEO 2026-12-10, revogável]. Changing a value here is a product decision, not a refactor.

export const RESERVATION_POLICY = {
  // RN-9: anticipation window, 24 h to 90 days (canonical default, parameterizable per coproperty).
  minAnticipationMs: 24 * 60 * 60 * 1000,
  maxAnticipationMs: 90 * 24 * 60 * 60 * 1000,
  // D-2: active reservations (pending or confirmed) per unit.
  activeLimitPerUnit: 2,
  // D-4: maximum duration per zone (BBQ and salón reference value).
  maxDurationMs: 4 * 60 * 60 * 1000,
} as const;

export type ReservationStatus = "pending" | "confirmed" | "rejected" | "cancelled";
export type ReservationActor = "admin" | "holder" | "other";

export type PolicyError =
  | "invalid_range"
  | "too_soon"
  | "too_far"
  | "too_long"
  | "active_limit"
  | "blackout"
  | "invalid_transition"
  | "forbidden";

export type PolicyResult = { ok: true } | { ok: false; code: PolicyError };

export type Window = { startsAt: Date; endsAt: Date };

/** RN-3 / T-3 / T-13: the end must be strictly after the start, compared as instants. */
export function checkRange(w: Window): PolicyResult {
  if (!Number.isFinite(w.startsAt.getTime()) || !Number.isFinite(w.endsAt.getTime())) {
    return { ok: false, code: "invalid_range" };
  }
  if (w.startsAt.getTime() >= w.endsAt.getTime()) return { ok: false, code: "invalid_range" };
  return { ok: true };
}

/** RN-9 anticipation window, measured from `now`. */
export function checkAnticipation(w: Window, now: Date): PolicyResult {
  const delta = w.startsAt.getTime() - now.getTime();
  if (delta < RESERVATION_POLICY.minAnticipationMs) return { ok: false, code: "too_soon" };
  if (delta > RESERVATION_POLICY.maxAnticipationMs) return { ok: false, code: "too_far" };
  return { ok: true };
}

/** D-4: duration cap per zone. `maxDurationMs` may be overridden per zone; defaults to the policy value. */
export function checkDuration(w: Window, maxDurationMs: number = RESERVATION_POLICY.maxDurationMs): PolicyResult {
  if (w.endsAt.getTime() - w.startsAt.getTime() > maxDurationMs) return { ok: false, code: "too_long" };
  return { ok: true };
}

/** D-2: the unit may hold at most `limit` pending or confirmed reservations. */
export function checkActiveLimit(
  activeCountForUnit: number,
  limit: number = RESERVATION_POLICY.activeLimitPerUnit,
): PolicyResult {
  if (activeCountForUnit >= limit) return { ok: false, code: "active_limit" };
  return { ok: true };
}

/** RN-7: a blackout (maintenance, active work order) blocks any overlapping reservation. */
export function checkBlackout(w: Window, blackouts: readonly Window[]): PolicyResult {
  const hit = blackouts.some(
    (b) => b.startsAt.getTime() < w.endsAt.getTime() && b.endsAt.getTime() > w.startsAt.getTime(),
  );
  return hit ? { ok: false, code: "blackout" } : { ok: true };
}

/** RN-4: approval mode decides the initial status. D-3 makes every zone automatic; capacity is still checked elsewhere. */
export function initialStatus(approvalMode: "auto" | "manual"): "confirmed" | "pending" {
  return approvalMode === "auto" ? "confirmed" : "pending";
}

const TRANSITIONS: Record<ReservationStatus, readonly ReservationStatus[]> = {
  pending: ["confirmed", "rejected", "cancelled"],
  confirmed: ["cancelled"],
  rejected: [],
  cancelled: [],
};

/**
 * RN-4b / RN-5: only the admin approves or rejects. The holder or the admin may cancel.
 * Terminal states (rejected, cancelled) never move again.
 */
export function checkTransition(
  from: ReservationStatus,
  to: ReservationStatus,
  actor: ReservationActor,
): PolicyResult {
  if (!TRANSITIONS[from].includes(to)) return { ok: false, code: "invalid_transition" };
  if (to === "confirmed" || to === "rejected") {
    return actor === "admin" ? { ok: true } : { ok: false, code: "forbidden" };
  }
  // to === "cancelled"
  return actor === "admin" || actor === "holder" ? { ok: true } : { ok: false, code: "forbidden" };
}

/** Slots that block a new reservation: pending and confirmed only (RN-2). */
export function isBlocking(status: ReservationStatus): boolean {
  return status === "pending" || status === "confirmed";
}
