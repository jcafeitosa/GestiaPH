import { describe, expect, test } from "bun:test";
import { PaymentRuleError } from "./payments.ts";
import { planSplit, type SplitInput } from "./split.ts";

const base: SplitInput = {
  env: "sandbox",
  grossCents: 10_000_000n,
  wompiFeeCents: 300_000n,
  platformCommissionBps: 500,
  beneficiaries: [
    { id: "administradora", shareBps: 6000 },
    { id: "condominio", shareBps: 4000 },
  ],
};

const sum = (p: { allocations: readonly { amountCents: bigint }[] }) =>
  p.allocations.reduce((s, a) => s + a.amountCents, 0n);

describe("planSplit (Wompi sandbox)", () => {
  test("the allocations always sum exactly to the net amount after fee and commission", () => {
    const plan = planSplit(base);
    expect(plan.netCents).toBe(9_700_000n);
    expect(plan.platformCommissionCents).toBe(485_000n);
    expect(plan.distributableCents).toBe(9_215_000n);
    expect(sum(plan)).toBe(plan.distributableCents);
    expect(plan.allocations[0]?.amountCents).toBe(5_529_000n);
    expect(plan.allocations[1]?.amountCents).toBe(3_686_000n);
  });

  test("rounding remainder goes to the largest share, deterministic", () => {
    const plan = planSplit({
      ...base,
      grossCents: 100n,
      wompiFeeCents: 0n,
      platformCommissionBps: 0,
      beneficiaries: [
        { id: "b", shareBps: 3333 },
        { id: "a", shareBps: 3333 },
        { id: "c", shareBps: 3334 },
      ],
    });
    expect(sum(plan)).toBe(100n);
    expect(plan.allocations.find((a) => a.id === "c")?.amountCents).toBe(34n);
  });

  test("refuses the production environment", () => {
    expect(() => planSplit({ ...base, env: "production" })).toThrow(PaymentRuleError);
  });

  test("requires integer bps and shares that total exactly 10000", () => {
    expect(() => planSplit({ ...base, platformCommissionBps: 10_001 })).toThrow(PaymentRuleError);
    expect(() =>
      planSplit({ ...base, beneficiaries: [{ id: "a", shareBps: 6000 }, { id: "b", shareBps: 3000 }] }),
    ).toThrow(PaymentRuleError);
    expect(() =>
      planSplit({ ...base, beneficiaries: [{ id: "a", shareBps: 5000 }, { id: "a", shareBps: 5000 }] }),
    ).toThrow(PaymentRuleError);
  });

  test("the fee must be below the gross amount and the amount positive", () => {
    expect(() => planSplit({ ...base, wompiFeeCents: 10_000_000n })).toThrow(PaymentRuleError);
    expect(() => planSplit({ ...base, grossCents: 0n })).toThrow(PaymentRuleError);
  });
});
