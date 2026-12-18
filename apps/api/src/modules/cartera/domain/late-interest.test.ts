import { describe, expect, test } from "bun:test";
import {
  cappedLateInterest,
  LateInterestRuleError,
  lateInterestRuleFromJurisdiction,
  type LateInterestRule,
} from "./late-interest.ts";

const rule: LateInterestRule = {
  annualRateBps: 2_400n, // 24% annual, below the cap
  usuryAnnualRateBps: 3_000n, // 30% annual cap
  sourceRef: "Superfinanciera, interés bancario corriente certificado",
  validFrom: "2026-12-01",
};

describe("lateInterestRuleFromJurisdiction", () => {
  test("reads the rates from rule_value and the source from the row", () => {
    const parsed = lateInterestRuleFromJurisdiction({
      ruleValue: { annualRateBps: "2400", usuryAnnualRateBps: 3000 },
      sourceRef: "Superfinanciera",
      validFrom: "2026-12-01",
    });
    expect(parsed).toEqual({
      annualRateBps: 2_400n,
      usuryAnnualRateBps: 3_000n,
      sourceRef: "Superfinanciera",
      validFrom: "2026-12-01",
    });
  });

  test("a missing certified rate is a stable error, never a default", () => {
    expect(() =>
      lateInterestRuleFromJurisdiction({
        ruleValue: { annualRateBps: null, usuryAnnualRateBps: 3000 },
        sourceRef: "Superfinanciera",
        validFrom: "2026-12-01",
      }),
    ).toThrow(LateInterestRuleError);
    try {
      lateInterestRuleFromJurisdiction({
        ruleValue: { usuryAnnualRateBps: 3000 },
        sourceRef: "Superfinanciera",
        validFrom: "2026-12-01",
      });
    } catch (error) {
      expect((error as LateInterestRuleError).code).toBe("rate_missing");
    }
  });

  test("rejects an empty source, a bad date, a negative rate and a non-object value", () => {
    const cases: unknown[] = [
      { ruleValue: { annualRateBps: 1, usuryAnnualRateBps: 2 }, sourceRef: " ", validFrom: "2026-12-01" },
      { ruleValue: { annualRateBps: 1, usuryAnnualRateBps: 2 }, sourceRef: "s", validFrom: "12-2026" },
      { ruleValue: { annualRateBps: -1, usuryAnnualRateBps: 2 }, sourceRef: "s", validFrom: "2026-12-01" },
      { ruleValue: [], sourceRef: "s", validFrom: "2026-12-01" },
    ];
    for (const input of cases) {
      expect(() => lateInterestRuleFromJurisdiction(input as never)).toThrow(LateInterestRuleError);
    }
  });
});

describe("cappedLateInterest", () => {
  test("uses the rule rate when it is below usury", () => {
    const result = cappedLateInterest({ capitalOutstanding: 10_000_000n, daysLate: 30, rule });
    // 10,000,000 * 2400 * 30 / (10000 * 365) = 197,260 minor units (floored)
    expect(result.interest).toBe(197_260n);
    expect(result.capped).toBe(false);
    expect(result.appliedAnnualRateBps).toBe(2_400n);
  });

  test("never exceeds usury, even with a rule above the cap", () => {
    const abusive: LateInterestRule = { ...rule, annualRateBps: 9_000n };
    const result = cappedLateInterest({ capitalOutstanding: 10_000_000n, daysLate: 30, rule: abusive });
    const ceiling = cappedLateInterest({
      capitalOutstanding: 10_000_000n,
      daysLate: 30,
      rule: { ...rule, annualRateBps: rule.usuryAnnualRateBps },
    });
    expect(result.capped).toBe(true);
    expect(result.interest).toBe(ceiling.interest);
    expect(result.interest).toBeLessThanOrEqual(ceiling.interest);
    expect(result.appliedAnnualRateBps).toBe(3_000n);
  });

  test("zero days or zero capital accrues nothing", () => {
    expect(cappedLateInterest({ capitalOutstanding: 10_000_000n, daysLate: 0, rule }).interest).toBe(0n);
    expect(cappedLateInterest({ capitalOutstanding: 0n, daysLate: 30, rule }).interest).toBe(0n);
  });
});
