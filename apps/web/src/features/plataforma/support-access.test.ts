import { describe, expect, test } from "bun:test";
import {
  isValidSupportReason,
  supportControls,
  supportSessionMinutesLeft,
  complianceSupportSessionsPath,
} from "./support-access.ts";

const none = { canStartSession: false, canReadActiveSessions: false, canReadAuditLog: false };
const session = { canStartSession: true, canReadActiveSessions: true, canReadAuditLog: false };

describe("supportControls matrix (T-PARTE, mirrors handlers.ts and compliance.ts)", () => {
  test("platform_operator and platform_support start sessions and read their active ones", () => {
    expect(supportControls(["platform_operator"])).toEqual(session);
    expect(supportControls(["platform_support"])).toEqual(session);
  });

  test("segregation: operator/support never read the audit log; compliance never opens a session", () => {
    expect(supportControls(["platform_operator"]).canReadAuditLog).toBe(false);
    expect(supportControls(["platform_support"]).canReadAuditLog).toBe(false);
    expect(supportControls(["platform_compliance"])).toEqual({
      canStartSession: false,
      canReadActiveSessions: false,
      canReadAuditLog: true,
    });
  });

  test("platform_finance and platform_sales have no support capability", () => {
    expect(supportControls(["platform_finance"])).toEqual(none);
    expect(supportControls(["platform_sales"])).toEqual(none);
  });

  test("tenant roles and no role have no support capability", () => {
    expect(supportControls(["admin_ph"])).toEqual(none);
    expect(supportControls(["residente"])).toEqual(none);
    expect(supportControls([])).toEqual(none);
  });

  test("support together with compliance keeps both sides (grants are additive)", () => {
    expect(supportControls(["platform_support", "platform_compliance"])).toEqual({
      canStartSession: true,
      canReadActiveSessions: true,
      canReadAuditLog: true,
    });
  });
});

describe("isValidSupportReason (handler and DB CHECK rule)", () => {
  test("accepts 10 to 500 trimmed characters", () => {
    expect(isValidSupportReason("a".repeat(10))).toBe(true);
    expect(isValidSupportReason("a".repeat(500))).toBe(true);
    expect(isValidSupportReason(`  ${"a".repeat(10)}  `)).toBe(true);
  });

  test("rejects shorter, longer and blank reasons", () => {
    expect(isValidSupportReason("a".repeat(9))).toBe(false);
    expect(isValidSupportReason("a".repeat(501))).toBe(false);
    expect(isValidSupportReason("          ")).toBe(false);
    expect(isValidSupportReason("")).toBe(false);
  });
});

describe("supportSessionMinutesLeft", () => {
  const now = new Date("2026-12-12T17:00:00Z");
  test("counts whole minutes left, rounding up", () => {
    expect(supportSessionMinutesLeft("2026-12-12T21:00:00Z", now)).toBe(240);
    expect(supportSessionMinutesLeft("2026-12-12T17:00:30Z", now)).toBe(1);
  });
  test("is 0 at and after expiry", () => {
    expect(supportSessionMinutesLeft("2026-12-12T17:00:00Z", now)).toBe(0);
    expect(supportSessionMinutesLeft("2026-12-12T16:00:00Z", now)).toBe(0);
  });
});

describe("complianceSupportSessionsPath (B1.2 Cumplimiento)", () => {
  test("defaults to limit 50 and carries an explicit limit", () => {
    expect(complianceSupportSessionsPath()).toBe("/v1/platform/compliance/support-sessions?limit=50");
    expect(complianceSupportSessionsPath(100)).toBe("/v1/platform/compliance/support-sessions?limit=100");
  });
});
