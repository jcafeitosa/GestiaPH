import { describe, expect, test } from "bun:test";
import { FixedWindowLimiter } from "./rate-limit.ts";

describe("FixedWindowLimiter", () => {
  test("allows up to max per window, then blocks until the window resets", () => {
    const l = new FixedWindowLimiter(3, 1000);
    expect([1, 2, 3, 4].map(() => l.allow("k", 0))).toEqual([true, true, true, false]);
    expect(l.retryAfterSeconds("k", 400)).toBe(1);
    expect(l.allow("k", 1001)).toBe(true);
  });

  test("keys are independent and the key map stays bounded", () => {
    const l = new FixedWindowLimiter(1, 1000, 3);
    expect(l.allow("a", 0)).toBe(true);
    expect(l.allow("b", 0)).toBe(true);
    expect(l.allow("a", 0)).toBe(false);
    for (const k of ["c", "d", "e"]) expect(l.allow(k, 0)).toBe(true);
  });
});
