import { describe, expect, test } from "bun:test";
import { canCancel, canDecide, localInputToIso, sortMoveRequests, windowValid } from "./logic.ts";
import type { MoveRequestRecord } from "./api.ts";

const req = (status: MoveRequestRecord["status"], window_start: string): MoveRequestRecord => ({
  id: "11111111-2222-4333-8444-555555555555",
  unit_id: "11111111-2222-4333-8444-555555555556",
  direction: "in",
  status,
  window_start,
  window_end: window_start,
  company_name: "Mudanzas Demo",
  has_vehicle: false,
  decided_at: null,
  decision_reason: null,
  created_at: window_start,
});

describe("move console rules", () => {
  test("only requested can be decided; requested/approved can be cancelled", () => {
    expect(canDecide("requested")).toBe(true);
    expect(canDecide("approved")).toBe(false);
    expect(canCancel("approved")).toBe(true);
    expect(canCancel("completed")).toBe(false);
  });
  test("pending first, then window start", () => {
    const sorted = sortMoveRequests([
      req("approved", "2026-12-20T14:00:00Z"),
      req("requested", "2026-12-22T14:00:00Z"),
      req("requested", "2026-12-21T14:00:00Z"),
    ]);
    expect(sorted.map((r) => r.window_start)).toEqual([
      "2026-12-21T14:00:00Z",
      "2026-12-22T14:00:00Z",
      "2026-12-20T14:00:00Z",
    ]);
  });
  test("window validation rejects empty and inverted windows", () => {
    expect(windowValid("", "2026-12-21T10:00")).toBe(false);
    expect(windowValid("2026-12-21T10:00", "2026-12-21T09:00")).toBe(false);
    expect(windowValid("2026-12-21T08:00", "2026-12-21T10:00")).toBe(true);
    expect(localInputToIso("nope")).toBeNull();
  });
});
