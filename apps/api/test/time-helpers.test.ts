// RF-099 (#371): the deterministic-time helpers, proven on explicit instants (no Date.now() in the
// assertions). The DB suites that use them (auth, recovery-mfa) stay gated on TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { seedReservationSlot } from "../src/modules/operations/fixture-store.ts";
import { msUntilSafeTotpWindow, totpAt } from "./totp.ts";
import { expectStaysEmptyFor, waitForCondition } from "./wait-for.ts";

describe("TOTP windows (RF-099)", () => {
  // RFC 4226/6238 known answer: secret "12345678901234567890" (ASCII) is GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
  // in base32; at T=59 s the SHA-1 code is 287082.
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

  test("totpAt matches the RFC test vector", () => {
    expect(totpAt(secret, 59_000)).toBe("287082");
    expect(totpAt(secret, 30_000)).toBe(totpAt(secret, 59_999));
    expect(totpAt(secret, 60_000)).not.toBe(totpAt(secret, 59_999));
  });

  test("a code minted 10 minutes of windows away never collides with the current one here", () => {
    // The recovery-mfa wrong-code check uses now + 10 min: 20 steps away, so no boundary matters.
    const now = 1_700_000_000_000;
    expect(totpAt(secret, now + 10 * 60_000)).not.toBe(totpAt(secret, now));
  });

  test("msUntilSafeTotpWindow waits only when the margin is too small", () => {
    const aligned = Math.floor(1_700_000_000_000 / 30_000) * 30_000;
    expect(msUntilSafeTotpWindow(aligned)).toBe(0);
    expect(msUntilSafeTotpWindow(aligned + 24_000)).toBe(0); // 6 s left >= 5 s margin
    expect(msUntilSafeTotpWindow(aligned + 26_000)).toBe(4_050); // 4 s left < margin: wait it out + settle
    expect(msUntilSafeTotpWindow(aligned + 29_999)).toBe(51);
  });
});

describe("seed reservation slot (RF-099)", () => {
  test("is 18:00 Bogotá seven days out and always in the future, whatever the load time", () => {
    // 2026-12-14T23:30Z is past 18:00 UTC: the old load-time slot (today 18:00 UTC + 7d) was already past.
    const lateUtc = Date.parse("2026-12-14T23:30:00.000Z");
    const slot = seedReservationSlot(lateUtc);
    expect(slot.startsAt.getTime()).toBeGreaterThan(lateUtc);
    expect(slot.startsAt.toISOString()).toBe("2026-12-21T23:00:00.000Z"); // Bogota day +7, 18:00-05:00
    expect(slot.endsAt.getTime() - slot.startsAt.getTime()).toBe(4 * 3_600_000);
    // Same Bogota day, different instants: identical slot, so seeder and test agree across processes.
    expect(seedReservationSlot(Date.parse("2026-12-14T05:00:00.000Z"))).toEqual(slot);
  });
});

describe("condition waits (RF-099)", () => {
  test("waitForCondition returns as soon as the condition holds, not at the deadline", async () => {
    let probes = 0;
    const value = await waitForCondition(
      async () => (++probes >= 3 ? "ready" : null),
      { timeoutMs: 2_000, intervalMs: 1, label: "probe" },
    );
    expect(value).toBe("ready");
    expect(probes).toBe(3);
  });

  test("waitForCondition times out with its label instead of returning empty", async () => {
    await expect(
      waitForCondition(async () => null, { timeoutMs: 20, intervalMs: 1, label: "outbox line" }),
    ).rejects.toThrow("outbox line not met within 20 ms");
  });

  test("expectStaysEmptyFor passes over a quiet window and fails fast on a late arrival", async () => {
    await expectStaysEmptyFor(async () => [], { timeoutMs: 15, intervalMs: 1 });
    let probes = 0;
    await expect(
      expectStaysEmptyFor(async () => (++probes >= 3 ? ["stray"] : []), { timeoutMs: 2_000, intervalMs: 1, label: "stray mail" }),
    ).rejects.toThrow("stray mail appeared");
    expect(probes).toBe(3);
  });
});
