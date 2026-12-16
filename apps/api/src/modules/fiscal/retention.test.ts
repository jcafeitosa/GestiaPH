import { describe, expect, test } from "bun:test";
import {
  applyRetention,
  normalizeRetentionRule,
  RetentionRuleError,
  type RetentionRule,
} from "./retention.ts";

const rule: RetentionRule = { type: "rete_ica", rateBps: 350n, sourceRef: "cfg:rete-ica-1.5pct" };

describe("normalizeRetentionRule (rule is declared, never a hard-coded rate)", () => {
  test("accepts a complete rule and trims type and sourceRef", () => {
    const n = normalizeRetentionRule({ type: "  rete_fuente  ", rateBps: 1_000n, sourceRef: " cfg:x " });
    expect(n).toEqual({ type: "rete_fuente", rateBps: 1_000n, sourceRef: "cfg:x" });
  });

  test("refuses a rule without a non-empty sourceRef", () => {
    expect(() => normalizeRetentionRule({ type: "rete_ica", rateBps: 350n } as unknown as RetentionRule)).toThrow(
      RetentionRuleError,
    );
    expect(() => normalizeRetentionRule({ ...rule, sourceRef: "" })).toThrow(RetentionRuleError);
    expect(() => normalizeRetentionRule({ ...rule, sourceRef: "   " })).toThrow(RetentionRuleError);
    expect(() => normalizeRetentionRule(null as unknown as RetentionRule)).toThrow(RetentionRuleError);
  });

  test("refuses a rate outside 0..10000 basis points or a non-bigint rate", () => {
    expect(() => normalizeRetentionRule({ ...rule, rateBps: 10_001n })).toThrow(/basis points/);
    expect(() => normalizeRetentionRule({ ...rule, rateBps: -1n })).toThrow(/basis points/);
    expect(() => normalizeRetentionRule({ ...rule, rateBps: 350 as unknown as bigint })).toThrow(/basis points/);
  });

  test("refuses a blank type", () => {
    expect(() => normalizeRetentionRule({ ...rule, type: "" })).toThrow(RetentionRuleError);
    expect(() => normalizeRetentionRule({ ...rule, type: "   " })).toThrow(RetentionRuleError);
  });
});

describe("applyRetention (calculo sobre base, rounded down to minor unit)", () => {
  test("applies the injected rate and rounds down", () => {
    // 333 * 3.5% = 11.655 -> 11, remainder 322
    expect(applyRetention(333n, rule)).toEqual({
      type: "rete_ica",
      base: 333n,
      rateBps: 350n,
      withheldMinor: 11n,
      remainderMinor: 322n,
    });
    // 9999 * 2.5% = 249.975 -> 249
    expect(applyRetention(9_999n, { type: "x", rateBps: 250n, sourceRef: "cfg:x" }).withheldMinor).toBe(249n);
    // exact division is unchanged
    expect(applyRetention(10_000n, { type: "x", rateBps: 250n, sourceRef: "cfg:x" }).withheldMinor).toBe(250n);
  });

  test("a different injected rule gives a different result (no hard-coded rate)", () => {
    expect(applyRetention(10_000n, rule).withheldMinor).toBe(350n);
    expect(applyRetention(10_000n, { type: "y", rateBps: 1_100n, sourceRef: "cfg:y" }).withheldMinor).toBe(1_100n);
  });

  test("a zero base or zero rate withholds nothing", () => {
    expect(applyRetention(0n, rule).withheldMinor).toBe(0n);
    expect(applyRetention(0n, rule).remainderMinor).toBe(0n);
    expect(applyRetention(10_000n, { type: "x", rateBps: 0n, sourceRef: "cfg:x" }).withheldMinor).toBe(0n);
  });

  test("the result always reconciles: withheld + remainder == base", () => {
    for (const base of [1n, 7n, 1_234_567n, 9_007_199_254_740_993n]) {
      const r = applyRetention(base, rule);
      expect(r.withheldMinor + r.remainderMinor).toBe(base);
    }
  });

  test("refuses a negative or non-bigint base", () => {
    expect(() => applyRetention(-1n, rule)).toThrow(/must not be negative/);
    expect(() => applyRetention(333 as unknown as bigint, rule)).toThrow(/bigint/);
  });
});
