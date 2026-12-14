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

/**
 * RN-6 (US-5): booking on behalf of the unit holder requires a motivo in es-CO. Since migration
 * 0130 the texto is persisted in reservation.motivo (tenant table) and the created event carries
 * only a hasMotivo flag: no free text in the append-only event store (CTO decision, #313).
 *
 * Legal basis and retention (#868, M7 Q-5): the copropiedad is the data controller and GestiaPH
 * the processor (privacy policy section 1). Finalidad (Ley 1581 art. 4 b): audit of the on-behalf
 * act and dispute resolution about the reservation. Minimization (art. 4 c): 500-char cap, only on
 * on-behalf bookings, never in the event store or in the holder notice. Temporalidad (Decreto 1377
 * art. 11): the text is kept 12 months from the reservation end (endsAt) and then anonymized by
 * the purge (migration 0142); the row and the hasMotivo flag stay as the historical record. Bounds
 * mirror the visitor purge (migration 0124): 30 days to 5 years. Marked
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: no external counsel has reviewed the period;
 * the number is a product choice, not a legal deadline. A titular suppression request (Ley 1581
 * arts. 8 e and 15) purges that unit's ended reservations ahead of the calendar (see store.ts).
 */
export const MAX_MOTIVO_LENGTH = 500;

/** Default retention of the motivo text after the reservation ends. Product choice, see above. */
export const RESERVATION_MOTIVO_RETENTION_DAYS = 365;
/** Caller-configurable bounds for the purge; the SQL function enforces the same range. */
export const RESERVATION_MOTIVO_RETENTION_MIN_DAYS = 30;
export const RESERVATION_MOTIVO_RETENTION_MAX_DAYS = 5 * 365;

/** Instant from which a motivo of a reservation ending at `endsAt` may be purged. */
export function motivoRetentionExpiresAt(
  endsAt: Date,
  retentionDays: number = RESERVATION_MOTIVO_RETENTION_DAYS,
): Date {
  return new Date(endsAt.getTime() + retentionDays * 24 * 60 * 60 * 1000);
}

/** True when the motivo of a reservation ended at `endsAt` is past retention at `now`. */
export function isMotivoPastRetention(
  endsAt: Date,
  now: Date,
  retentionDays: number = RESERVATION_MOTIVO_RETENTION_DAYS,
): boolean {
  return now.getTime() >= motivoRetentionExpiresAt(endsAt, retentionDays).getTime();
}

export type MotivoResult =
  | { ok: true; motivo: string }
  | { ok: false; code: "motivo_required" | "motivo_too_long" };

export function validateMotivo(value: unknown): MotivoResult {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { ok: false, code: "motivo_required" };
  }
  const motivo = value.trim();
  if (motivo.length > MAX_MOTIVO_LENGTH) return { ok: false, code: "motivo_too_long" };
  return { ok: true, motivo };
}

/** RN-8 (US-7): a confirmed reservation gets one reminder when it starts within this lead window. */
export const RESERVATION_REMINDER_LEAD_MS = 24 * 60 * 60 * 1000;

/** True only for a confirmed reservation starting soon (strictly after now, within the lead window). */
export function isReminderDue(
  reservation: { status: ReservationStatus; startsAt: Date },
  now: Date,
  leadMs: number = RESERVATION_REMINDER_LEAD_MS,
): boolean {
  if (reservation.status !== "confirmed") return false;
  const delta = reservation.startsAt.getTime() - now.getTime();
  return delta > 0 && leadMs >= delta;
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
