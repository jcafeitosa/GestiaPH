import { BILLING_CURRENCIES, type BillingCurrency } from "@gestiaph/contracts/billing";
import { isOneOf } from "@gestiaph/contracts/runtime-values";
import { getLocales } from "expo-localization";

export function localCurrency(allowed: readonly BillingCurrency[], fallback: BillingCurrency): BillingCurrency {
  const local = getLocales()[0]?.currencyCode?.toLowerCase();
  return isOneOf(BILLING_CURRENCIES, local) && allowed.includes(local) ? local : fallback;
}
