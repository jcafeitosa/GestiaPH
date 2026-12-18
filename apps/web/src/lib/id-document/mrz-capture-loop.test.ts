// Pure logic with a simulated clock: every timestamp is passed in. No timers, no sleeps, no real date.
import { describe, expect, test } from "bun:test";
import {
  applyMrzFrame,
  expireMrzLoop,
  shouldCaptureFrame,
  startMrzLoop,
  type MrzLoopLimits,
} from "./mrz-capture-loop.ts";

const LIMITS: MrzLoopLimits = { maxAttempts: 3, timeoutMs: 1_000 };
const OK = {
  ok: true,
  record: { documentType: "CC", documentNumber: "10203040", firstName: "ANA", firstSurname: "PRUEBA", source: "mrz_td1" },
} as const;
const BAD = { ok: false, error: "bad_check_digit" } as const;
const MALFORMED = { ok: false, error: "malformed" } as const;

describe("MRZ frame loop: success", () => {
  test("the first valid frame ends the loop as done", () => {
    const start = startMrzLoop(0);
    const state = applyMrzFrame(start, OK, 100, LIMITS);
    expect(state).toEqual({ phase: "done", attempts: 1 });
    expect(shouldCaptureFrame(state, 200, LIMITS)).toBe(false);
  });

  test("failed frames are retried until a valid one arrives", () => {
    let state = startMrzLoop(0);
    state = applyMrzFrame(state, BAD, 100, LIMITS);
    expect(state).toEqual({ phase: "reading", attempts: 1, startedAt: 0, lastError: "bad_check_digit" });
    state = applyMrzFrame(state, MALFORMED, 200, LIMITS);
    state = applyMrzFrame(state, OK, 300, LIMITS);
    expect(state).toEqual({ phase: "done", attempts: 3 });
  });
});

describe("MRZ frame loop: budgets", () => {
  test("the attempt budget ends the loop after the last failed frame", () => {
    let state = startMrzLoop(0);
    for (const t of [10, 20, 30]) state = applyMrzFrame(state, BAD, t, LIMITS);
    expect(state).toEqual({ phase: "failed", attempts: 3, reason: "max_attempts", lastError: "bad_check_digit" });
    expect(shouldCaptureFrame(state, 40, LIMITS)).toBe(false);
  });

  test("a frame that arrives after the time budget is not accepted", () => {
    const state = applyMrzFrame(startMrzLoop(0), OK, 1_000, LIMITS);
    expect(state).toEqual({ phase: "failed", attempts: 0, reason: "timeout", lastError: null });
  });

  test("no frame in time is a timeout when the loop is expired", () => {
    const start = startMrzLoop(0);
    expect(expireMrzLoop(start, 999, LIMITS)).toBe(start);
    expect(expireMrzLoop(start, 1_000, LIMITS)).toEqual({
      phase: "failed",
      attempts: 0,
      reason: "timeout",
      lastError: null,
    });
  });

  test("a frame is captured only while both budgets remain", () => {
    const start = startMrzLoop(0);
    expect(shouldCaptureFrame(start, 0, LIMITS)).toBe(true);
    expect(shouldCaptureFrame(start, 999, LIMITS)).toBe(true);
    expect(shouldCaptureFrame(start, 1_000, LIMITS)).toBe(false);
  });

  test("a finished loop ignores later frames", () => {
    const done = applyMrzFrame(startMrzLoop(0), OK, 10, LIMITS);
    expect(applyMrzFrame(done, BAD, 20, LIMITS)).toBe(done);
  });
});

describe("MRZ frame loop: state holds codes only", () => {
  test("the state has no field for the OCR text or the image", () => {
    const state = applyMrzFrame(startMrzLoop(0), MALFORMED, 10, LIMITS);
    expect(Object.keys(state).sort()).toEqual(["attempts", "lastError", "phase", "startedAt"]);
  });
});
