// Pure rules for the M18 mudanzas console, shared by the page and its tests.
import type { MoveRequestRecord } from "./api.ts";

/** Only a requested move can be decided or cancelled from this console (spec M18 state machine). */
export function canDecide(status: MoveRequestRecord["status"]): boolean {
  return status === "requested";
}

export function canCancel(status: MoveRequestRecord["status"]): boolean {
  return status === "requested" || status === "approved";
}

/** Pending first, then by window start: the admin queue reads top-down. */
export function sortMoveRequests(items: readonly MoveRequestRecord[]): MoveRequestRecord[] {
  const rank = (s: MoveRequestRecord["status"]) => (s === "requested" ? 0 : 1);
  return [...items].sort((a, b) => rank(a.status) - rank(b.status) || a.window_start.localeCompare(b.window_start));
}

/** datetime-local value to an ISO instant with offset, or null when empty/invalid. */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** A window is submittable when both ends parse and the end is after the start (server revalidates). */
export function windowValid(start: string, end: string): boolean {
  const s = localInputToIso(start);
  const e = localInputToIso(end);
  return s !== null && e !== null && e > s;
}
