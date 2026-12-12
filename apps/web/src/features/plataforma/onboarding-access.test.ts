import { describe, expect, test } from "bun:test";
import { onboardingControls } from "./onboarding-access.ts";

describe("onboardingControls matrix (mirrors the server gates in onboarding.ts)", () => {
  test("platform_operator reads and operates", () => {
    expect(onboardingControls(["platform_operator"])).toEqual({ canRead: true, canOperate: true });
  });

  test("platform_support reads but cannot start, retry, tick or mark ready", () => {
    expect(onboardingControls(["platform_support"])).toEqual({ canRead: true, canOperate: false });
  });

  test("platform_finance, platform_sales and platform_compliance have no onboarding capability", () => {
    for (const role of ["platform_finance", "platform_sales", "platform_compliance"]) {
      expect(onboardingControls([role])).toEqual({ canRead: false, canOperate: false });
    }
  });

  test("no platform role has no onboarding capability", () => {
    expect(onboardingControls([])).toEqual({ canRead: false, canOperate: false });
  });

  test("support together with operator keeps operate", () => {
    expect(onboardingControls(["platform_support", "platform_operator"])).toEqual({ canRead: true, canOperate: true });
  });
});
