// RF-027 (#314): retention is fail-closed. No legal period lives in code: every default policy has a
// null period, automatic purge is off, and a missing/incomplete policy never makes a record purgeable.
// The numbers a future legal opinion may set arrive as policy rows (retention_policy), never as constants here.
import { describe, expect, test } from "bun:test";
import {
  buildPurgeExecutedEvent,
  DEFAULT_RETENTION_POLICIES,
  defaultRetentionPolicy,
  isPastRetention,
  purgeDecision,
  RETENTION_CATEGORIES,
  retentionExpiresAt,
  type RetentionPolicy,
} from "./retention.ts";

const created = new Date("2026-01-15T10:00:00Z");
const farFuture = new Date("2126-01-15T10:00:00Z");

function policy(overrides: Partial<RetentionPolicy> = {}): RetentionPolicy {
  const base = defaultRetentionPolicy("CO", "access_auth_log");
  if (base === null) throw new Error("default access_auth_log policy missing");
  return { ...base, ...overrides };
}

describe("default retention policies (fail-closed)", () => {
  test("every category has exactly one default policy and none of them can purge", () => {
    expect(DEFAULT_RETENTION_POLICIES.map((p) => p.category).sort()).toEqual([...RETENTION_CATEGORIES].sort());
    for (const p of DEFAULT_RETENTION_POLICIES) {
      expect(p.periodMonths).toBeNull();
      expect(p.legalBasisRef).toBeNull();
      expect(p.purgeEnabled).toBe(false);
      expect(p.legalHold).toBe(false);
      expect(retentionExpiresAt(p, created)).toBeNull();
      // Even a century later, a policy without a period never expires a record.
      expect(isPastRetention(p, created, farFuture)).toBe(false);
      expect(purgeDecision(p, created, farFuture)).toEqual({ eligible: false, reason: "no_period" });
    }
  });

  test("the original log categories stay in the single policy table", () => {
    expect(RETENTION_CATEGORIES).toContain("access_auth_log");
    expect(RETENTION_CATEGORIES).toContain("security_audit");
    expect(defaultRetentionPolicy("CO", "access_auth_log")?.countryCode).toBe("CO");
    expect(defaultRetentionPolicy("CO", "no_such_category" as never)).toBeNull();
  });
});

describe("purge decision", () => {
  test("a missing policy never purges", () => {
    expect(purgeDecision(null, created, farFuture)).toEqual({ eligible: false, reason: "no_policy" });
  });

  test("a period without legal basis never purges", () => {
    expect(purgeDecision(policy({ periodMonths: 6, purgeEnabled: true }), created, farFuture)).toEqual({
      eligible: false,
      reason: "missing_legal_basis",
    });
  });

  test("a period with the none action never purges", () => {
    expect(
      purgeDecision(
        policy({ periodMonths: 6, purgeEnabled: true, legalBasisRef: "parecer-2026-01", action: "none" }),
        created,
        farFuture,
      ),
    ).toEqual({ eligible: false, reason: "no_action" });
  });

  test("legal hold wins over an expired period", () => {
    expect(
      purgeDecision(
        policy({ periodMonths: 6, purgeEnabled: true, legalBasisRef: "parecer-2026-01", legalHold: true }),
        created,
        farFuture,
      ),
    ).toEqual({ eligible: false, reason: "legal_hold" });
  });

  test("automatic purge stays off unless the policy enables it", () => {
    expect(
      purgeDecision(policy({ periodMonths: 6, legalBasisRef: "parecer-2026-01" }), created, farFuture),
    ).toEqual({ eligible: false, reason: "purge_disabled" });
  });

  test("a record younger than the configured period is not eligible", () => {
    const p = policy({ periodMonths: 6, purgeEnabled: true, legalBasisRef: "parecer-2026-01", action: "anonymize" });
    expect(retentionExpiresAt(p, created)?.toISOString()).toBe("2026-07-15T10:00:00.000Z");
    expect(isPastRetention(p, created, new Date("2026-07-15T09:59:59Z"))).toBe(false);
    expect(purgeDecision(p, created, new Date("2026-07-15T09:59:59Z"))).toEqual({
      eligible: false,
      reason: "not_expired",
    });
  });

  test("a complete, enabled, expired policy is eligible with its expiry instant", () => {
    const p = policy({ periodMonths: 6, purgeEnabled: true, legalBasisRef: "parecer-2026-01", action: "anonymize" });
    const decision = purgeDecision(p, created, new Date("2026-07-15T10:00:00Z"));
    expect(decision.eligible).toBe(true);
    expect(decision.reason).toBe("eligible");
  });
});

describe("purge.executed event", () => {
  test("carries category, count and legal basis, and no record content", () => {
    const event = buildPurgeExecutedEvent({
      policy: policy({ periodMonths: 6, purgeEnabled: true, legalBasisRef: "parecer-2026-01", action: "anonymize" }),
      copropertyId: "22222222-2222-4222-8222-222222222222",
      count: 3,
      executedAt: new Date("2026-08-01T00:00:00Z"),
    });
    expect(event).toEqual({
      type: "purge.executed",
      category: "access_auth_log",
      countryCode: "CO",
      copropertyId: "22222222-2222-4222-8222-222222222222",
      action: "anonymize",
      count: 3,
      legalBasisRef: "parecer-2026-01",
      occurredAt: "2026-08-01T00:00:00.000Z",
    });
  });

  test("a negative or fractional count is refused instead of being recorded", () => {
    const base = {
      policy: policy(),
      copropertyId: "22222222-2222-4222-8222-222222222222",
      executedAt: new Date("2026-08-01T00:00:00Z"),
    };
    expect(() => buildPurgeExecutedEvent({ ...base, count: -1 })).toThrow("non-negative integer");
    expect(() => buildPurgeExecutedEvent({ ...base, count: 1.5 })).toThrow("non-negative integer");
  });
});
