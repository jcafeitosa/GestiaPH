/**
 * Late interest (mora) of the cartera, parameterized by a jurisdiction rule.
 *
 * Ley 675 de 2001 art. 30 sets the late interest at 1.5 times the certified
 * `interés bancario corriente` and never above the usury cap certified by the
 * Superfinanciera [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. Neither
 * number is a constant of this module: both come from a versioned
 * `jurisdiction_rule` row (`interest.late`) with its `source_ref` and
 * `valid_from`. When the rule has no certified rate yet, parsing fails with a
 * stable code instead of inventing a number.
 *
 * Pure: no I/O, no clock, bigint minor units only.
 */
import { lateInterest, type MinorUnits } from "./cartera.ts";

/** Enough of a jurisdiction_rule row to build the interest rule. */
export interface JurisdictionRuleRow {
  ruleValue: unknown;
  /** Legal or institutional source of the values. Never empty. */
  sourceRef: string;
  /** First day the row is valid, YYYY-MM-DD. */
  validFrom: string;
}

export interface LateInterestRule {
  /** Annual rate used by the simple-interest formula, in basis points. */
  annualRateBps: bigint;
  /** Annual usury cap certified by the Superfinanciera, in basis points. */
  usuryAnnualRateBps: bigint;
  /** Legal source of both values. */
  sourceRef: string;
  validFrom: string;
}

export type LateInterestRuleErrorCode =
  | "invalid_rule"
  | "rate_missing"
  | "usury_missing"
  | "source_missing"
  | "invalid_date";

export class LateInterestRuleError extends Error {
  readonly code: LateInterestRuleErrorCode;

  constructor(code: LateInterestRuleErrorCode, message: string) {
    super(message);
    this.name = "LateInterestRuleError";
    this.code = code;
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function bps(value: unknown, code: LateInterestRuleErrorCode, label: string): bigint {
  if (value === null || value === undefined) {
    throw new LateInterestRuleError(code, `${label} is not certified`);
  }
  if (typeof value === "bigint") {
    if (value < 0n) throw new LateInterestRuleError("invalid_rule", `${label} must be >= 0`);
    return value;
  }
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return BigInt(value.trim());
  throw new LateInterestRuleError("invalid_rule", `${label} must be a non-negative integer in basis points`);
}

/**
 * Builds the rule from a `jurisdiction_rule` row. The JSON value carries
 * `annualRateBps` and `usuryAnnualRateBps`; the row carries the source and the
 * validity date. A missing rate is an explicit error, never a default.
 */
export function lateInterestRuleFromJurisdiction(row: JurisdictionRuleRow): LateInterestRule {
  if (!ISO_DATE.test(row.validFrom)) {
    throw new LateInterestRuleError("invalid_date", "validFrom must be YYYY-MM-DD");
  }
  const sourceRef = row.sourceRef.trim();
  if (sourceRef.length === 0) {
    throw new LateInterestRuleError("source_missing", "the jurisdiction rule needs a source");
  }
  if (typeof row.ruleValue !== "object" || row.ruleValue === null || Array.isArray(row.ruleValue)) {
    throw new LateInterestRuleError("invalid_rule", "rule_value must be a JSON object");
  }
  const value = row.ruleValue as Record<string, unknown>;
  return {
    annualRateBps: bps(value.annualRateBps, "rate_missing", "annualRateBps"),
    usuryAnnualRateBps: bps(value.usuryAnnualRateBps, "usury_missing", "usuryAnnualRateBps"),
    sourceRef,
    validFrom: row.validFrom,
  };
}

export interface CappedLateInterestInput {
  capitalOutstanding: MinorUnits;
  daysLate: number;
  rule: LateInterestRule;
}

export interface CappedLateInterestResult {
  interest: MinorUnits;
  /** Rate actually applied: the rule rate, or the usury cap when it was exceeded. */
  appliedAnnualRateBps: bigint;
  capped: boolean;
}

/**
 * Simple late interest on the outstanding capital, capped by usury. The cap is
 * applied after the rule rate: even a rule configured above the cap can never
 * charge more than usury (defense in depth, not a replacement for the rule
 * check). Both legs use the same day count and rounding.
 */
export function cappedLateInterest(input: CappedLateInterestInput): CappedLateInterestResult {
  const { capitalOutstanding, daysLate, rule } = input;
  if (rule.annualRateBps < 0n || rule.usuryAnnualRateBps < 0n) {
    throw new LateInterestRuleError("invalid_rule", "rates must be >= 0");
  }
  const atRule = lateInterest({
    capitalOutstanding,
    daysLate,
    annualRateBps: rule.annualRateBps,
  });
  const atUsury = lateInterest({
    capitalOutstanding,
    daysLate,
    annualRateBps: rule.usuryAnnualRateBps,
  });
  if (atRule > atUsury) {
    return { interest: atUsury, appliedAnnualRateBps: rule.usuryAnnualRateBps, capped: true };
  }
  return { interest: atRule, appliedAnnualRateBps: rule.annualRateBps, capped: false };
}
