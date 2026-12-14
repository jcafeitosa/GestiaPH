import { describe, expect, test } from "bun:test";
import {
  applyBps,
  minorUnitsToDecimal,
  MoneyError,
  parseMinorUnits,
  sumMinorUnits,
} from "./money.ts";

describe("parseMinorUnits", () => {
  test("accepts bigint, safe integer number and digit string", () => {
    expect(parseMinorUnits(4_490_000n)).toBe(4_490_000n);
    expect(parseMinorUnits(4_490_000)).toBe(4_490_000n);
    expect(parseMinorUnits("4490000")).toBe(4_490_000n);
  });

  test("rejects floats, unsafe numbers, NaN, empty and non-numeric strings", () => {
    for (const bad of [1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN, Infinity, "", "1.5", "1e6", "abc", null, undefined]) {
      expect(() => parseMinorUnits(bad)).toThrow(MoneyError);
    }
  });

  test("rejects negatives by default and accepts them when asked", () => {
    expect(() => parseMinorUnits(-1n)).toThrow(MoneyError);
    expect(parseMinorUnits(-1n, { allowNegative: true })).toBe(-1n);
  });

  test("enforces the inclusive maximum", () => {
    expect(parseMinorUnits(10n, { max: 10n })).toBe(10n);
    expect(() => parseMinorUnits(11n, { max: 10n })).toThrow(MoneyError);
  });
});

describe("minorUnitsToDecimal", () => {
  test("renders COP centavos with two digits", () => {
    expect(minorUnitsToDecimal(449_000_000n, 2)).toBe("4490000.00");
    expect(minorUnitsToDecimal(1n, 2)).toBe("0.01");
    expect(minorUnitsToDecimal(-150n, 2)).toBe("-1.50");
  });

  test("exponent zero keeps the integer and rejects an invalid exponent", () => {
    expect(minorUnitsToDecimal(42n, 0)).toBe("42");
    expect(() => minorUnitsToDecimal(42n, -1)).toThrow(MoneyError);
    expect(() => minorUnitsToDecimal(42n, 1.5)).toThrow(MoneyError);
  });
});

describe("applyBps", () => {
  test("floor truncates and half_up rounds a half up", () => {
    expect(applyBps(14_500_000n, 1900)).toBe(2_755_000n);
    expect(applyBps(1n, 5000)).toBe(0n);
    expect(applyBps(1n, 5000, "half_up")).toBe(1n);
  });

  test("is symmetric for negative amounts and rejects a negative rate", () => {
    expect(applyBps(-1n, 5000, "half_up")).toBe(-1n);
    expect(() => applyBps(1n, -1)).toThrow(MoneyError);
  });
});

describe("sumMinorUnits", () => {
  test("sums bigints and rejects a non-bigint", () => {
    expect(sumMinorUnits([1n, 2n, 3n])).toBe(6n);
    expect(() => sumMinorUnits([1n, 2 as unknown as bigint])).toThrow(MoneyError);
  });
});
