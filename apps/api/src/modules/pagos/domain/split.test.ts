import { describe, expect, test } from "bun:test";
import { PaymentRuleError } from "./payments.ts";
import { planSplit, type SplitInput } from "./split.ts";

const base: SplitInput = {
  env: "sandbox",
  grossMinor: 10_000_000n,
  wompiFeeMinor: 300_000n,
  platformCommissionBps: 500,
  beneficiaries: [
    { id: "administradora", shareBps: 6000 },
    { id: "condominio", shareBps: 4000 },
  ],
};

const sum = (p: { allocations: readonly { amountMinor: bigint }[] }) =>
  p.allocations.reduce((s, a) => s + a.amountMinor, 0n);

describe("planSplit (Wompi sandbox)", () => {
  test("the allocations always sum exactly to the net amount after fee and commission", () => {
    const plan = planSplit(base);
    expect(plan.netMinor).toBe(9_700_000n);
    expect(plan.platformCommissionMinor).toBe(485_000n);
    expect(plan.distributableMinor).toBe(9_215_000n);
    expect(sum(plan)).toBe(plan.distributableMinor);
    expect(plan.allocations[0]?.amountMinor).toBe(5_529_000n);
    expect(plan.allocations[1]?.amountMinor).toBe(3_686_000n);
  });

  test("rounding remainder goes to the largest share, deterministic", () => {
    const plan = planSplit({
      ...base,
      grossMinor: 100n,
      wompiFeeMinor: 0n,
      platformCommissionBps: 0,
      beneficiaries: [
        { id: "b", shareBps: 3333 },
        { id: "a", shareBps: 3333 },
        { id: "c", shareBps: 3334 },
      ],
    });
    expect(sum(plan)).toBe(100n);
    expect(plan.allocations.find((a) => a.id === "c")?.amountMinor).toBe(34n);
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
    expect(() => planSplit({ ...base, wompiFeeMinor: 10_000_000n })).toThrow(PaymentRuleError);
    expect(() => planSplit({ ...base, grossMinor: 0n })).toThrow(PaymentRuleError);
  });
});

describe("planSplit boundaries", () => {
  test("commission of 10000 bps leaves nothing to distribute and is refused", () => {
    expect(() => planSplit({ ...base, platformCommissionBps: 10_000 })).toThrow(PaymentRuleError);
  });

  test("a single beneficiary with the full 10000 bps receives the whole distributable amount", () => {
    const plan = planSplit({ ...base, beneficiaries: [{ id: "solo", shareBps: 10_000 }] });
    expect(plan.allocations).toEqual([{ id: "solo", amountMinor: plan.distributableMinor }]);
  });

  test("equal shares: remainder goes to the id that sorts first", () => {
    const plan = planSplit({
      ...base,
      grossMinor: 101n,
      wompiFeeMinor: 0n,
      platformCommissionBps: 0,
      beneficiaries: [
        { id: "z", shareBps: 5000 },
        { id: "a", shareBps: 5000 },
      ],
    });
    expect(plan.allocations.find((x) => x.id === "a")?.amountMinor).toBe(51n);
    expect(plan.allocations.find((x) => x.id === "z")?.amountMinor).toBe(50n);
  });

  test("negative fee and negative bps are refused", () => {
    expect(() => planSplit({ ...base, wompiFeeMinor: -1n })).toThrow(PaymentRuleError);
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
