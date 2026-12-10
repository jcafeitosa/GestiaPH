import { describe, expect, test } from "bun:test";
import {
  agingStatus,
  allocatePayment,
  CARTERA_STATUS,
  CarteraRuleError,
  daysPastDue,
  planReversal,
  canApplySettledPayment,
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

describe("agingStatus (D-2 default bands)", () => {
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

  test("beyond the approved bands no mora is assigned (C-2)", () => {
    expect(agingStatus(91)).toBe(CARTERA_STATUS.SIN_REGLA_APROBADA);
  });

  test("bands are injectable per jurisdiction", () => {
    const bands = [{ status: "mora_1_30" as const, minDays: 1, maxDays: 15 }];
    expect(agingStatus(16, bands)).toBe(CARTERA_STATUS.SIN_REGLA_APROBADA);
  });
});

describe("allocatePayment (D-1 default: antigüedad)", () => {
  const charges: OpenCharge[] = [
    { id: "c-dec", dueDate: "2026-12-05", kind: "ordinaria", outstanding: 300_000n },
    { id: "c-oct", dueDate: "2026-10-05", kind: "ordinaria", outstanding: 300_000n },
    { id: "c-nov", dueDate: "2026-11-05", kind: "ordinaria", outstanding: 300_000n },
  ];

  test("pays oldest charges first and splits the last one", () => {
    const result = allocatePayment(700_000n, charges);
    expect(result.allocations).toEqual([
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

  test("ordinaria before extraordinaria on the same due date", () => {
    const sameDay: OpenCharge[] = [
      { id: "b", dueDate: "2026-11-05", kind: "extraordinaria", outstanding: 50_000n },
      { id: "a", dueDate: "2026-11-05", kind: "ordinaria", outstanding: 50_000n },
    ];
    expect(allocatePayment(50_000n, sameDay).allocations).toEqual([
      { chargeId: "a", amount: 50_000n },
    ]);
  });

  test("rejects zero and negative amounts", () => {
    expect(() => allocatePayment(0n, charges)).toThrow(CarteraRuleError);
    expect(() => allocatePayment(-1n, charges)).toThrow(CarteraRuleError);
  });

  test("rejects a JS number where minor-unit bigint is required", () => {
    expect(() => allocatePayment(100 as unknown as bigint, charges)).toThrow(CarteraRuleError);
    const bad = [{ id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 5 }];
    expect(() => allocatePayment(1n, bad as unknown as OpenCharge[])).toThrow(CarteraRuleError);
  });

  test("rejects a charge with no outstanding balance", () => {
    expect(() =>
      allocatePayment(1n, [{ id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 0n }]),
    ).toThrow(CarteraRuleError);
  });

  test("rejects duplicate charge ids", () => {
    const dup: OpenCharge[] = [
      { id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 1n },
      { id: "x", dueDate: "2026-02-01", kind: "ordinaria", outstanding: 1n },
    ];
    expect(() => allocatePayment(1n, dup)).toThrow(CarteraRuleError);
  });

  test("rejects invalid due dates", () => {
    const bad: OpenCharge[] = [
      { id: "x", dueDate: "2026-02-31", kind: "ordinaria", outstanding: 1n },
    ];
    expect(() => allocatePayment(1n, bad)).toThrow(CarteraRuleError);
  });

  test("is deterministic regardless of input order", () => {
    const reversed = [...charges].reverse();
    expect(allocatePayment(700_000n, reversed)).toEqual(allocatePayment(700_000n, charges));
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
