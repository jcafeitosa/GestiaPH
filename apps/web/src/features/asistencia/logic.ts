// Pure rules for the staff time-tracking console (M39, capacidade 1). A time entry alternates: entry, exit.
import type { AttendanceKind, TimeEntryDto } from "@gestiaph/contracts/attendance";

/** The kind the next registration must have, given the entries already recorded (any order). */
export function nextKindAfter(entries: readonly Pick<TimeEntryDto, "kind" | "occurred_at">[]): AttendanceKind {
  const last = latestEntry(entries);
  return last?.kind === "entry" ? "exit" : "entry";
}

/** The most recent entry by server time, or null when none exists. */
export function latestEntry<T extends Pick<TimeEntryDto, "occurred_at">>(entries: readonly T[]): T | null {
  let latest: T | null = null;
  for (const entry of entries) {
    if (latest === null || entry.occurred_at > latest.occurred_at) latest = entry;
  }
  return latest;
}
