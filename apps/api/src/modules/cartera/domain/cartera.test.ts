import { describe, expect, test } from "bun:test";
import {
  agingStatus,
  allocatePayment,
  assertReversalReason,
  CARTERA_STATUS,
  canApplyWompiTransaction,
  CarteraRuleError,
  daysPastDue,
  wompiEffect,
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
});

describe("agingStatus (D-2 default bands)", () => {
  test("not yet due or due today is al_dia", () => {
    expect(agingStatus(-3)).toBe(CARTERA_STATUS.AL_DIA);
    expect(agingStatus(0)).toBe(CARTERA_STATUS.AL_DIA);
  });

  test("31 days is mora_31_60, not mora_1_30 (dashboard bands)", () => {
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

  test("rejects zero, negative and fractional-looking amounts", () => {
    expect(() => allocatePayment(0n, charges)).toThrow(CarteraRuleError);
    expect(() => allocatePayment(-1n, charges)).toThrow(CarteraRuleError);
  });

  test("rejects a charge with no outstanding balance", () => {
    expect(() =>
      allocatePayment(1n, [{ id: "x", dueDate: "2026-01-01", kind: "ordinaria", outstanding: 0n }]),
    ).toThrow(CarteraRuleError);
  });

  test("is deterministic regardless of input order", () => {
    const reversed = [...charges].reverse();
    expect(allocatePayment(700_000n, reversed)).toEqual(allocatePayment(700_000n, charges));
  });
});

describe("Wompi rules (RN-1, RN-2)", () => {
  test("only APPROVED moves money", () => {
    expect(wompiEffect("APPROVED")).toBe("apply");
    expect(wompiEffect("DECLINED")).toBe("record_only");
    expect(wompiEffect("VOIDED")).toBe("record_only");
    expect(wompiEffect("ERROR")).toBe("record_only");
    expect(wompiEffect("PENDING")).toBe("wait");
  });

  test("unknown status fails closed", () => {
    expect(() => wompiEffect("SOMETHING" as never)).toThrow(CarteraRuleError);
  });

  test("a transaction already applied is never applied again", () => {
    expect(canApplyWompiTransaction("APPROVED", false)).toBe(true);
    expect(canApplyWompiTransaction("APPROVED", true)).toBe(false);
    expect(canApplyWompiTransaction("DECLINED", false)).toBe(false);
  });
});

describe("assertReversalReason (RN-3)", () => {
  test("requires a non-empty reason and trims it", () => {
    expect(assertReversalReason("  pago duplicado  ")).toBe("pago duplicado");
    expect(() => assertReversalReason("   ")).toThrow(CarteraRuleError);
    expect(() => assertReversalReason("")).toThrow(CarteraRuleError);
  });
});
