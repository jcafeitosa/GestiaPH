// M62 onboarding rules without a database: idempotency key, step codes, and what blocks `ready` (RN-3).
import { describe, expect, test } from "bun:test";
import { isChecklistItem, isStepCode, missingForReady, readIdempotencyKey, STEP_CODES, CHECKLIST_ITEMS } from "./onboarding.ts";

describe("M62 onboarding rules", () => {
  test("Idempotency-Key must be 8 to 128 characters", async () => {
    const ok = readIdempotencyKey(new Request("http://x", { headers: { "idempotency-key": "onb-0001-abcdef" } }));
    expect(ok).toBe("onb-0001-abcdef");
    const short = readIdempotencyKey(new Request("http://x", { headers: { "idempotency-key": "short" } }));
    expect(short).toBeInstanceOf(Response);
    expect((short as Response).status).toBe(400);
    const none = readIdempotencyKey(new Request("http://x"));
    expect(none).toBeInstanceOf(Response);
  });

  test("step and checklist codes are closed lists", () => {
    expect(isStepCode("tenant_created")).toBe(true);
    expect(isStepCode("drop_table")).toBe(false);
    expect(isChecklistItem("go_live_reviewed")).toBe(true);
    expect(isChecklistItem("free_text")).toBe(false);
  });

  test("T-3 / RN-3: nothing done means everything is missing", () => {
    const missing = missingForReady([], []);
    expect(missing.steps).toEqual([...STEP_CODES]);
    expect(missing.checklist).toEqual([...CHECKLIST_ITEMS]);
  });

  test("a complete run has nothing missing", () => {
    const steps = STEP_CODES.map((c) => ({ step_code: c, status: "done" }));
    const checklist = CHECKLIST_ITEMS.map((c) => ({ item_code: c }));
    expect(missingForReady(steps, checklist)).toEqual({ steps: [], checklist: [] });
  });

  test("a failed step is still missing", () => {
    const steps = STEP_CODES.map((c) => ({ step_code: c, status: c === "units_imported" ? "failed" : "done" }));
    const checklist = CHECKLIST_ITEMS.map((c) => ({ item_code: c }));
    expect(missingForReady(steps, checklist).steps).toEqual(["units_imported"]);
  });
});
