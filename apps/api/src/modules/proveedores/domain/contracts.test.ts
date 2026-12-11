// M24 contract rules (no database). Covers the date range, amount_minor as a non-negative integer, and currency.
import { describe, expect, test } from "bun:test";
import { assertContractAmount, planContract } from "./contracts.ts";
import { ProveedoresRuleError } from "./vendors.ts";

const base = { startsOn: "2026-01-01", endsOn: "2026-12-31", amountMinor: 1_500_000_00n };

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof ProveedoresRuleError) return error.code;
    throw error;
  }
  return "no_error";
}

describe("contract date range", () => {
  test("ends_on must not be before starts_on (same day is allowed, CEO 2026-12-11)", () => {
    expect(codeOf(() => planContract({ ...base, endsOn: "2025-12-31" }, "COP"))).toBe("INVALID_INPUT");
    expect(codeOf(() => planContract({ ...base, startsOn: "2026-01-02", endsOn: "2026-01-01" }, "COP"))).toBe("INVALID_INPUT");
    expect(planContract({ ...base, startsOn: "2026-01-01", endsOn: "2026-01-01" }, "COP").endsOn).toBe("2026-01-01");
  });

  test("a one-day gap is the shortest valid range", () => {
    const plan = planContract({ ...base, startsOn: "2026-01-01", endsOn: "2026-01-02" }, "COP");
    expect(plan.endsOn).toBe("2026-01-02");
  });

  test("calendar-invalid dates are refused (2026-02-31)", () => {
    expect(codeOf(() => planContract({ ...base, endsOn: "2026-02-31" }, "COP"))).toBe("INVALID_INPUT");
    expect(codeOf(() => planContract({ ...base, startsOn: "2026-13-01" }, "COP"))).toBe("INVALID_INPUT");
    expect(codeOf(() => planContract({ ...base, startsOn: "01/01/2026" }, "COP"))).toBe("INVALID_INPUT");
  });
});

describe("contract amount (RN-6)", () => {
  test("T-8: accepts zero and positive bigint minor units", () => {
    expect(planContract({ ...base, amountMinor: 0n }, "COP").amountMinor).toBe(0n);
    expect(planContract({ ...base, amountMinor: 123n }, "COP").amountMinor).toBe(123n);
  });

  test("T-8: refuses negatives", () => {
    expect(codeOf(() => planContract({ ...base, amountMinor: -1n }, "COP"))).toBe("INVALID_INPUT");
  });

  test("T-8: refuses floats and numeric strings (never a float, never a decimal string)", () => {
    expect(codeOf(() => assertContractAmount(10.5))).toBe("INVALID_INPUT");
    expect(codeOf(() => assertContractAmount("100"))).toBe("INVALID_INPUT");
    expect(codeOf(() => assertContractAmount(100))).toBe("INVALID_INPUT");
    expect(codeOf(() => assertContractAmount(null))).toBe("INVALID_INPUT");
  });
});

describe("contract currency and defaults", () => {
  test("uses the country pack's default currency when none is given", () => {
    expect(planContract(base, "COP").currency).toBe("COP");
  });

  test("the pack currency given explicitly is accepted; another currency is refused (S3, pack currency only)", () => {
    expect(planContract({ ...base, currency: "COP" }, "COP").currency).toBe("COP");
    expect(codeOf(() => planContract({ ...base, currency: "USD" }, "COP"))).toBe("INVALID_INPUT");
    expect(codeOf(() => planContract({ ...base, currency: "us" }, "COP"))).toBe("INVALID_INPUT");
    expect(codeOf(() => planContract({ ...base, currency: "COPX" }, "COP"))).toBe("INVALID_INPUT");
  });

  test("a new contract is vigente", () => {
    expect(planContract(base, "COP").status).toBe("vigente");
  });
});

describe("contract text fields", () => {
  test("trims sla_text and document_ref; blank becomes null", () => {
    const plan = planContract({ ...base, slaText: "  24 h  ", documentRef: "   " }, "COP");
    expect(plan.slaText).toBe("24 h");
    expect(plan.documentRef).toBeNull();
  });

  test("refuses over-long sla_text", () => {
    expect(codeOf(() => planContract({ ...base, slaText: "x".repeat(2001) }, "COP"))).toBe("INVALID_INPUT");
  });
});
