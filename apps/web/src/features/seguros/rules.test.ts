import { describe, expect, test } from "bun:test";
import {
  canChangePayee,
  canReadClaims,
  canReadPolicies,
  canReadRiskMatrix,
  canRecordPayment,
  canWriteInsurance,
  isCalendarDate,
  manualClaimTargets,
  minorToPesosInput,
  parsePesosToMinor,
  periodProblem,
  todayBogota,
} from "./rules.ts";

describe("seguros role matrix (spec §3)", () => {
  test("residents and porteria read nothing", () => {
    for (const roles of [["residente"], ["copropietario"], ["porteria"], ["staff"]] as const) {
      expect(canReadPolicies([...roles])).toBe(false);
      expect(canReadClaims([...roles])).toBe(false);
      expect(canReadRiskMatrix([...roles])).toBe(false);
    }
  });

  test("admin and director write; the council and the fiscal reviewer only read", () => {
    expect(canWriteInsurance(["admin_ph"])).toBe(true);
    expect(canWriteInsurance(["director"])).toBe(true);
    expect(canWriteInsurance(["presidente_consejo"])).toBe(false);
    expect(canWriteInsurance(["revisor_fiscal"])).toBe(false);
  });

  test("the accountant and the fiscal reviewer read policies but not claims", () => {
    expect(canReadPolicies(["accountant"])).toBe(true);
    expect(canReadPolicies(["revisor_fiscal"])).toBe(true);
    expect(canReadClaims(["accountant"])).toBe(false);
    expect(canReadClaims(["revisor_fiscal"])).toBe(false);
  });

  test("the risk matrix is open to the fiscal reviewer and the council, not the accountant", () => {
    expect(canReadRiskMatrix(["revisor_fiscal"])).toBe(true);
    expect(canReadRiskMatrix(["consejero"])).toBe(true);
    expect(canReadRiskMatrix(["accountant"])).toBe(false);
  });
});

describe("claim transitions (RN-5)", () => {
  test("manual targets never include partially_paid or paid", () => {
    expect(manualClaimTargets("reported")).toEqual(["under_review", "rejected"]);
    expect(manualClaimTargets("under_review")).toEqual(["approved", "rejected"]);
    expect(manualClaimTargets("approved")).toEqual([]);
    expect(manualClaimTargets("partially_paid")).toEqual([]);
    expect(manualClaimTargets("paid")).toEqual(["closed"]);
    expect(manualClaimTargets("closed")).toEqual([]);
  });

  test("payments only on approved or partially paid claims; the payee is locked after a payment", () => {
    expect(canRecordPayment("approved")).toBe(true);
    expect(canRecordPayment("partially_paid")).toBe(true);
    expect(canRecordPayment("reported")).toBe(false);
    expect(canChangePayee(null)).toBe(true);
    expect(canChangePayee(0)).toBe(true);
    expect(canChangePayee(100)).toBe(false);
  });
});

describe("amounts and dates", () => {
  test("typed pesos accept grouping dots and spaces, refuse decimals, signs and zero unless allowed", () => {
    expect(parsePesosToMinor("1.250.000")).toBe(125_000_000);
    expect(parsePesosToMinor(" 12 345 ")).toBe(1_234_500);
    expect(parsePesosToMinor("12,5")).toBeNull();
    expect(parsePesosToMinor("-3")).toBeNull();
    expect(parsePesosToMinor("0")).toBeNull();
    expect(parsePesosToMinor("0", { allowZero: true })).toBe(0);
    expect(parsePesosToMinor("")).toBeNull();
  });

  test("COP x 100: a typed peso becomes its centavo value, and the bound stays a safe integer", () => {
    expect(parsePesosToMinor("1")).toBe(100);
    expect(Number.isSafeInteger(parsePesosToMinor("90000000000000")!)).toBe(true);
    expect(parsePesosToMinor("90072000000000")).toBeNull();
  });

  test("a stored amount prefills the form in pesos, and only when it has no centavos", () => {
    expect(minorToPesosInput(125_000_000)).toBe("1250000");
    expect(minorToPesosInput(0)).toBe("0");
    expect(minorToPesosInput(1_234_550)).toBe("");
    expect(parsePesosToMinor(minorToPesosInput(125_000_000))).toBe(125_000_000);
  });

  test("calendar dates are real dates and end cannot precede start", () => {
    expect(isCalendarDate("2026-02-29")).toBe(false);
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(periodProblem("2026-01-01", "2025-12-31")).toBe("end_before_start");
    expect(periodProblem("2026-01-01", "2026-01-01")).toBeNull();
    expect(periodProblem("2026-13-01", "2026-12-31")).toBe("invalid_date");
  });

  test("today is the Bogota calendar date, not the UTC one (RN-9 clock)", () => {
    // 03:00 UTC on 2026-12-11 is still 2026-12-10 in Bogota (UTC-5).
    expect(todayBogota(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-10");
    expect(todayBogota(new Date("2026-12-11T06:00:00Z"))).toBe("2026-12-11");
  });
});
