// Coefficients have at most 6 decimals. Sums run in integer micro-units so that 100 % is exact (D-M1-1: no tolerance).
export const MICRO = BigInt(1_000_000);
export const TARGET = BigInt(100) * MICRO;
const ZERO = BigInt(0);
const VALUE_PATTERN = /^\d{1,4}(\.\d{1,6})?$/;

/** Unsigned decimal to micro-units, or null when the text is not a valid coefficient. */
export function parseMicro(raw: string): bigint | null {
  if (!VALUE_PATTERN.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  return BigInt(whole) * MICRO + BigInt(fraction.padEnd(6, "0"));
}

export function formatMicro(micro: bigint): string {
  const whole = micro / MICRO;
  const fraction = (micro % MICRO).toString().padStart(6, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

/** Why the draft cannot be sent (RN-2, D-M1-2). Mirrors the API checks, which stay the authority. */
export type CoefficientDraftBlocker = "invalid_value" | "no_values" | "zero_value" | "sum_not_100";

/**
 * Blank cells are units without a value and are not sent. Returns the first blocker, or null when the draft can go:
 * every filled value is a valid, non-zero coefficient and the filled values sum to exactly 100 %.
 */
export function coefficientDraftBlocker(rawValues: readonly string[]): CoefficientDraftBlocker | null {
  const filled = rawValues.map((raw) => raw.trim()).filter((raw) => raw !== "");
  const micros: bigint[] = [];
  for (const raw of filled) {
    const micro = parseMicro(raw);
    if (micro === null) return "invalid_value";
    micros.push(micro);
  }
  if (micros.length === 0) return "no_values";
  if (micros.some((micro) => micro === ZERO)) return "zero_value";
  const total = micros.reduce((sum, micro) => sum + micro, ZERO);
  return total === TARGET ? null : "sum_not_100";
}
