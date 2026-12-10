// M72 worker authorization rules as pure functions. No database, no clock reads: callers pass `now` and the UTC offset.
// Source: docs/specs/propostas/M72-trabajadores-por-unidad.md (RN-1..RN-9, D-1..D-7).
// Markers:
//   [DECIDIDO-CEO 2026-12-10, revogavel]  pending decision (D-n) settled by following the spec's recommendation.
//   [RESOLVIDO-PROVISORIO, revisao juridica pendente]  legal point; the conservative option is coded.
//   [PROVISORIO, ...]  value the spec does not set; a placeholder until the named owner decides.

import { createHmac } from "node:crypto";
import { Role, hasAnyRole } from "../../auth/roles.ts";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export const WORKER_POLICY = {
  // D-2: validity cap per authorization, renewable by the resident. Per-coproperty setting (`maxValidityDays`).
  maxValidityDays: 90,
  // D-5: automatic exit 60 minutes after the window ends, marked `auto_exit`.
  exitGraceMinutes: 60,
  // D-1: automatic approval for recurring workers of one unit; admin mode is configurable per coproperty.
  defaultApprovalMode: "auto",
  // America/Bogota is UTC-5 all year (no DST). The offset is always passed in; this is only the default value.
  bogotaOffsetMinutes: -300,
  // The HMAC pepper is a secret. Anything shorter than this is refused as a configuration error.
  minPepperLength: 32,
} as const;

export const SERVICE_TYPES_ALLOWED = ["domestica", "obrero_reforma", "tecnico", "cuidador", "profesor", "otro"] as const;
// [PROVISORIO, lista de tipos de documento: pendente de assessoria juridica; so CC e lido pelo parser]
export const DOCUMENT_TYPES_ALLOWED = ["CC", "CE", "PA"] as const;

export type ApprovalMode = "auto" | "admin";
export type AuthorizationStatus = "requested" | "approved" | "rejected" | "revoked" | "expired";
export type WorkerActor = "admin" | "resident" | "porteria" | "system";
export type DocumentType = (typeof DOCUMENT_TYPES_ALLOWED)[number];
export type AccessKind = "entry" | "exit" | "denied" | "override";
export type ReaderKind = "pdf417_cedula" | "mrz_td1" | "manual";
export type DenialReason = "not_authorized" | "outside_period" | "outside_window" | "revoked" | "expired";

export type WorkerError =
  | "invalid_range"
  | "window_in_past"
  | "too_long"
  | "invalid_weekdays"
  | "invalid_window"
  | "invalid_transition"
  | "invalid_document"
  | "forbidden"
  | "reason_required"
  | "supplier_link_required"
  | "duplicate_authorization"
  | "override_not_needed"
  | "override_not_allowed"
  | "invalid_pepper";

export type WorkerResult = { ok: true } | { ok: false; code: WorkerError };

const OK: WorkerResult = { ok: true };
const fail = (code: WorkerError): WorkerResult => ({ ok: false, code });

// ---------------------------------------------------------------------------------------------------------------
// Local time (America/Bogota by explicit offset). A "local moment" is a calendar date plus a minute of the day.

export type LocalMoment = { dateKey: string; weekday: number; minuteOfDay: number };

/** Local wall-clock reading of an instant, for a fixed UTC offset in minutes. weekday: 0 = Sunday. */
export function toLocal(instant: Date, offsetMinutes: number): LocalMoment {
  const t = instant.getTime();
  if (!Number.isFinite(t)) throw new RangeError("toLocal: invalid instant");
  const shifted = new Date(t + offsetMinutes * MINUTE_MS);
  return {
    dateKey: shifted.toISOString().slice(0, 10),
    weekday: shifted.getUTCDay(),
    minuteOfDay: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date in YYYY-MM-DD form (2030-02-30 is refused). */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_KEY.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === value;
}

const dayIndex = (dateKey: string): number => Date.parse(`${dateKey}T00:00:00Z`) / DAY_MS;

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return dayIndex(to) - dayIndex(from);
}

export function addDays(dateKey: string, days: number): string {
  return new Date((dayIndex(dateKey) + days) * DAY_MS).toISOString().slice(0, 10);
}

export function weekdayOf(dateKey: string): number {
  return new Date(dayIndex(dateKey) * DAY_MS).getUTCDay();
}

