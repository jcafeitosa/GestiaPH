// M43 opening gate: the daily integrity job is a gate for real bid opening in production (#556).
import { describe, expect, test } from "bun:test";
import { VENDOR_BID_INTEGRITY_JOB_ENABLED, bidOpeningGate } from "./vendor-bid-opening-gate.ts";

describe("vendor-bid opening gate", () => {
  test("production is closed by default: the integrity job flag is required", () => {
    expect(bidOpeningGate({ NODE_ENV: "production" })).toEqual({
      enabled: false,
      reason: "integrity_job_not_enabled",
    });
  });

  test("production opens only with the explicit flag", () => {
    for (const value of ["true", "TRUE", "1", " true "]) {
      expect(bidOpeningGate({ NODE_ENV: "production", VENDOR_BID_INTEGRITY_JOB_ENABLED: value })).toEqual({
        enabled: true,
        reason: "integrity_job_enabled",
      });
    }
  });

  test("an unset NODE_ENV is treated as production (fail closed)", () => {
    expect(bidOpeningGate({})).toEqual({ enabled: false, reason: "integrity_job_not_enabled" });
  });

  test("development and test are open without the flag", () => {
    for (const nodeEnv of ["development", "test"]) {
      expect(bidOpeningGate({ NODE_ENV: nodeEnv })).toEqual({ enabled: true, reason: "non_production" });
    }
  });

  test("an explicit false closes it anywhere", () => {
    for (const value of ["false", "0", "FALSE"]) {
      expect(bidOpeningGate({ NODE_ENV: "test", VENDOR_BID_INTEGRITY_JOB_ENABLED: value })).toEqual({
        enabled: false,
        reason: "disabled_by_flag",
      });
    }
  });

  test("the env var name is the documented one", () => {
    expect(VENDOR_BID_INTEGRITY_JOB_ENABLED).toBe("VENDOR_BID_INTEGRITY_JOB_ENABLED");
  });
});
