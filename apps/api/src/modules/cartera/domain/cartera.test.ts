import { describe, expect, test } from "bun:test";
import {
  agingStatus,
  allocatePayment,
  CARTERA_STATUS,
  CarteraRuleError,
  daysPastDue,
  lateInterest,
  planReversal,
  canApplySettledPayment,
  compareChargesByDueDate,
  type OpenCharge,
} from "./cartera.ts";

describe("daysPastDue", () => {
  test("counts calendar days, positive when past due", () => {
    expect(daysPastDue("2026-11-01", "2026-12-10")).toBe(39);
    expect(daysPastDue("2026-12-10", "2026-12-10")).toBe(0);
    expect(daysPastDue("2026-12-15", "2026-12-10")).toBe(-5);
  });

  test("rejects malformed dates", () => {
    expect(() => daysPastDue("2026-1-1", "2026-12-10")).toThrow(CarteraRuleError);
  });

  test("rejects calendar-invalid dates instead of rolling them over", () => {
    expect(() => daysPastDue("2026-02-31", "2026-12-10")).toThrow(CarteraRuleError);
    expect(() => daysPastDue("2026-13-01", "2026-12-10")).toThrow(CarteraRuleError);
    expect(() => daysPastDue("2025-02-29", "2026-12-10")).toThrow(CarteraRuleError);
    expect(daysPastDue("2028-02-29", "2028-03-01")).toBe(1);
  });
});

describe("agingStatus (D-2 default bands, reporting only)", () => {
  test("not yet due or due today is al_dia", () => {
    expect(agingStatus(-3)).toBe(CARTERA_STATUS.AL_DIA);
    expect(agingStatus(0)).toBe(CARTERA_STATUS.AL_DIA);
  });

  test("bands follow 1-30 / 31-60 / 61-90", () => {
    expect(agingStatus(1)).toBe(CARTERA_STATUS.MORA_1_30);
    expect(agingStatus(30)).toBe(CARTERA_STATUS.MORA_1_30);
    expect(agingStatus(31)).toBe(CARTERA_STATUS.MORA_31_60);
    expect(agingStatus(60)).toBe(CARTERA_STATUS.MORA_31_60);
    expect(agingStatus(61)).toBe(CARTERA_STATUS.MORA_61_90);
    expect(agingStatus(90)).toBe(CARTERA_STATUS.MORA_61_90);
  });

  test("beyond 90 days the default report band is mora_mas_90", () => {
    expect(agingStatus(91)).toBe(CARTERA_STATUS.MORA_MAS_90);
    expect(agingStatus(10_000)).toBe(CARTERA_STATUS.MORA_MAS_90);
    expect(agingStatus(Number.MAX_SAFE_INTEGER)).toBe(CARTERA_STATUS.MORA_MAS_90);
  });

  test("gaps in injected bands still return sin_regla_aprobada (C-2)", () => {
    const bands = [{ status: "mora_1_30" as const, minDays: 1, maxDays: 15 }];
    expect(agingStatus(16, bands)).toBe(CARTERA_STATUS.SIN_REGLA_APROBADA);
    expect(agingStatus(91, bands)).toBe(CARTERA_STATUS.SIN_REGLA_APROBADA);
  });

  test("bands are injectable per jurisdiction", () => {
    const bands = [{ status: "mora_1_30" as const, minDays: 1, maxDays: 15 }];
    expect(agingStatus(10, bands)).toBe(CARTERA_STATUS.MORA_1_30);
  });
});

