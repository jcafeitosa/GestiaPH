/**
 * Fiscal retention engine (M13, RF-126 / issue #398): applicable retention
 * types, calculation over a base and the audit trail of every withholding.
 *
 * Pure functions, no I/O. No tariff and no legal base is hard-coded here:
 * every rule carries a `type` (the applicable retention kind) and a
 * non-empty `sourceRef` (jurisdiction_rule / configuration source), so a
 * pending fiscal decision (tariff/base legal) stays parametrized and
 * declared, never invented as law (M13 RN-16, C-1).
 *
 * Money is integer minor units as bigint; the rate is basis points
 * (1 bp = 0.01%) and the withholding is rounded down to the minor unit.
 */

export class RetentionRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RetentionRuleError";
  }
}

/** One applicable retention type (e.g. "rete_ica", "rete_fuente"). Declared, never a legal rate. */
export interface RetentionRule {
  /** Applicable retention type. Non-empty, trimmed. */
  type: string;
  /** Rate in basis points (0..10000), injected from jurisdiction_rule/configuration. */
  rateBps: bigint;
  /** Legal or configuration source that justifies the rule. Non-empty. */
  sourceRef: string;
}

/** Result of applying one retention rule to a base. */
export interface RetentionResult {
  /** Applicable retention type that was applied. */
  type: string;
  /** Base the rate was applied to, in minor units. */
  base: bigint;
  /** Rate in basis points that was applied. */
  rateBps: bigint;
  /** Withheld amount, rounded down to the minor unit (base * rateBps / 10000). */
  withheldMinor: bigint;
  /** Remainder after applying the rate to the base. */
  remainderMinor: bigint;
}

const BASIS_POINTS_DENOMINATOR = 10_000n;

function assertNonEmpty(value: string, label: string): string {
  if (typeof value !== "string") throw new RetentionRuleError(`${label} is required`);
  const trimmed = value.trim();
  if (trimmed.length === 0) throw new RetentionRuleError(`${label} is required`);
  return trimmed;
}

function assertMinor(value: unknown, label: string): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new RetentionRuleError(`${label} must be a bigint of minor units`);
  }
  if (value < 0n) throw new RetentionRuleError(`${label} must not be negative`);
}

/** Validates and normalizes a retention rule. No default rate: an invalid rule is refused. */
export function normalizeRetentionRule(rule: unknown): RetentionRule {
  if (typeof rule !== "object" || rule === null) {
    throw new RetentionRuleError("retention rule is required");
  }
  const r = rule as Record<string, unknown>;
  const type = assertNonEmpty(String(r.type ?? ""), "retention type");
  const sourceRef = assertNonEmpty(String(r.sourceRef ?? ""), "retention sourceRef");
  const rateBps = r.rateBps;
  if (typeof rateBps !== "bigint" || rateBps < 0n || rateBps > BASIS_POINTS_DENOMINATOR) {
    throw new RetentionRuleError("retention rate must be a bigint in basis points, 0..10000");
  }
  return { type, rateBps, sourceRef };
}

/**
 * Applies one retention rule to a base. Rounded down to the minor unit (bigint
 * division truncates toward zero; the base is non-negative). A rule without a
 * non-empty sourceRef is refused: every withholding traces to its source.
 */
export function applyRetention(base: bigint, rule: RetentionRule): RetentionResult {
  assertMinor(base, "retention base");
  const normalized = normalizeRetentionRule(rule);
  const withheldMinor = (base * normalized.rateBps) / BASIS_POINTS_DENOMINATOR;
  const remainderMinor = base - withheldMinor;
  return {
    type: normalized.type,
    base,
    rateBps: normalized.rateBps,
    withheldMinor,
    remainderMinor,
  };
}
