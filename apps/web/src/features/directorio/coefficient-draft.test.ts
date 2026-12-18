import { describe, expect, test } from "bun:test";
import { coefficientDraftBlocker, coefficientSubmit, formatMicro, parseMicro } from "./coefficient-draft.ts";

describe("coefficientDraftBlocker (RN-2, D-M1-1, D-M1-2)", () => {
  test("a draft whose filled values sum to exactly 100 can be sent", () => {
    expect(coefficientDraftBlocker(["60", "40"])).toBeNull();
    expect(coefficientDraftBlocker(["33.333333", "33.333333", "33.333334"])).toBeNull();
  });

  test("blank cells are not sent, so they do not count", () => {
    expect(coefficientDraftBlocker(["60", "", "  ", "40"])).toBeNull();
  });

  test("a sum below 100 blocks the send (T-11 web half)", () => {
    expect(coefficientDraftBlocker(["60", "39.999999"])).toBe("sum_not_100");
  });

  test("a sum above 100 blocks the send", () => {
    expect(coefficientDraftBlocker(["60", "40.000001"])).toBe("sum_not_100");
  });

  test("a zero coefficient blocks the send even when the sum is 100 (T-10 web half)", () => {
    expect(coefficientDraftBlocker(["0", "100"])).toBe("zero_value");
    expect(coefficientDraftBlocker(["0.000000", "60", "40"])).toBe("zero_value");
  });

  test("a negative or malformed value blocks the send before any sum", () => {
    expect(coefficientDraftBlocker(["-1", "101"])).toBe("invalid_value");
    expect(coefficientDraftBlocker(["100.5", "-1.5"])).toBe("invalid_value");
    expect(coefficientDraftBlocker(["39.9999999", "60"])).toBe("invalid_value");
  });

  test("an empty draft has nothing to send", () => {
    expect(coefficientDraftBlocker([])).toBe("no_values");
    expect(coefficientDraftBlocker(["", " "])).toBe("no_values");
  });
});

describe("coefficient micro-unit helpers", () => {
  test("parseMicro is exact and rejects signs and more than 6 decimals", () => {
    expect(parseMicro("12.345678")).toBe(BigInt(12_345_678));
    expect(parseMicro("-1")).toBeNull();
    expect(parseMicro("1.1234567")).toBeNull();
  });

  test("formatMicro drops trailing zeros", () => {
    expect(formatMicro(BigInt(100_000_000))).toBe("100");
    expect(formatMicro(BigInt(99_999_999))).toBe("99.999999");
  });
});

// The page's send gate (CoeficientesPage handleSubmit). Same cases the page can reach: sum, zero, negative, invalid,
// empty, and a missing valid_from. No DOM test: the gate is a pure function and the page only calls it.
describe("coefficientSubmit (the page's send gate)", () => {
  const rows = (...values: string[]) => values.map((value, index) => ({ unitId: `unit-${index + 1}`, value }));

  test("a sum other than 100 is not sent", () => {
    expect(coefficientSubmit("2099-01-01", rows("60", "39.999999"))).toEqual({ ok: false, blocker: "sum_not_100" });
    expect(coefficientSubmit("2099-01-01", rows("60", "40.000001"))).toEqual({ ok: false, blocker: "sum_not_100" });
  });

  test("a zero coefficient is not sent, even when the sum is 100", () => {
    expect(coefficientSubmit("2099-01-01", rows("0", "100"))).toEqual({ ok: false, blocker: "zero_value" });
  });

  test("a negative value is not sent, with or without a leading space", () => {
    expect(coefficientSubmit("2099-01-01", rows("-1", "101"))).toEqual({ ok: false, blocker: "invalid_value" });
    expect(coefficientSubmit("2099-01-01", rows(" -1", "101"))).toEqual({ ok: false, blocker: "invalid_value" });
    expect(coefficientSubmit("2099-01-01", rows("100.5", "-1.5"))).toEqual({ ok: false, blocker: "invalid_value" });
  });

  test("a malformed value is not sent", () => {
    expect(coefficientSubmit("2099-01-01", rows("abc", "100"))).toEqual({ ok: false, blocker: "invalid_value" });
    expect(coefficientSubmit("2099-01-01", rows("39.9999999", "60"))).toEqual({ ok: false, blocker: "invalid_value" });
  });

  test("an empty draft is not sent", () => {
    expect(coefficientSubmit("2099-01-01", rows("", " "))).toEqual({ ok: false, blocker: "no_values" });
    expect(coefficientSubmit("2099-01-01", [])).toEqual({ ok: false, blocker: "no_values" });
  });

  test("a draft without valid_from is not sent, even when the values are good", () => {
    expect(coefficientSubmit("", rows("60", "40"))).toEqual({ ok: false, blocker: "no_valid_from" });
  });

  test("a good draft sends the trimmed filled values only, and the exact sum", () => {
    const result = coefficientSubmit("2099-01-01", [
      { unitId: "unit-a", value: " 60 " },
      { unitId: "unit-b", value: "" },
      { unitId: "unit-c", value: "40.000000" },
    ]);
    expect(result).toEqual({
      ok: true,
      input: {
        valid_from: "2099-01-01",
        values: [
          { unit_id: "unit-a", value: "60" },
          { unit_id: "unit-c", value: "40.000000" },
        ],
      },
      sumMicro: BigInt(100_000_000),
    });
  });
});