describe("allocatePayment (explicit order per #402 D-1, interest before capital)", () => {
  // Passed in the explicit order of the actor, never re-sorted by the allocator.
  const charges: OpenCharge[] = [
    { id: "c-oct", dueDate: "2026-10-05", kind: "ordinaria", outstanding: 300_000n, accruedInterest: 0n, fundKind: "operating" },
    { id: "c-nov", dueDate: "2026-11-05", kind: "ordinaria", outstanding: 300_000n, accruedInterest: 0n, fundKind: "operating" },
    { id: "c-dec", dueDate: "2026-12-05", kind: "ordinaria", outstanding: 300_000n, accruedInterest: 0n, fundKind: "operating" },
  ];
  const onlyCapital = (r: ReturnType<typeof allocatePayment>) =>
    r.allocations.map((a) => ({ chargeId: a.chargeId, amount: a.amount }));

  test("pays in the given order and splits the last one", () => {
    const result = allocatePayment(700_000n, charges);
    expect(onlyCapital(result)).toEqual([
      { chargeId: "c-oct", amount: 300_000n },
      { chargeId: "c-nov", amount: 300_000n },
      { chargeId: "c-dec", amount: 100_000n },
    ]);
    expect(result.unapplied).toBe(0n);
  });

  test("overpayment is returned as unapplied credit", () => {
    const result = allocatePayment(1_000_000n, charges);
    const total = result.allocations.reduce((s, a) => s + a.amount, 0n);
    expect(total).toBe(900_000n);
    expect(result.unapplied).toBe(100_000n);
  });

  test("never re-sorts: the first given charge is paid first even when a later one is older (#402)", () => {
    const mixed: OpenCharge[] = [
      { id: "new-ord", dueDate: "2026-11-05", kind: "ordinaria", outstanding: 50_000n, accruedInterest: 0n, fundKind: "operating" },
      { id: "old-extra", dueDate: "2026-09-05", kind: "extraordinaria", outstanding: 50_000n, accruedInterest: 0n, fundKind: "reserve" },
    ];
    expect(onlyCapital(allocatePayment(50_000n, mixed))).toEqual([{ chargeId: "new-ord", amount: 50_000n }]);
    expect(allocatePayment(100_000n, mixed).allocations.map((x) => x.chargeId)).toEqual(["new-ord", "old-extra"]);
    // The reverse explicit order pays the old extraordinaria first: the caller decides, not the due date or kind.
    const reversed = [mixed[1] as OpenCharge, mixed[0] as OpenCharge];
    expect(allocatePayment(100_000n, reversed).allocations.map((x) => x.chargeId)).toEqual(["old-extra", "new-ord"]);
  });

  test("compareChargesByDueDate is the display order (oldest, then ordinaria, then id), not the allocation order", () => {
    const sameDay: OpenCharge[] = [
      { id: "b", dueDate: "2026-11-05", kind: "extraordinaria", outstanding: 50_000n, accruedInterest: 0n, fundKind: "reserve" },
      { id: "a", dueDate: "2026-11-05", kind: "ordinaria", outstanding: 50_000n, accruedInterest: 0n, fundKind: "operating" },
      { id: "old", dueDate: "2026-09-05", kind: "extraordinaria", outstanding: 50_000n, accruedInterest: 0n, fundKind: "reserve" },
    ];
    expect([...sameDay].sort(compareChargesByDueDate).map((c) => c.id)).toEqual(["old", "a", "b"]);
    // The allocator keeps the array order untouched.
    expect(allocatePayment(150_000n, sameDay).allocations.map((x) => x.chargeId)).toEqual(["b", "a", "old"]);
  });

  test("accrued interest of a charge is paid before its capital", () => {
    const withInterest: OpenCharge[] = [
      { id: "x", dueDate: "2026-10-05", kind: "ordinaria", outstanding: 300_000n, accruedInterest: 20_000n, fundKind: "operating" },
    ];
    const result = allocatePayment(50_000n, withInterest);
    expect(result.allocations).toEqual([
      { chargeId: "x", fundKind: "operating", interestAmount: 20_000n, capitalAmount: 30_000n, amount: 50_000n },
    ]);
  });

  test("a payment smaller than the interest pays only interest", () => {
    const withInterest: OpenCharge[] = [
      { id: "x", dueDate: "2026-10-05", kind: "ordinaria", outstanding: 300_000n, accruedInterest: 20_000n, fundKind: "operating" },
    ];
    const result = allocatePayment(15_000n, withInterest);
    expect(result.allocations[0]).toEqual({
      chargeId: "x",
      fundKind: "operating",
      interestAmount: 15_000n,
      capitalAmount: 0n,
      amount: 15_000n,
    });
  });

  test("interest and capital of the first selected charge are settled before the next", () => {
    const pair: OpenCharge[] = [
      { id: "old", dueDate: "2026-10-05", kind: "ordinaria", outstanding: 100_000n, accruedInterest: 10_000n, fundKind: "operating" },
      { id: "new", dueDate: "2026-11-05", kind: "ordinaria", outstanding: 100_000n, accruedInterest: 0n, fundKind: "operating" },
    ];
    expect(allocatePayment(150_000n, pair).allocations).toEqual([
      { chargeId: "old", fundKind: "operating", interestAmount: 10_000n, capitalAmount: 100_000n, amount: 110_000n },
      { chargeId: "new", fundKind: "operating", interestAmount: 0n, capitalAmount: 40_000n, amount: 40_000n },
    ]);
  });

  test("each allocation splits into interest + capital summing to the allocated amount", () => {
    const mixed: OpenCharge[] = [
      { id: "a", dueDate: "2026-09-05", kind: "ordinaria", outstanding: 70_000n, accruedInterest: 3_333n, fundKind: "operating" },
      { id: "b", dueDate: "2026-10-05", kind: "extraordinaria", outstanding: 90_000n, accruedInterest: 1_000n, fundKind: "reserve" },
    ];
    for (const payment of [1n, 3_333n, 50_000n, 100_000n, 500_000n]) {
      const result = allocatePayment(payment, mixed);
      for (const a of result.allocations) {
        expect(a.amount).toBe(a.interestAmount + a.capitalAmount);
      }
      const total = result.allocations.reduce((s, a) => s + a.amount, 0n);
      expect(total + result.unapplied).toBe(payment);
    }
  });

  test("each allocation carries the fundKind of its charge", () => {
    const funds: OpenCharge[] = [
      { id: "o", dueDate: "2026-10-05", kind: "ordinaria", outstanding: 10_000n, accruedInterest: 0n, fundKind: "operating" },
      { id: "r", dueDate: "2026-11-05", kind: "extraordinaria", outstanding: 10_000n, accruedInterest: 0n, fundKind: "reserve" },
    ];
    expect(allocatePayment(20_000n, funds).allocations.map((a) => a.fundKind)).toEqual([
      "operating",
      "reserve",
    ]);
  });

  test("rejects an empty or blank fundKind", () => {
    const base: OpenCharge = {
      id: "x",
      dueDate: "2026-01-01",
      kind: "ordinaria",
      outstanding: 1n,
      accruedInterest: 0n,
      fundKind: "",
    };
    expect(() => allocatePayment(1n, [base])).toThrow(CarteraRuleError);
    expect(() => allocatePayment(1n, [{ ...base, fundKind: "   " }])).toThrow(CarteraRuleError);
  });

  test("rejects negative, non-bigint or missing accruedInterest", () => {
    const base = { id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 1n, fundKind: "operating" };
    expect(() => allocatePayment(1n, [{ ...base, accruedInterest: -1n }] as OpenCharge[])).toThrow(CarteraRuleError);
    expect(() => allocatePayment(1n, [{ ...base, accruedInterest: 5 }] as unknown as OpenCharge[])).toThrow(CarteraRuleError);
    expect(() => allocatePayment(1n, [base] as unknown as OpenCharge[])).toThrow(CarteraRuleError);
  });

  test("accepts zero accrued interest", () => {
    const zero: OpenCharge[] = [
      { id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 5n, accruedInterest: 0n, fundKind: "operating" },
    ];
    expect(allocatePayment(5n, zero).allocations[0]?.capitalAmount).toBe(5n);
  });

  test("rejects zero and negative amounts", () => {
    expect(() => allocatePayment(0n, charges)).toThrow(CarteraRuleError);
    expect(() => allocatePayment(-1n, charges)).toThrow(CarteraRuleError);
  });

  test("rejects a JS number where minor-unit bigint is required", () => {
    expect(() => allocatePayment(100 as unknown as bigint, charges)).toThrow(CarteraRuleError);
    const bad = [{ id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 5, accruedInterest: 0n, fundKind: "operating" }];
    expect(() => allocatePayment(1n, bad as unknown as OpenCharge[])).toThrow(CarteraRuleError);
  });

  test("rejects a charge with no outstanding balance", () => {
    expect(() =>
      allocatePayment(1n, [{ id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 0n, accruedInterest: 0n, fundKind: "operating" }]),
    ).toThrow(CarteraRuleError);
  });

  test("rejects duplicate charge ids", () => {
    const dup: OpenCharge[] = [
      { id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 1n, accruedInterest: 0n, fundKind: "operating" },
      { id: "x", dueDate: "2026-02-01", kind: "ordinaria", outstanding: 1n, accruedInterest: 0n, fundKind: "operating" },
    ];
    expect(() => allocatePayment(1n, dup)).toThrow(CarteraRuleError);
  });

  test("rejects invalid due dates", () => {
    const bad: OpenCharge[] = [
      { id: "x", dueDate: "2026-02-31", kind: "ordinaria", outstanding: 1n, accruedInterest: 0n, fundKind: "operating" },
    ];
    expect(() => allocatePayment(1n, bad)).toThrow(CarteraRuleError);
  });

  test("keeps the given order instead of re-sorting (#402)", () => {
    const reversed = [...charges].reverse();
    expect(allocatePayment(700_000n, reversed).allocations.map((a) => a.chargeId)).toEqual(["c-dec", "c-nov", "c-oct"]);
    expect(allocatePayment(700_000n, charges).allocations.map((a) => a.chargeId)).toEqual(["c-oct", "c-nov", "c-dec"]);
  });
});

