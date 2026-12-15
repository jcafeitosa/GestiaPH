// M60 billing: pure rules (tax, strict body, export allowlist). DB rules are in billing-db.test.ts.
import { describe, expect, test } from "bun:test";
import { jsonMinor, PLAN_PRICES_COP, taxMinor, toInvoiceRow, unknownField } from "./billing.ts";

describe("M60 tax", () => {
  test("19% on the subtotal, half-up to the minor unit (P27 provisional, #297)", () => {
    expect(taxMinor(29_000_000n)).toBe(5_510_000n);
    expect(taxMinor(0n)).toBe(0n);
    expect(taxMinor(1n)).toBe(0n);
    expect(taxMinor(2n)).toBe(0n);
    // 19% of 5 minor = 0.95 -> 1 half-up (the old floor gave 0 and disagreed with the FE provider).
    expect(taxMinor(5n)).toBe(1n);
    expect(taxMinor(50n)).toBe(10n);
  });

  test("plan prices are whole pesos and positive", () => {
    for (const price of Object.values(PLAN_PRICES_COP)) expect(price).toBeGreaterThan(0);
  });
});

describe("M60 strict body (RN-4)", () => {
  test("refuses a field outside the allowlist, such as resident payment data", () => {
    expect(unknownField({ account_id: "a", period: "2026-12", card_number: "4111" }, ["account_id", "period"])).toBe("card_number");
    expect(unknownField({ account_id: "a", period: "2026-12" }, ["account_id", "period"])).toBeNull();
  });
});

describe("M60 money round-trip", () => {
  test("a bigint above 2^31 and above 2^53 survives JSON", () => {
    expect(jsonMinor("2147483648")).toBe(2_147_483_648);
    expect(jsonMinor("9007199254740993")).toBe("9007199254740993");
  });
});

describe("M60 export allowlist", () => {
  test("drops the idempotency key and the issuing actor", () => {
    const row = toInvoiceRow({
      id: "i1",
      number: "GPH-202612-ABCD1234",
      account_id: "a1",
      period: "2026-12",
      subtotal_minor: "29000000",
      tax_minor: "5510000",
      total_minor: "34510000",
      currency: "COP",
      country_code: "CO",
      plan_code: "basic",
      issued_at: new Date("2026-12-10T12:00:00Z"),
      idempotency_key: "secret-key-123",
      issued_by: "user-42",
    });
    expect(Object.keys(row)).not.toContain("idempotency_key");
    expect(Object.keys(row)).not.toContain("issued_by");
    expect(row.total_minor).toBe(34_510_000);
  });
});
