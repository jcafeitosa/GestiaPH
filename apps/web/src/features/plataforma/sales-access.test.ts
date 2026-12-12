import { describe, expect, test } from "bun:test";
import { salesControls } from "./sales-access.ts";

const none = { canViewPipeline: false, canCreateLead: false, canMoveStage: false, canWinLead: false };

describe("salesControls matrix (mirrors the server gates in sales.ts)", () => {
  test("platform_sales sees the pipeline and every control", () => {
    expect(salesControls(["platform_sales"])).toEqual({ canViewPipeline: true, canCreateLead: true, canMoveStage: true, canWinLead: true });
  });

  test("platform_operator sees the pipeline and creates leads but cannot move stages or win", () => {
    expect(salesControls(["platform_operator"])).toEqual({ canViewPipeline: true, canCreateLead: true, canMoveStage: false, canWinLead: false });
  });

  test("platform_finance only reads the pipeline", () => {
    expect(salesControls(["platform_finance"])).toEqual({ canViewPipeline: true, canCreateLead: false, canMoveStage: false, canWinLead: false });
  });

  test("platform_compliance has no sales capability", () => {
    expect(salesControls(["platform_compliance"])).toEqual(none);
  });

  test("platform_support has no sales capability", () => {
    expect(salesControls(["platform_support"])).toEqual(none);
  });

  test("no platform role has no sales capability", () => {
    expect(salesControls([])).toEqual(none);
  });

  test("operator together with sales keeps the sales-only controls", () => {
    expect(salesControls(["platform_operator", "platform_sales"])).toEqual({ canViewPipeline: true, canCreateLead: true, canMoveStage: true, canWinLead: true });
  });
});