describe("lateInterest (provisional, rate is a required input)", () => {
  test("exact amounts when the division has no remainder", () => {
    expect(lateInterest({ capitalOutstanding: 1_000_000n, daysLate: 365, annualRateBps: 1000n })).toBe(100_000n);
    expect(lateInterest({ capitalOutstanding: 1_000_000n, daysLate: 91, annualRateBps: 1000n })).toBe(24_931n);
  });

  test("rounds down to minor units, not to nearest", () => {
    // 1_000_000 * 1000 * 10 / 3_650_000 = 2739.72... -> 2739 (round would give 2740)
    expect(lateInterest({ capitalOutstanding: 1_000_000n, daysLate: 10, annualRateBps: 1000n })).toBe(2_739n);
    // 100 * 1000 * 1 / 3_650_000 = 0.027... -> 0
    expect(lateInterest({ capitalOutstanding: 100n, daysLate: 1, annualRateBps: 1000n })).toBe(0n);
  });

  test("bigint arithmetic keeps precision beyond Number.MAX_SAFE_INTEGER", () => {
    expect(
      lateInterest({ capitalOutstanding: 1_000_000_000_000_000_000n, daysLate: 365, annualRateBps: 1000n }),
    ).toBe(100_000_000_000_000_000n);
  });

  test("zero capital, zero days or zero rate give zero interest", () => {
    expect(lateInterest({ capitalOutstanding: 0n, daysLate: 30, annualRateBps: 1000n })).toBe(0n);
    expect(lateInterest({ capitalOutstanding: 1_000_000n, daysLate: 0, annualRateBps: 1000n })).toBe(0n);
    expect(lateInterest({ capitalOutstanding: 1_000_000n, daysLate: 30, annualRateBps: 0n })).toBe(0n);
  });

  test("interest keeps accruing beyond 90 days (no stop at the report band)", () => {
    const at90 = lateInterest({ capitalOutstanding: 1_000_000n, daysLate: 90, annualRateBps: 1000n });
    const at180 = lateInterest({ capitalOutstanding: 1_000_000n, daysLate: 180, annualRateBps: 1000n });
    expect(at180).toBeGreaterThan(at90);
    expect(at180).toBe(49_315n);
  });

  test("rejects negative capital, rate or days", () => {
    expect(() => lateInterest({ capitalOutstanding: -1n, daysLate: 1, annualRateBps: 1000n })).toThrow(CarteraRuleError);
    expect(() => lateInterest({ capitalOutstanding: 1n, daysLate: 1, annualRateBps: -1n })).toThrow(CarteraRuleError);
    expect(() => lateInterest({ capitalOutstanding: 1n, daysLate: -1, annualRateBps: 1000n })).toThrow(CarteraRuleError);
  });

  test("rejects days that are not non-negative integers", () => {
    expect(() => lateInterest({ capitalOutstanding: 1n, daysLate: 1.5, annualRateBps: 1000n })).toThrow(CarteraRuleError);
    expect(() => lateInterest({ capitalOutstanding: 1n, daysLate: Number.NaN, annualRateBps: 1000n })).toThrow(CarteraRuleError);
    expect(() => lateInterest({ capitalOutstanding: 1n, daysLate: Number.POSITIVE_INFINITY, annualRateBps: 1000n })).toThrow(CarteraRuleError);
  });

  test("rejects non-bigint money and a missing rate (no default)", () => {
    expect(() => lateInterest({ capitalOutstanding: 100 as unknown as bigint, daysLate: 1, annualRateBps: 1000n })).toThrow(CarteraRuleError);
    expect(() => lateInterest({ capitalOutstanding: 1n, daysLate: 1, annualRateBps: 1000 as unknown as bigint })).toThrow(CarteraRuleError);
    expect(() => lateInterest({ capitalOutstanding: 1n, daysLate: 1 } as unknown as Parameters<typeof lateInterest>[0])).toThrow(CarteraRuleError);
  });
});