// ---------------------------------------------------------------------------------------------------------------
// Weekday bitmask (smallint). Bit n = weekday n, 0 = Sunday ... 6 = Saturday. At least one day is required.

export const ALL_WEEKDAYS_MASK = 0b1111111;

export function weekdayMask(days: readonly number[]): number {
  return days.reduce((mask, d) => mask | (1 << d), 0);
}

export function hasWeekday(mask: number, weekday: number): boolean {
  return (mask & (1 << weekday)) !== 0;
}

export function isValidWeekdayMask(mask: unknown): mask is number {
  return typeof mask === "number" && Number.isInteger(mask) && mask >= 1 && mask <= ALL_WEEKDAYS_MASK;
}

// ---------------------------------------------------------------------------------------------------------------
// Daily window in minutes of the local day. start > end means the window crosses midnight (e.g. 20:00 to 02:00).
// end = 0 with start > 0 means "until midnight". start = end is refused: it is neither empty nor a full day.

export type TimeWindow = { startMinute: number; endMinute: number };

export function isValidWindow(w: TimeWindow): boolean {
  const ok = (m: number) => Number.isInteger(m) && m >= 0 && m <= 1439;
  return ok(w.startMinute) && ok(w.endMinute) && w.startMinute !== w.endMinute;
}

export const crossesMidnight = (w: TimeWindow): boolean => w.startMinute > w.endMinute;

export function isInWindow(minuteOfDay: number, w: TimeWindow): boolean {
  if (!crossesMidnight(w)) return minuteOfDay >= w.startMinute && minuteOfDay < w.endMinute;
  return minuteOfDay >= w.startMinute || minuteOfDay < w.endMinute;
}

/**
 * The date on which the window that contains this moment started. After midnight, a crossing window belongs to the
 * previous day: Saturday 01:00 under a Friday 20:00-02:00 window is a Friday shift. Null when outside any window.
 * Period and weekday checks use this date, so validity and the weekday mask follow the shift, not the clock date.
 */
export function windowDateKey(local: LocalMoment, w: TimeWindow): string | null {
  if (!isInWindow(local.minuteOfDay, w)) return null;
  if (crossesMidnight(w) && local.minuteOfDay < w.endMinute) return addDays(local.dateKey, -1);
  return local.dateKey;
}

/** Exit instant of the window that started on `windowDate`, plus the grace (D-5). */
export function windowEndInstant(windowDate: string, w: TimeWindow, offsetMinutes: number, graceMinutes: number): Date {
  const endDate = crossesMidnight(w) ? addDays(windowDate, 1) : windowDate;
  const localAsUtc = Date.parse(`${endDate}T00:00:00Z`) + (w.endMinute + graceMinutes) * MINUTE_MS;
  return new Date(localAsUtc - offsetMinutes * MINUTE_MS);
}

/**
 * Automatic exit for an open entry (RN-6, D-5). An entry outside any window (only possible through an exception)
 * exits at the end of the window on its own local date.
 */
export function autoExitAt(
  entryAt: Date,
  w: TimeWindow,
  offsetMinutes: number,
  graceMinutes: number = WORKER_POLICY.exitGraceMinutes,
): Date {
  const local = toLocal(entryAt, offsetMinutes);
  const windowDate = windowDateKey(local, w) ?? local.dateKey;
  return windowEndInstant(windowDate, w, offsetMinutes, graceMinutes);
}

// ---------------------------------------------------------------------------------------------------------------
// Authorization status machine (RN-2, RN-3). Terminal states never move again.

const AUTH_TRANSITIONS: Record<AuthorizationStatus, readonly AuthorizationStatus[]> = {
  requested: ["approved", "rejected", "revoked", "expired"],
  approved: ["revoked", "expired"],
  rejected: [],
  revoked: [],
  expired: [],
};

/** RN-2 / RN-3 / RN-5: approval and rejection belong to the administration; revocation to both, with a reason from the admin. */
export function checkAuthorizationTransition(
  from: AuthorizationStatus,
  to: AuthorizationStatus,
  actor: WorkerActor,
  reason?: unknown,
): WorkerResult {
  if (!AUTH_TRANSITIONS[from].includes(to)) return fail("invalid_transition");
  switch (to) {
    case "approved":
    case "rejected":
      return actor === "admin" ? OK : fail("forbidden");
    case "revoked":
      if (actor === "admin") return checkReason(reason);
      return actor === "resident" ? OK : fail("forbidden");
    case "expired":
      return actor === "system" ? OK : fail("forbidden");
    default:
      return fail("invalid_transition");
  }
}

