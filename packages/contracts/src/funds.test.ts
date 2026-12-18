import { describe, expect, test } from "bun:test";
import { FUND_KIND, FUND_KINDS, FundKindError, isFundKind, normalizeFundKind } from "./funds.ts";

describe("fund kind vocabulary", () => {
  test("the canonical list has one entry per kind and no duplicates", () => {
    expect(new Set(FUND_KINDS).size).toBe(FUND_KINDS.length);
    expect(FUND_KINDS).toContain(FUND_KIND.OPERATING);
    expect(FUND_KINDS).toContain(FUND_KIND.CONTINGENCY);
    expect(FUND_KINDS).toContain(FUND_KIND.EXTRAORDINARY);
    expect(FUND_KINDS).toContain(FUND_KIND.INVESTMENT);
  });

  test("normalizes aliases and trims case", () => {
    expect(normalizeFundKind("ordinario")).toBe(FUND_KIND.OPERATING);
    expect(normalizeFundKind(" Ordinario ")).toBe(FUND_KIND.OPERATING);
    expect(normalizeFundKind("stabilization")).toBe(FUND_KIND.STABILIZATION);
    expect(normalizeFundKind("imprevistos")).toBe(FUND_KIND.CONTINGENCY);
  });

  test("rejects an unknown kind", () => {
    expect(() => normalizeFundKind("fondo-azul")).toThrow(FundKindError);
    expect(isFundKind("fondo-azul")).toBe(false);
    expect(isFundKind("inversion")).toBe(true);
  });
});
