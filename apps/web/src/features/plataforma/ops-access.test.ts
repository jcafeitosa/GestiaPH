import { describe, expect, test } from "bun:test";
import { opsControls } from "./ops-access.ts";

const none = { canViewHealth: false, canManageIncidents: false, canSetFlag: false, canRetryJob: false };

describe("opsControls matrix (mirrors the server gates in ops.ts)", () => {
  test("platform_operator sees health, manages incidents, sets flags and retries jobs", () => {
    expect(opsControls(["platform_operator"])).toEqual({ canViewHealth: true, canManageIncidents: true, canSetFlag: true, canRetryJob: true });
  });

  test("platform_support sees health and manages incidents but cannot set flags or retry jobs", () => {
    expect(opsControls(["platform_support"])).toEqual({ canViewHealth: true, canManageIncidents: true, canSetFlag: false, canRetryJob: false });
  });

  test("platform_compliance only sees health", () => {
    expect(opsControls(["platform_compliance"])).toEqual({ canViewHealth: true, canManageIncidents: false, canSetFlag: false, canRetryJob: false });
  });

  test("platform_finance and platform_sales have no ops capability", () => {
    expect(opsControls(["platform_finance"])).toEqual(none);
    expect(opsControls(["platform_sales"])).toEqual(none);
  });

  test("no platform role has no ops capability", () => {
    expect(opsControls([])).toEqual(none);
  });

  test("support together with operator keeps the operator-only controls", () => {
    expect(opsControls(["platform_support", "platform_operator"])).toEqual({ canViewHealth: true, canManageIncidents: true, canSetFlag: true, canRetryJob: true });
  });
});
