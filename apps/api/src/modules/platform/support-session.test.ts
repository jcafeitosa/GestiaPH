import { describe, expect, test } from "bun:test";
import { isSupportSessionActive, supportSessionExpiresAt, SUPPORT_SESSION_TTL_MS } from "./support-session.ts";

describe("support session TTL (PLAT-16)", () => {
  const started = new Date("2026-12-10T13:00:00Z");

  test("TTL is exactly 4 hours", () => {
    expect(SUPPORT_SESSION_TTL_MS).toBe(4 * 60 * 60 * 1000);
    expect(supportSessionExpiresAt(started).toISOString()).toBe("2026-12-10T17:00:00.000Z");
  });

  test("session is active until 4 hours and expired at the instant of expiry", () => {
    const expires = supportSessionExpiresAt(started);
    expect(isSupportSessionActive(expires, new Date("2026-12-10T16:59:59.999Z"))).toBe(true);
    expect(isSupportSessionActive(expires, new Date("2026-12-10T17:00:00.000Z"))).toBe(false);
    expect(isSupportSessionActive(expires, new Date("2026-12-10T18:00:00.000Z"))).toBe(false);
  });
});
