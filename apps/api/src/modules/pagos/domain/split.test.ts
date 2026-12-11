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

describe("planSplit boundaries", () => {
  test("commission of 10000 bps leaves nothing to distribute and is refused", () => {
    expect(() => planSplit({ ...base, platformCommissionBps: 10_000 })).toThrow(PaymentRuleError);
  });

  test("a single beneficiary with the full 10000 bps receives the whole distributable amount", () => {
    const plan = planSplit({ ...base, beneficiaries: [{ id: "solo", shareBps: 10_000 }] });
    expect(plan.allocations).toEqual([{ id: "solo", amountCents: plan.distributableCents }]);
  });

  test("equal shares: remainder goes to the id that sorts first", () => {
    const plan = planSplit({
      ...base,
      grossCents: 101n,
      wompiFeeCents: 0n,
      platformCommissionBps: 0,
      beneficiaries: [
        { id: "z", shareBps: 5000 },
        { id: "a", shareBps: 5000 },
      ],
    });
    expect(plan.allocations.find((x) => x.id === "a")?.amountCents).toBe(51n);
    expect(plan.allocations.find((x) => x.id === "z")?.amountCents).toBe(50n);
  });

  test("negative fee and negative bps are refused", () => {
    expect(() => planSplit({ ...base, wompiFeeCents: -1n })).toThrow(PaymentRuleError);
    expect(() => planSplit({ ...base, platformCommissionBps: -5 })).toThrow(PaymentRuleError);
  });
});

describe("split beneficiary ids (QA)", () => {
  test("ids are trimmed, so a padded duplicate is rejected", () => {
    expect(() =>
      planSplit({
        ...base,
        beneficiaries: [
          { id: "a", shareBps: 5000 },
          { id: " a", shareBps: 5000 },
        ],
      }),
    ).toThrow(PaymentRuleError);
  });

  test("an id that is only spaces is rejected", () => {
    expect(() =>
      planSplit({
        ...base,
        beneficiaries: [
          { id: "   ", shareBps: 5000 },
          { id: "b", shareBps: 5000 },
        ],
      }),
    ).toThrow(PaymentRuleError);
  });
});
