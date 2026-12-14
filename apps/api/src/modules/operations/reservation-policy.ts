// M7 reservation rules as pure functions. No database, no clock access: callers pass `now`.
// Decisions D-2, D-3, D-4 and the RN-9 window come from docs/specs/modulos/M7-reservas.md and are
// marked [DECIDIDO-CEO 2026-12-10, revogável]. Changing a value here is a product decision, not a refactor.

import { RETENTION_MONTHS } from "../../compliance/retention.ts";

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
 * RN-6 (US-5, Q-5/#868): booking on behalf of the unit holder requires a motivo in es-CO. Since
 * migration 0130 the texto is persisted in reservation.motivo (tenant table) and the created
 * event carries only a hasMotivo flag: no free text in the append-only event store (CTO
 * decision, #313), because appended events cannot be suppressed later.
 *
 * Legal policy for the motivo (colombia CO; Ley 1581 de 2012, Decreto 1074 de 2015 que la
 * compila, Ley 675 de 2001 y, para reclamos de consumo, Ley 1480 de 2011):
 *
 * - Finalidad (Ley 1581 art. 4): documentar que una reserva en nombre del titular fue pedida y
 *   rendir cuentas de quién la creó, para qué unidad y zona; nunca fines de mercadeo.
 * - Base legal: no se usa el consentimiento del titular cuando un tercero (la administración)
 *   reserva en su nombre — esa autorización sería inválida o atribuible a otra persona. La base
 *   es la ejecución de la relación jurídica de uso del bien común y el deber legal del
 *   administrador de velar por los bienes comunes y cumplir el reglamento (Ley 675 arts. 51-52),
 *   en los términos del art. 10 de la Ley 1581; el responsable conserva la información con
 *   seguridad y la pone a disposición del titular (art. 17). El titular es avisado de la reserva
 *   creada en su nombre (consumidor M6, `created_on_behalf`).
 * - Naturaleza: dato personal no sensible (art. 5). El motivo es texto libre acotado (1..500):
 *   no deben registrarse datos sensibles (salud, biometría, origen, etc., art. 6) ni documentos
 *   de identidad; la finalidad no los necesita.
 * - Retención: máximo 12 meses desde el fin de la reserva (`ends_at`), ventana de reclamos y
 *   auditoría; vencida, el texto se anonimiza (`motivo = null`, `motivo_purged_at` fijado,
 *   migration 0139) y la fila operativa de la reserva permanece. Es un máximo, no un plazo de
 *   conservación obligatorio: el titular puede pedir la supresión anticipada una vez terminada
 *   la reserva (art. 8), y el vencimiento la impone aunque nadie la pida.
 * - Derechos del titular (art. 8, plazos del art. 14): conocer y acceder al motivo registrado
 *   sobre su unidad, actualizarlo/rectificarlo, solicitar su supresión, pedir prueba de la
 *   autorización cuando la base invocada sea el consentimiento, presentar quejas ante la SIC y
 *   revocar la autorización en los casos en que esa sea la base. Acceso y supresión se ejercen
 *   en la API (`GET /v1/reservations/mine` incluye el motivo de las unidades propias;
 *   `DELETE /v1/reservations/:id/motivo` suprime el texto de una reserva ya terminada).
 *
 * Política codificada el 2026-12-14 (Q-5); la revisión por asesor legal externo sigue pendiente
 * en el mismo sentido [RESOLVIDO-PROVISÓRIO] de las demás resoluciones de retención del repo.
 */
export const MAX_MOTIVO_LENGTH = 500;

/** Base legal y finalidad del motivo de reserva en nombre del titular (Ley 1581, Q-5/#868). */
export const MOTIVO_LAWFUL_BASIS = {
  purpose:
    "Documentar la reserva creada en nombre del titular (quién, para qué unidad y zona) y rendir cuentas de la gestión de zonas comunes.",
  bases: [
    "ejecucion_relacion_juridica_uso_bien_comun",
    "deber_legal_administrador_ley_675",
  ],
  consentIsBasis: false,
  citations: [
    "Ley 1581 de 2012 arts. 4 (finalidad), 5-6 (no sensibles), 8 (derechos), 10 (bases sin consentimiento), 14 (plazos), 17 (deberes del responsable)",
    "Decreto 1074 de 2015 (compila la reglamentación de la Ley 1581)",
    "Ley 675 de 2001 arts. 51-52 (funciones del administrador y del consejo)",
    "Ley 1480 de 2011 (reclamos e información veraz al consumidor, ventana de retención)",
  ],
  titularNotice: "El titular recibe aviso de la reserva creada en su nombre (consumidor M6).",
} as const;

/**
 * Derechos del titular sobre el motivo (Ley 1581 art. 8). Inventory of the full art. 8 set;
 * the API exposes access (`conocer_y_acceder`) and suppression (`solicitar_supresion`) today.
 * `actualizar_y_rectificar` has no endpoint yet (Q-5 known gap) — the motivo is an audit
 * record of who booked in the titular's name, so rectification is expected to run through
 * the admin SAC/manual path until an endpoint lands; do not read this list as "all live".
 */
export const MOTIVO_DATA_SUBJECT_RIGHTS = [
  "conocer_y_acceder",
  "actualizar_y_rectificar",
  "solicitar_supresion",
  "prueba_de_la_autorizacion",
  "queja_ante_la_sic",
  "revocar_la_autorizacion",
] as const;

/**
 * Retención máxima del texto del motivo: 12 meses desde `ends_at`. La fila de la reserva no se
 * borra; vencida la ventana, el texto libre se anonimiza (migration 0139). Mismo patrón que la
 * purga de visitantes de 90 días (migration 0124): conservar la operación, suprimir el PII.
 * El plazo vive en el registro central de retención (compliance/retention.ts, categoría
 * reservation_motivo) para que la purga, la política y el inventario PA-31 no diverjan.
 */
export const RESERVATION_MOTIVO_RETENTION_MONTHS = RETENTION_MONTHS.reservation_motivo;

/** Instant after which a motivo whose reservation ended at `endsAt` must be purged. */
export function motivoRetentionExpiresAt(endsAt: Date): Date {
  const expires = new Date(endsAt.getTime());
  expires.setUTCMonth(expires.getUTCMonth() + RESERVATION_MOTIVO_RETENTION_MONTHS);
  return expires;
}

/** True when the motivo has passed its retention at `now` (purge mandatory, not optional). */
export function isMotivoPastRetention(endsAt: Date, now: Date): boolean {
  return now.getTime() >= motivoRetentionExpiresAt(endsAt).getTime();
}

/**
 * Early suppression at the titular's request (Ley 1581 art. 8): eligible only once the
 * reservation has ended — while it is pending or running the motivo still serves its purpose
 * (who booked in the titular's name) — and never twice. Retention expiry does not block early
 * suppression: the 12-month window is a maximum for the responsable, not a hold against the
 * titular.
 */
export function isMotivoErasureEligible(
  reservation: { endsAt: Date; motivoPurgedAt: Date | null },
  now: Date,
): boolean {
  if (reservation.motivoPurgedAt !== null) return false;
  return now.getTime() > reservation.endsAt.getTime();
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
