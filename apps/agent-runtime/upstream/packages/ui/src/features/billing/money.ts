import type { BillingCurrency } from "@gestiaph/contracts/billing";
import type { AppFormat } from "@gestiaph/i18n";

export function formatMinorMoney(format: AppFormat, minor: number, currency: BillingCurrency): string {
  const whole = minor % 100 === 0;
  return format.number(minor / 100, {
    style: "currency",
    currency: currency.toUpperCase(),
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
}