/** RN-2 / D-1: the approval mode of the coproperty decides the status at request time. */
export function initialStatusFor(mode: ApprovalMode): "approved" | "requested" {
  return mode === "auto" ? "approved" : "requested";
}

/** RN-3 / RN-5: a reason is required when the administration revokes or grants an exception. */
export function checkReason(reason: unknown): WorkerResult {
  if (typeof reason !== "string" || reason.trim().length === 0) return fail("reason_required");
  return OK;
}

// ---------------------------------------------------------------------------------------------------------------
// Who may do what (RN-1, RN-3, section 2). The caller derives `unitLinks` from the database (unit_membership, M1);
// a unit_id from the request body is only ever checked against that list.

export function ownsUnit(unitLinks: readonly string[], unitId: string): boolean {
  return unitLinks.includes(unitId);
}

/** Only a resident or owner with a link to the unit may request an authorization for it. Otherwise 403. */
export function canRequestAuthorization(input: {
  roles: readonly string[];
  unitLinks: readonly string[];
  unitId: string;
}): WorkerResult {
  const resident = hasAnyRole(input.roles, [Role.RESIDENTE, Role.COPROPIETARIO]);
  if (!resident || !ownsUnit(input.unitLinks, input.unitId)) return fail("forbidden");
  return OK;
}

/** Who revokes: the administration (any unit, with reason) or the resident of the unit. Null means nobody. */
export function revokerRole(input: {
  roles: readonly string[];
  unitLinks: readonly string[];
  unitId: string;
}): "admin" | "resident" | null {
  if (hasAnyRole(input.roles, [Role.ADMIN_PH])) return "admin";
  const resident = hasAnyRole(input.roles, [Role.RESIDENTE, Role.COPROPIETARIO]);
  return resident && ownsUnit(input.unitLinks, input.unitId) ? "resident" : null;
}

/** Gate operations (check, entry, exit, exception) belong to the portería. Staff and directors only read. */
export function canOperateGate(roles: readonly string[]): WorkerResult {
  return hasAnyRole(roles, [Role.PORTERIA]) ? OK : fail("forbidden");
}

// ---------------------------------------------------------------------------------------------------------------
// Validity of a request (RN-1, D-2).

/** Dates are local (America/Bogota) calendar days, both ends inclusive. */
export function checkRequestPeriod(
  input: { validFrom: unknown; validTo: unknown },
  now: Date,
  offsetMinutes: number,
  maxValidityDays: number = WORKER_POLICY.maxValidityDays,
): WorkerResult {
  if (!isDateKey(input.validFrom) || !isDateKey(input.validTo)) return fail("invalid_range");
  const span = daysBetween(input.validFrom, input.validTo);
  if (span < 0) return fail("invalid_range");
  const today = toLocal(now, offsetMinutes).dateKey;
  if (daysBetween(today, input.validTo) < 0) return fail("window_in_past");
  if (span + 1 > maxValidityDays) return fail("too_long");
  return OK;
}

export function checkRequestSchedule(input: { weekdays: unknown; window: TimeWindow }): WorkerResult {
  if (!isValidWeekdayMask(input.weekdays)) return fail("invalid_weekdays");
  if (!isValidWindow(input.window)) return fail("invalid_window");
  return OK;
}

/** RN-8: an authorization that names a supplier needs an active supplier link at request time. */
export function checkSupplierLink(supplierId: string | null, linkActive: boolean): WorkerResult {
  if (supplierId === null) return OK;
  return linkActive ? OK : fail("supplier_link_required");
}

/** D-3: one active (requested or approved) authorization per worker and unit. */
export function checkNoActiveAuthorization(existing: readonly { status: AuthorizationStatus }[]): WorkerResult {
  const active = existing.some((a) => a.status === "requested" || a.status === "approved");
  return active ? fail("duplicate_authorization") : OK;
}

// ---------------------------------------------------------------------------------------------------------------
// Entry decision (RN-4, RN-5). Pure: the caller loads the authorization and passes `at` and the offset.

