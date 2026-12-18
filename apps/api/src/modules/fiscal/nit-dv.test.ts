import { describe, expect, test } from "bun:test";
import { dianCheckDigit } from "./nit-dv.ts";

// Values below were computed by hand from the DIAN weights (3, 7, 13, ... applied right to left, mod 11).
describe("dianCheckDigit (DIAN mod 11)", () => {
	test("demo NIT 900123456 has check digit 8 (sum 586, remainder 3, 11 - 3)", () => {
		expect(dianCheckDigit("900123456")).toBe(8);
	});

	test("remainder 0 gives 0", () => {
		expect(dianCheckDigit("0")).toBe(0);
	});

	test("remainder 1 gives 1 (4 * 3 = 12, remainder 1)", () => {
		expect(dianCheckDigit("4")).toBe(1);
	});

	test("remainder above 1 gives 11 - remainder (5 * 3 = 15, remainder 4, DV 7)", () => {
		expect(dianCheckDigit("5")).toBe(7);
	});

	test("two digits use weights 3 and 7 from the right (1*7 + 0*3 = 7, remainder 7, DV 4)", () => {
		expect(dianCheckDigit("10")).toBe(4);
	});

	test("rejects the legacy key with the check digit, a dash or any non-digit", () => {
		expect(() => dianCheckDigit("900123456-7")).toThrow(RangeError);
		expect(() => dianCheckDigit("12a")).toThrow(RangeError);
		expect(() => dianCheckDigit("")).toThrow(RangeError);
	});

	test("rejects more than 9 digits, where the weights beyond 41 are not confirmed", () => {
		expect(() => dianCheckDigit("1234567890")).toThrow(RangeError);
	});
});
