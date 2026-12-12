/**
 * Billing capabilities per L0 role. Mirrors the server gates in apps/api/src/modules/platform/billing.ts
 * (issue and credit: platform_finance only; invoices: finance, operator, compliance; MRR: finance, operator).
 * The server stays the authority; this only decides what the UI shows and requests.
 */
export type BillingCapabilities = {
  canIssue: boolean;
  canCredit: boolean;
  canReadInvoices: boolean;
  canReadMrr: boolean;
};

const WRITE_ROLE = "platform_finance";
const INVOICE_READ_ROLES = ["platform_finance", "platform_operator", "platform_compliance"] as const;
const MRR_READ_ROLES = ["platform_finance", "platform_operator"] as const;

export function billingCapabilities(roles: readonly string[]): BillingCapabilities {
  const holds = (role: string) => roles.includes(role);
  const anyOf = (allowed: readonly string[]) => allowed.some(holds);
  return {
    canIssue: holds(WRITE_ROLE),
    canCredit: holds(WRITE_ROLE),
    canReadInvoices: anyOf(INVOICE_READ_ROLES),
    canReadMrr: anyOf(MRR_READ_ROLES),
  };
}
