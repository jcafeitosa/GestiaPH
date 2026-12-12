import { describe, expect, test } from "bun:test";
import { computeEventWindow, eventUsername, generateEventPassword, isWithinWindow, parseMaxGuests } from "./event-policy.ts";

describe("event wifi policy", () => {
  test("window adds 30 min before and after by default (D-9)", () => {
    const w = computeEventWindow("2026-12-12T20:00:00Z", "2026-12-13T02:00:00Z")!;
    expect(w.validFrom.toISOString()).toBe("2026-12-12T19:30:00.000Z");
    expect(w.validUntil.toISOString()).toBe("2026-12-13T02:30:00.000Z");
  });

  test("buffers are configurable and clamped", () => {
    const w = computeEventWindow("2026-12-12T20:00:00Z", "2026-12-12T22:00:00Z", 0, 9999)!;
    expect(w.validFrom.toISOString()).toBe("2026-12-12T20:00:00.000Z");
    expect(w.validUntil.toISOString()).toBe("2026-12-13T00:00:00.000Z");
  });

  test("rejects invalid or inverted dates", () => {
    expect(computeEventWindow("nope", "2026-12-12T22:00:00Z")).toBeNull();
    expect(computeEventWindow("2026-12-12T22:00:00Z", "2026-12-12T20:00:00Z")).toBeNull();
    expect(computeEventWindow(undefined, undefined)).toBeNull();
  });

  test("max guests must be a sane positive integer", () => {
    expect(parseMaxGuests(80)).toBe(80);
    for (const bad of [0, -1, 1.5, 5001, "80", null, undefined]) expect(parseMaxGuests(bad)).toBeNull();
  });

  test("username is deterministic and valid; passwords are 10 unambiguous chars", () => {
    const u = eventUsername("3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c");
    expect(u).toBe("ev-3f2b8c1e5a4d");
    expect(u).toMatch(/^[a-z0-9._-]{3,32}$/);
    const p = generateEventPassword();
    expect(p).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
    expect(generateEventPassword()).not.toBe(p);
  });

  test("isWithinWindow is inclusive", () => {
    const w = computeEventWindow("2026-12-12T20:00:00Z", "2026-12-12T22:00:00Z", 0, 0)!;
    expect(isWithinWindow(new Date("2026-12-12T20:00:00Z"), w)).toBe(true);
    expect(isWithinWindow(new Date("2026-12-12T22:00:01Z"), w)).toBe(false);
  });
});
