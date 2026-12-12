// M39 capacidade 1: the pure rules of a time entry. No I/O here, so every rule is tested without a database.
import type { AttendanceKind } from "@gestiaph/contracts/attendance";

/** RN-1: a device event whose clock differs from the server's by more than this is rejected. */
export const MAX_DEVICE_SKEW_MS = 5 * 60_000;

export type RuleError =
  | { error: "human_only_action" }
  | { error: "clock_skew_exceeded" }
  | { error: "entry_already_open" }
  | { error: "exit_without_entry" };

export type RuleResult<T = true> = { ok: true; value?: T } | { ok: false; error: RuleError };

/** RN-17: an agent has no time entry. Only a human employment (`direct`, as M52 defines it) may mark. */
export function requireHumanEmployment(employment: string): RuleResult {
  return employment === "direct" ? { ok: true } : { ok: false, error: { error: "human_only_action" } };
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
