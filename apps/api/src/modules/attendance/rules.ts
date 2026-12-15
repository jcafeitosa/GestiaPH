// M39 capacidade 1: the pure rules of a time entry. No I/O here, so every rule is tested without a database.
import { HUMAN_EMPLOYMENT_KINDS, employmentKindValues, type AttendanceKind, type EmploymentKind } from "@gestiaph/contracts/attendance";

/** RN-1: a device event whose clock differs from the server's by more than this is rejected. */
export const MAX_DEVICE_SKEW_MS = 5 * 60_000;

/**
 * Ley 2101 de 2021 weekly ordinary-hours cap, parametrized by effective date (#418, RF-146).
 * Source: Ley 2101 de 2021 (Colombia), gradual reduction schedule — 47 h from 2023-07-15,
 * 46 h from 2024-07-15, 44 h from 2025-07-15, 42 h from 2026-07-15. There is no fixed 40 h cap.
 * Special regimes (private surveillance, special working days) and the effects of Ley 2466 de
 * 2025 are not decided here: they stay pending legal review (see ADR-007).
 */
export interface Ley2101WeeklyCapStep {
  /** ISO date (America/Bogota) from which this cap applies, inclusive. */
  effectiveFrom: string;
  weeklyHours: number;
}

export const LEY_2101_WEEKLY_CAP_SCHEDULE: readonly Ley2101WeeklyCapStep[] = [
  { effectiveFrom: "2023-07-15", weeklyHours: 47 },
  { effectiveFrom: "2024-07-15", weeklyHours: 46 },
  { effectiveFrom: "2025-07-15", weeklyHours: 44 },
  { effectiveFrom: "2026-07-15", weeklyHours: 42 },
];

function isIsoCalendarDate(value: string): boolean {
  const parts = value.split("-");
  if (parts.length !== 3) return false;
  const yearStr = parts[0];
  const monthStr = parts[1];
  const dayStr = parts[2];
  if (yearStr === undefined || monthStr === undefined || dayStr === undefined) return false;
  if (yearStr.length !== 4 || monthStr.length !== 2 || dayStr.length !== 2) return false;
  if (!parts.every((part) => /^[0-9]+$/.test(part))) return false;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

/**
 * Weekly ordinary-hours cap in force on an ISO date (YYYY-MM-DD). Returns null before the first
 * scheduled step, and for malformed dates, instead of asserting a cap the schedule does not cover.
 */
export function weeklyOrdinaryHoursOn(date: string): number | null {
  if (!isIsoCalendarDate(date)) return null;
  let cap: number | null = null;
  for (const step of LEY_2101_WEEKLY_CAP_SCHEDULE) {
    if (date >= step.effectiveFrom) cap = step.weeklyHours;
  }
  return cap;
}

/** The same cap in minutes, for shift-planning sums. Null when no cap applies on that date. */
export function weeklyOrdinaryMinutesOn(date: string): number | null {
  const hours = weeklyOrdinaryHoursOn(date);
  return hours === null ? null : hours * 60;
}

export type RuleError =
  | { error: "human_only_action" }
  | { error: "clock_skew_exceeded" }
  | { error: "entry_already_open" }
  | { error: "exit_without_entry" }
  | { error: "invalid_shift" }
  | { error: "outside_shift_window" }
  | { error: "invalid_attendance_policy" }
  | { error: "invalid_attendance_post" }
  | { error: "invalid_attendance_exception" }
  | { error: "invalid_overtime_request" }
  | { error: "self_approval_forbidden" }
  | { error: "approver_role_required" }
  | { error: "distinct_role_required" }
  | { error: "approval_not_pending" };

export type RuleResult<T = true> = { ok: true; value?: T } | { ok: false; error: RuleError };

/**
 * Employment as a domain value (RN-17, #554), not a bare string compared against a literal at each call site.
 * `kind` is the recognised employment kind; `isHuman` is derived from the kind alone, never trusted from input:
 * only a human employment (the `direct` kind M52 defines today) may mark time. An agent or a company has no
 * time entry, and an unrecognised kind fails closed (parse returns null, the mark is refused).
 */
export interface Employment {
  readonly kind: EmploymentKind;
  readonly isHuman: boolean;
}

function isHumanKind(kind: EmploymentKind): boolean {
  for (const human of HUMAN_EMPLOYMENT_KINDS) {
    if (human === kind) return true;
  }
  return false;
}

/** Parses a raw employment value (column text, or an Employment already built) into the domain value. */
export function parseEmployment(raw: unknown): Employment | null {
  const candidate = raw !== null && typeof raw === "object" && "kind" in raw ? raw.kind : raw;
  if (typeof candidate !== "string") return null;
  for (const kind of employmentKindValues) {
    if (kind === candidate) return { kind, isHuman: isHumanKind(kind) };
  }
  return null;
}

export function isHumanEmployment(employment: Employment | string | null | undefined): boolean {
  return parseEmployment(employment)?.isHuman ?? false;
}

/** RN-17: an agent has no time entry. Only a human employment may mark. */
export function requireHumanEmployment(employment: Employment | string): RuleResult {
  return isHumanEmployment(employment) ? { ok: true } : { ok: false, error: { error: "human_only_action" } };
}

/**
 * RN-1: the server time is the record. A device event carries its own clock, which must agree with the server's
 * within MAX_DEVICE_SKEW_MS. The app and QR events have no device clock and skip this check.
 */
export function checkDeviceClock(deviceTime: Date, serverTime: Date): RuleResult {
  return Math.abs(deviceTime.getTime() - serverTime.getTime()) > MAX_DEVICE_SKEW_MS
    ? { ok: false, error: { error: "clock_skew_exceeded" } }
    : { ok: true };
}

/**
 * Entries alternate per person: the next kind follows the last one. Nothing yet, or an exit, means the next is an
 * entry. An entry means the next is an exit. Two entries in a row, or an exit with no entry open, are refused.
 */
export function nextKindFor(lastKind: AttendanceKind | null): RuleResult<AttendanceKind> {
  if (lastKind === null || lastKind === "exit") return { ok: true, value: "entry" };
  return { ok: true, value: "exit" };
}

/** Checks a requested kind against the last one, for a client that names the kind (the QR shows both). */
export function checkRequestedKind(requested: AttendanceKind, lastKind: AttendanceKind | null): RuleResult {
  if (requested === "entry" && lastKind === "entry") return { ok: false, error: { error: "entry_already_open" } };
  if (requested === "exit" && (lastKind === null || lastKind === "exit")) {
    return { ok: false, error: { error: "exit_without_entry" } };
  }
  return { ok: true };
}