export type AuthorizationSnapshot = {
  status: AuthorizationStatus;
  validFrom: string;
  validTo: string;
  weekdays: number;
  window: TimeWindow;
  /** RN-8: true when the authorization names a supplier whose link is no longer active. Inherits as revocation. */
  supplierBlocked: boolean;
};

export type EntryDecision = { allowed: true; windowDate: string } | { allowed: false; reason: DenialReason };

/**
 * Decides one entry against one authorization. Order: status first (revoked before anything else), then the
 * period (outside_period before expired), then the window (weekday and hour). A period check uses the window date
 * when the moment is inside a window, otherwise the calendar date.
 */
export function decideEntry(auth: AuthorizationSnapshot, at: Date, offsetMinutes: number): EntryDecision {
  const deny = (reason: DenialReason): EntryDecision => ({ allowed: false, reason });
  if (auth.status === "revoked" || auth.supplierBlocked) return deny("revoked");
  if (auth.status === "expired") return deny("expired");
  if (auth.status !== "approved") return deny("not_authorized");

  const local = toLocal(at, offsetMinutes);
  const windowDate = windowDateKey(local, auth.window);
  const day = windowDate ?? local.dateKey;
  if (day < auth.validFrom) return deny("outside_period");
  if (day > auth.validTo) return deny("expired");
  if (windowDate === null || !hasWeekday(auth.weekdays, weekdayOf(windowDate))) return deny("outside_window");
  return { allowed: true, windowDate };
}

/** Precedence when a worker has several authorizations and none allows entry: the most specific reason wins. */
const DENIAL_PRECEDENCE: readonly DenialReason[] = ["outside_window", "outside_period", "expired", "revoked", "not_authorized"];

export function pickDenialReason(reasons: readonly DenialReason[]): DenialReason {
  if (reasons.length === 0) return "not_authorized";
  return DENIAL_PRECEDENCE.find((r) => reasons.includes(r)) ?? "not_authorized";
}

// ---------------------------------------------------------------------------------------------------------------
// Exception by the portería (D-4, RN-5). Only for period and schedule denials; never for revoked or no authorization.

export const OVERRIDABLE_DENIALS: readonly DenialReason[] = ["outside_period", "outside_window", "expired"];

export function checkOverride(input: {
  roles: readonly string[];
  denial: DenialReason | null;
  reason: unknown;
}): WorkerResult {
  if (!hasAnyRole(input.roles, [Role.PORTERIA])) return fail("forbidden");
  if (input.denial === null) return fail("override_not_needed");
  if (!OVERRIDABLE_DENIALS.includes(input.denial)) return fail("override_not_allowed");
  return checkReason(input.reason);
}

/** True when the last entry-type event is an open visit. Input: the kinds of one authorization, in order. */
export function isInside(kindsInOrder: readonly AccessKind[]): boolean {
  let inside = false;
  for (const kind of kindsInOrder) {
    if (kind === "entry" || kind === "override") inside = true;
    else if (kind === "exit") inside = false;
  }
  return inside;
}

// ---------------------------------------------------------------------------------------------------------------
// Document lookup key (RN-4, RN-9). The raw number is never stored or compared; the key is an HMAC-SHA256 over the
// normalized number, scoped to the coproperty in the message AND keyed with the coproperty's own pepper.

/** Uppercase, no spaces, dots or dashes; leading zeros dropped for digit-only numbers. Null when not plausible. */
export function normalizeDocumentNumber(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const compact = value.trim().toUpperCase().replace(/[\s.-]/g, "");
  if (!/^[A-Z0-9]{4,20}$/.test(compact)) return null;
  return /^\d+$/.test(compact) ? compact.replace(/^0+(?=\d)/, "") : compact;
}

export function documentLookupKey(
  input: { copropertyId: string; documentType: DocumentType; documentNumber: string },
  pepper: string,
): string {
  if (typeof pepper !== "string" || pepper.length < WORKER_POLICY.minPepperLength) {
    throw new RangeError("documentLookupKey: pepper missing or too short");
  }
  const number = normalizeDocumentNumber(input.documentNumber);
  if (number === null) throw new RangeError("documentLookupKey: invalid document number");
  const message = `worker-doc|${input.copropertyId.toLowerCase()}|${input.documentType}|${number}`;
  return createHmac("sha256", pepper).update(message, "utf8").digest("hex");
}
