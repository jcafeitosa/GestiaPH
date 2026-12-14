/**
 * Wompi split for the platform's own revenue (M9 G-PAY, #297): SaaS
 * subscription, marketplace commission and ads. The payer pays GestiaPH, so
 * the money lands in the GestiaPH Wompi merchant account, which is separate
 * from each copropiedad's account. The split then pays the marketplace partner
 * or the ads publisher their share.
 *
 * Sandbox only: the production split needs the signed Wompi contract and the
 * platform's own merchant account (CEO decision 2026-12-10 item 4). This
 * module plans and refuses; it never calls Wompi.
 */
import { PaymentRuleError, type WompiEnv } from "./payments.ts";
import { planSplit, type SplitBeneficiary, type SplitPlan } from "./split.ts";

export const PLATFORM_REVENUE_KIND = {
  SAAS_SUBSCRIPTION: "saas_subscription",
  MARKETPLACE_COMMISSION: "marketplace_commission",
  ADS: "ads",
} as const;
export type PlatformRevenueKind = (typeof PLATFORM_REVENUE_KIND)[keyof typeof PLATFORM_REVENUE_KIND];

/** Id of the GestiaPH beneficiary in a platform split. */
export const PLATFORM_BENEFICIARY_ID = "gestiaph";

export interface PlatformMerchantAccount {
  /** Wompi merchant id of the GestiaPH account. Configuration, never a constant. */
  merchantId: string;
  /** ISO 3166-1 alpha-2 of the account. */
  countryCode: string;
  environment: WompiEnv;
}

export interface PlatformSplitInput {
  env: WompiEnv;
  revenueKind: PlatformRevenueKind;
  grossMinor: bigint;
  wompiFeeMinor: bigint;
  /** Commission retained by GestiaPH before the beneficiary shares, in basis points. */
  platformCommissionBps: number;
  /** Shares of the distributable amount; must include `gestiaph` and sum to 10000 bps. */
  beneficiaries: readonly SplitBeneficiary[];
}

function assertMerchantAccount(account: PlatformMerchantAccount): void {
  if (account.merchantId.trim().length === 0) throw new PaymentRuleError("the platform Wompi merchant id is required");
  if (!/^[A-Z]{2}$/.test(account.countryCode)) throw new PaymentRuleError("countryCode must be ISO 3166-1 alpha-2");
  if (account.environment !== "sandbox" && account.environment !== "production") {
    throw new PaymentRuleError("environment must be sandbox or production");
  }
}

/** The GestiaPH account is never the copropiedad's account (CEO decision 2026-12-10 item 4). */
export function assertSeparatePlatformMerchantAccount(
  platform: PlatformMerchantAccount,
  copropiedadMerchantId: string,
): void {
  assertMerchantAccount(platform);
  const copropiedad = copropiedadMerchantId.trim();
  if (copropiedad.length === 0) throw new PaymentRuleError("the copropiedad Wompi merchant id is required");
  if (platform.merchantId.trim() === copropiedad) {
    throw new PaymentRuleError("the GestiaPH Wompi account must be separate from the copropiedad account");
  }
}

/**
 * Plans the split of one platform payment. SaaS goes entirely to GestiaPH;
 * marketplace and ads require at least one partner. Production is refused by
 * planSplit until the Wompi contract and the platform account exist.
 */
export function planPlatformSplit(input: PlatformSplitInput): SplitPlan {
  if (!Object.values(PLATFORM_REVENUE_KIND).includes(input.revenueKind)) {
    throw new PaymentRuleError(`unknown platform revenue kind: ${String(input.revenueKind)}`);
  }
  const ids = new Set(input.beneficiaries.map((b) => b.id));
  if (!ids.has(PLATFORM_BENEFICIARY_ID)) {
    throw new PaymentRuleError(`the platform split must include the ${PLATFORM_BENEFICIARY_ID} beneficiary`);
  }
  const partnerCount = input.beneficiaries.filter((b) => b.id !== PLATFORM_BENEFICIARY_ID).length;
  if (input.revenueKind === PLATFORM_REVENUE_KIND.SAAS_SUBSCRIPTION && partnerCount > 0) {
    throw new PaymentRuleError("SaaS subscription revenue has no partner split");
  }
  if (input.revenueKind !== PLATFORM_REVENUE_KIND.SAAS_SUBSCRIPTION && partnerCount === 0) {
    throw new PaymentRuleError(`${input.revenueKind} needs at least one partner beneficiary`);
  }
  return planSplit({
    env: input.env,
    grossMinor: input.grossMinor,
    wompiFeeMinor: input.wompiFeeMinor,
    platformCommissionBps: input.platformCommissionBps,
    beneficiaries: input.beneficiaries,
  });
}
