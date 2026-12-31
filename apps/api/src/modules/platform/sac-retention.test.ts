// RF-143 / #415: retention policy for L0 tickets. Pure (no database): the cutoff and the eligibility rule.
import { describe, expect, test } from "bun:test";
import { isEligibleForPurge, retentionCutoff, SAC_L0_PURGED_SUBJECT } from "./sac-retention.ts";

const NOW = new Date("2026-12-16T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

describe("L0 ticket retention (RF-143 / #415)", () => {
  test("cutoff is now minus the retention window in days", () => {
    expect(retentionCutoff(NOW, 90).getTime()).toBe(NOW.getTime() - 90 * DAY);
  });

  test("rejects a window that is not a positive integer", () => {
    expect(() => retentionCutoff(NOW, 0)).toThrow(RangeError);
    expect(() => retentionCutoff(NOW, 1.5)).toThrow(RangeError);
  });

  test("a closed L0 ticket closed before the cutoff is eligible", () => {
    const cutoff = retentionCutoff(NOW, 90);
    expect(isEligibleForPurge({ tier: "L0", status: "cerrado", closedAt: new Date(NOW.getTime() - 100 * DAY) }, cutoff)).toBe(true);
  });

  test("a closed L0 ticket closed within the window is kept", () => {
    const cutoff = retentionCutoff(NOW, 90);
    expect(isEligibleForPurge({ tier: "L0", status: "cerrado", closedAt: new Date(NOW.getTime() - 10 * DAY) }, cutoff)).toBe(false);
  });

  test("open or resolved tickets are never purged, however old", () => {
    const cutoff = retentionCutoff(NOW, 90);
    const old = new Date(NOW.getTime() - 400 * DAY);
    expect(isEligibleForPurge({ tier: "L0", status: "en_proceso", closedAt: old }, cutoff)).toBe(false);
    expect(isEligibleForPurge({ tier: "L0", status: "resuelto", closedAt: old }, cutoff)).toBe(false);
    expect(isEligibleForPurge({ tier: "L0", status: "cerrado", closedAt: null }, cutoff)).toBe(false);
  });

  test("L1 and L2 tickets follow their own rule, not this one", () => {
    const cutoff = retentionCutoff(NOW, 90);
    const old = new Date(NOW.getTime() - 400 * DAY);
    expect(isEligibleForPurge({ tier: "L1", status: "cerrado", closedAt: old }, cutoff)).toBe(false);
    expect(isEligibleForPurge({ tier: "L2", status: "cerrado", closedAt: old }, cutoff)).toBe(false);
  });

  test("the purged subject is a fixed placeholder, never free text", () => {
    expect(SAC_L0_PURGED_SUBJECT).toBe("[retenido]");
  });
});
