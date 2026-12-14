/**
 * Money convention (CEO decision 2026-12-10, docs/product/decisoes.md item 1):
 * every amount is an integer in minor units of an ISO 4217 currency, held as
 * bigint. Never float, never a bare decimal. COP has two minor digits, so
 * 1 peso = 100 minor units and a column named `amount_minor` always stores
 * centavos, whatever the name of the currency.
 *
 * The helper is pure so the same rule runs in the API, the web client and the
 * tests. Jurisdiction data (currency, exponent) is an input, never a constant
 * of this module.
 */

/** Integer amount in minor units of a currency (COP: centavos). */
export type MinorUnits = bigint;

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyError";
  }
}

export interface ParseMinorUnitsOptions {
  /** Field name used in the error message. */
  label?: string;
  /** Accept negative values (reversals, adjustments). Defaults to false. */
  allowNegative?: boolean;
  /** Inclusive maximum, in minor units. */
  max?: bigint;
}

/**
 * Parses a minor-unit amount from a JSON value. Accepts a bigint, a safe
 * integer number or a string of digits (the shape a bigint column takes after
 * JSON). Rejects decimals, NaN, Infinity, scientific notation, empty strings
 * and values above `max`.
 */
export function parseMinorUnits(value: unknown, options: ParseMinorUnitsOptions = {}): MinorUnits {
  const label = options.label ?? "amount";
  let parsed: bigint;
  if (typeof value === "bigint") {
    parsed = value;
  } else if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new MoneyError(`${label} must be a safe integer in minor units`);
    }
    parsed = BigInt(value);
  } else if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    parsed = BigInt(value.trim());
  } else {
    throw new MoneyError(`${label} must be an integer in minor units`);
  }
  if (!options.allowNegative && parsed < 0n) {
    throw new MoneyError(`${label} must be >= 0`);
  }
  if (options.max !== undefined && parsed > options.max) {
    throw new MoneyError(`${label} exceeds the maximum of ${options.max.toString()} minor units`);
  }
  return parsed;
}

/**
 * Decimal string of a minor-unit amount with exactly `exponent` fraction
 * digits (COP: exponent 2). For display only; never parse it back as money.
 */
export function minorUnitsToDecimal(amount: MinorUnits, exponent: number): string {
  if (!Number.isInteger(exponent) || exponent < 0 || exponent > 6) {
    throw new MoneyError("exponent must be an integer between 0 and 6");
  }
  if (exponent === 0) return amount.toString();
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  const scale = 10n ** BigInt(exponent);
  const whole = absolute / scale;
  const fraction = (absolute % scale).toString().padStart(exponent, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${fraction}`;
}

export type Rounding = "floor" | "half_up";

const BPS_DENOMINATOR = 10_000n;

/**
 * Applies a basis-point rate to a minor-unit amount. `half_up` adds half of
 * the denominator before the integer division (taxes); `floor` truncates
 * (commissions). Negative amounts are rounded on the absolute value so the
 * result is symmetric.
 */
export function applyBps(amount: MinorUnits, bps: number | bigint, rounding: Rounding = "floor"): MinorUnits {
  const rate = typeof bps === "bigint" ? bps : BigInt(bps);
  if (rate < 0n) throw new MoneyError("bps must be >= 0");
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  const numerator = absolute * rate + (rounding === "half_up" ? BPS_DENOMINATOR / 2n : 0n);
  const result = numerator / BPS_DENOMINATOR;
  return negative ? -result : result;
}

/** Sums minor-unit amounts, rejecting a mixed-unit list only if a value is not a bigint. */
export function sumMinorUnits(amounts: readonly MinorUnits[]): MinorUnits {
  let total = 0n;
  for (const amount of amounts) {
    if (typeof amount !== "bigint") throw new MoneyError("every amount must be a bigint in minor units");
    total += amount;
  }
  return total;
}