describe("canApplySettledPayment (RN-1)", () => {
  test("applies a settled payment once", () => {
    expect(canApplySettledPayment({ settled: true, alreadyApplied: false })).toBe(true);
    expect(canApplySettledPayment({ settled: true, alreadyApplied: true })).toBe(false);
    expect(canApplySettledPayment({ settled: false, alreadyApplied: false })).toBe(false);
  });
});

describe("planReversal (RN-3)", () => {
  const base = {
    originalAmount: 100_000n,
    alreadyReversed: 0n,
    requested: 40_000n,
    reason: "  pago duplicado  ",
    actorUserId: "user-1",
  };

  test("returns the trimmed reason and amount when valid", () => {
    expect(planReversal(base)).toEqual({ reason: "pago duplicado", amount: 40_000n });
  });

  test("requires a non-empty reason and an actor", () => {
    expect(() => planReversal({ ...base, reason: "   " })).toThrow(CarteraRuleError);
    expect(() => planReversal({ ...base, actorUserId: "" })).toThrow(CarteraRuleError);
  });

  test("cannot exceed what is still reversible", () => {
    expect(() => planReversal({ ...base, requested: 60_001n, alreadyReversed: 40_000n })).toThrow(
      CarteraRuleError,
    );
    expect(planReversal({ ...base, requested: 60_000n, alreadyReversed: 40_000n }).amount).toBe(
      60_000n,
    );
  });

  test("rejects non-positive requested amounts", () => {
    expect(() => planReversal({ ...base, requested: 0n })).toThrow(CarteraRuleError);
  });
});
