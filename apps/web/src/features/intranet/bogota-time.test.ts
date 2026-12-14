import { describe, expect, test } from "bun:test";
import { bogotaLocalToMs } from "./bogota-time.ts";

describe("bogotaLocalToMs (Bogota wall time for the agenda form)", () => {
  test("converts a Bogota wall time to the UTC instant (fixed UTC-05:00)", () => {
    expect(bogotaLocalToMs("2027-01-15T08:30")).toBe(Date.parse("2027-01-15T08:30:00-05:00"));
  });

  test("accepts seconds when the input provides them", () => {
    expect(bogotaLocalToMs("2027-01-15T08:30:45")).toBe(Date.parse("2027-01-15T08:30:45-05:00"));
  });

  test("accepts Feb 29 in a leap year", () => {
    expect(bogotaLocalToMs("2028-02-29T10:00")).toBe(Date.parse("2028-02-29T10:00:00-05:00"));
  });

  test("accepts 23:59:59 as the last valid wall second", () => {
    expect(bogotaLocalToMs("2027-01-15T23:59:59")).toBe(Date.parse("2027-01-15T23:59:59-05:00"));
  });

  test("rejects Feb 31 instead of rolling it into March", () => {
    expect(Number.isNaN(bogotaLocalToMs("2027-02-31T10:00"))).toBe(true);
  });

  test("rejects Feb 29 in a non-leap year", () => {
    expect(Number.isNaN(bogotaLocalToMs("2027-02-29T10:00"))).toBe(true);
  });

  test("rejects 24:00 instead of rolling it into the next day", () => {
    expect(Number.isNaN(bogotaLocalToMs("2027-01-15T24:00"))).toBe(true);
  });

  test("rejects out-of-range components and malformed values", () => {
    for (const value of [
      "2027-13-15T08:30",
      "2027-00-15T08:30",
      "2027-01-00T08:30",
      "2027-04-31T08:30",
      "2027-01-15T08:60",
      "2027-01-15T08:30:60",
      "2027-01-15",
      "2027/01/15T08:30",
      "",
    ]) {
      expect(Number.isNaN(bogotaLocalToMs(value))).toBe(true);
    }
  });
});
