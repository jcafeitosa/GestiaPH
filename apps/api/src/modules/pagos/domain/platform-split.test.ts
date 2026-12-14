import { describe, expect, test } from "bun:test";
import { PaymentRuleError } from "./payments.ts";
import {
  assertSeparatePlatformMerchantAccount,
  PLATFORM_BENEFICIARY_ID,
  PLATFORM_REVENUE_KIND,
  planPlatformSplit,
  type PlatformMerchantAccount,
} from "./platform-split.ts";

const account: PlatformMerchantAccount = {
  merchantId: "platform-merchant-sandbox",
  countryCode: "CO",
  environment: "sandbox",
};

describe("platform Wompi account", () => {
  test("the GestiaPH account must be separate from the copropiedad account", () => {
    expect(() => assertSeparatePlatformMerchantAccount(account, "coproperty-merchant")).not.toThrow();
    expect(() => assertSeparatePlatformMerchantAccount(account, "platform-merchant-sandbox")).toThrow(PaymentRuleError);
    expect(() => assertSeparatePlatformMerchantAccount({ ...account, merchantId: " " }, "coproperty-merchant")).toThrow(PaymentRuleError);
    expect(() => assertSeparatePlatformMerchantAccount(account, " ")).toThrow(PaymentRuleError);
  });
});

describe("planPlatformSplit", () => {
  test("SaaS subscription goes entirely to GestiaPH", () => {
    const plan = planPlatformSplit({
      env: "sandbox",
      revenueKind: PLATFORM_REVENUE_KIND.SAAS_SUBSCRIPTION,
      grossMinor: 3_451_000n,
      wompiFeeMinor: 100_000n,
      platformCommissionBps: 0,
      beneficiaries: [{ id: PLATFORM_BENEFICIARY_ID, shareBps: 10_000 }],
    });
    expect(plan.platformCommissionMinor).toBe(0n);
    expect(plan.allocations).toEqual([{ id: PLATFORM_BENEFICIARY_ID, amountMinor: 3_351_000n }]);
  });

  test("marketplace commission and ads split with a partner, summing exactly", () => {
    for (const revenueKind of [PLATFORM_REVENUE_KIND.MARKETPLACE_COMMISSION, PLATFORM_REVENUE_KIND.ADS]) {
      const plan = planPlatformSplit({
        env: "sandbox",
        revenueKind,
        grossMinor: 1_000_000n,
        wompiFeeMinor: 30_000n,
        platformCommissionBps: 2000,
        beneficiaries: [
          { id: PLATFORM_BENEFICIARY_ID, shareBps: 3000 },
          { id: "partner-1", shareBps: 7000 },
        ],
      });
      expect(plan.platformCommissionMinor).toBe(194_000n);
      expect(plan.allocations.reduce((sum, a) => sum + a.amountMinor, 0n)).toBe(plan.distributableMinor);
      expect(plan.allocations.find((a) => a.id === "partner-1")?.amountMinor).toBeGreaterThan(0n);
    }
  });

  test("rejects a SaaS partner, a marketplace without partner and an unknown kind", () => {
    const base = {
      env: "sandbox" as const,
      grossMinor: 1_000_000n,
      wompiFeeMinor: 10_000n,
      platformCommissionBps: 0,
    };
    expect(() =>
      planPlatformSplit({
        ...base,
        revenueKind: PLATFORM_REVENUE_KIND.SAAS_SUBSCRIPTION,
        beneficiaries: [
          { id: PLATFORM_BENEFICIARY_ID, shareBps: 9000 },
          { id: "partner-1", shareBps: 1000 },
        ],
      }),
    ).toThrow(PaymentRuleError);
    expect(() =>
      planPlatformSplit({
        ...base,
        revenueKind: PLATFORM_REVENUE_KIND.ADS,
        beneficiaries: [{ id: PLATFORM_BENEFICIARY_ID, shareBps: 10_000 }],
      }),
    ).toThrow(PaymentRuleError);
    expect(() =>
      planPlatformSplit({
        ...base,
        revenueKind: "unknown" as never,
        beneficiaries: [{ id: PLATFORM_BENEFICIARY_ID, shareBps: 10_000 }],
      }),
    ).toThrow(PaymentRuleError);
  });

  test("production is refused until the Wompi contract and platform account exist", () => {
    expect(() =>
      planPlatformSplit({
        env: "production",
        revenueKind: PLATFORM_REVENUE_KIND.SAAS_SUBSCRIPTION,
        grossMinor: 1_000_000n,
        wompiFeeMinor: 10_000n,
        platformCommissionBps: 0,
        beneficiaries: [{ id: PLATFORM_BENEFICIARY_ID, shareBps: 10_000 }],
      }),
    ).toThrow(PaymentRuleError);
  });
});
