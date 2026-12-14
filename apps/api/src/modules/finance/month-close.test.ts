import { describe, expect, test } from "bun:test";
import { buildMonthClose, MonthCloseRuleError, periodBounds } from "./month-close.ts";

describe("periodBounds (America/Bogota, UTC-5 all year)", () => {
  test("starts at 00:00 -05:00 and ends at the first instant of the next month", () => {
    const november = periodBounds("2026-11");
    expect(november.start.toISOString()).toBe("2026-11-01T05:00:00.000Z");
    expect(november.end.toISOString()).toBe("2026-12-01T05:00:00.000Z");
  });

  test("December rolls over to January of the next year", () => {
    const december = periodBounds("2026-12");
    expect(december.start.toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(december.end.toISOString()).toBe("2027-01-01T05:00:00.000Z");
  });

  test("rejects a malformed period", () => {
    for (const bad of ["", "2026-1", "2026-13", "2026-00", "26-01", "2026-01-15"]) {
      expect(() => periodBounds(bad)).toThrow(MonthCloseRuleError);
    }
  });
});

describe("buildMonthClose (#402)", () => {
  const base = {
    period: "2026-11",
    copropertyId: "11111111-1111-4111-8111-111111111111",
    bankReconciled: false,
    ledgerClosed: false,
  };

  test("no payments: Wompi matching is trivially true, but the close is not closable without the other checks", () => {
    const result = buildMonthClose({ ...base, payments: [] });
    expect(result.wompi_matched).toBe(true);
    expect(result.closable).toBe(false);
    expect(result.bank_reconciled).toBe(false);
    expect(result.ledger_closed).toBe(false);
    expect(result.payments).toMatchObject({ total: 0, pending: 0, approved_cents: 0, pending_cents: 0 });
  });

  test("one pending intent means Wompi is not matched and the month cannot close", () => {
    const payments = [
      { status: "approved", amountInCents: 10_000n },
      { status: "pending", amountInCents: 2_500n },
    ];
    const result = buildMonthClose({ ...base, payments, bankReconciled: true, ledgerClosed: true });
    expect(result.wompi_matched).toBe(false);
    expect(result.closable).toBe(false);
    expect(result.payments).toMatchObject({ total: 2, pending: 1, approved: 1, approved_cents: 10_000, pending_cents: 2_500 });
  });

  test("every final status: Wompi matched, and closable only when bank and ledger also say so", () => {
    const payments = [
      { status: "approved", amountInCents: 10_000n },
      { status: "declined", amountInCents: 1_000n },
      { status: "voided", amountInCents: 2_000n },
      { status: "error", amountInCents: 3_000n },
    ];
    const partial = buildMonthClose({ ...base, payments });
    expect(partial.wompi_matched).toBe(true);
    expect(partial.closable).toBe(false);
    const closable = buildMonthClose({ ...base, payments, bankReconciled: true, ledgerClosed: true });
    expect(closable.closable).toBe(true);
    expect(closable.payments).toMatchObject({ total: 4, approved: 1, declined: 1, voided: 1, error: 1 });
  });

  test("sums keep minor units (bigint) until the safe-integer boundary", () => {
    const result = buildMonthClose({
      ...base,
      payments: [
        { status: "approved", amountInCents: 1n },
        { status: "approved", amountInCents: 2n },
      ],
    });
    expect(result.payments.approved_cents).toBe(3);
  });

  test("fails closed on an unknown status or an invalid amount", () => {
    expect(() => buildMonthClose({ ...base, payments: [{ status: "settled", amountInCents: 1n }] })).toThrow(MonthCloseRuleError);
    expect(() => buildMonthClose({ ...base, payments: [{ status: "approved", amountInCents: 0n }] })).toThrow(MonthCloseRuleError);
    expect(() => buildMonthClose({ ...base, payments: [{ status: "approved", amountInCents: -1n }] })).toThrow(MonthCloseRuleError);
    expect(() =>
      buildMonthClose({ ...base, payments: [{ status: "approved", amountInCents: 1 as unknown as bigint }] }),
    ).toThrow(MonthCloseRuleError);
  });

  test("rejects a malformed period", () => {
    expect(() => buildMonthClose({ ...base, period: "2026-13", payments: [] })).toThrow(MonthCloseRuleError);
  });
});
