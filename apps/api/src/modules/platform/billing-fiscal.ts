/**
 * Bridge between the platform's SaaS billing (M60, `platform_invoice`) and
 * electronic invoicing (M13 FE). The platform is one issuer among others:
 * GestiaPH issues the invoice with its own NIT and its own numbering range,
 * never with the copropiedad's data (RN-17 of M13).
 *
 * The mapping is pure and the provider does the rest through the same port as
 * every other issuer. External facts (NIT, DIAN resolution, numbering range,
 * Wompi merchant account) are configuration; nothing here invents them.
 *
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] The customer document type,
 * payment means and IVA treatment are inputs from the accountant.
 */
import {
  FiscalProviderError,
  type FiscalIssuerConfig,
  type NumberingRange,
  type PreInvoice,
  type PreInvoiceLine,
  type ReferencedDocument,
  type EmissionRecord,
} from "../fiscal/providers/provider.ts";
import { assertCalendarDate } from "../fiscal/providers/manual-dian.ts";
import { resolveIssuerProvider } from "../fiscal/providers/registry.ts";

export class PlatformBillingFiscalError extends Error {
  readonly code:
    | "invalid_issuer_scope"
    | "no_lines"
    | "subtotal_mismatch"
    | "tax_mismatch"
    | "total_mismatch"
    | "negative_amount";

  constructor(code: PlatformBillingFiscalError["code"], message: string) {
    super(message);
    this.name = "PlatformBillingFiscalError";
    this.code = code;
  }
}

/** Invoice row of `platform_invoice` in the shape the API reads (bigint as bigint or decimal string). */
export interface PlatformInvoiceForFiscal {
  id: string;
  number: string;
  period: string;
  currency: string;
  countryCode: string;
  subtotalMinor: bigint;
  taxMinor: bigint;
  totalMinor: bigint;
}

export interface PlatformInvoiceLineForFiscal {
  description: string;
  amountMinor: bigint;
}

/** Data of the client the platform invoices. Personal data comes from the account, never from a card. */
export interface PlatformInvoiceCustomer {
  docType: string;
  docNumber: string;
  name: string;
}

export interface PlatformInvoiceFiscalInput {
  invoice: PlatformInvoiceForFiscal;
  lines: readonly PlatformInvoiceLineForFiscal[];
  customer: PlatformInvoiceCustomer;
  /** IVA rate per line, basis points (1900 = 19%). Injected by the accountant's configuration. */
  taxRateBps: number;
  /** Payment means text the portal asks for. */
  paymentMeans: string;
  /** Issue date YYYY-MM-DD in the platform calendar. */
  issueDate: string;
  /** Issuer config of the platform: issuerScope must be "platform". */
  issuer: FiscalIssuerConfig;
  /** Legal name of the platform issuer as printed on the invoice. Configuration, never hard-coded. */
  issuerName: string;
  /** Original document for a credit note; null for an invoice. */
  referencedDocument?: ReferencedDocument | null;
  documentType?: "factura" | "nota_credito";
}

function assertMinor(value: bigint, label: string): bigint {
  if (typeof value !== "bigint") throw new PlatformBillingFiscalError("negative_amount", `${label} must be a bigint in minor units`);
  if (value < 0n) throw new PlatformBillingFiscalError("negative_amount", `${label} must be >= 0`);
  return value;
}

/**
 * Maps a platform invoice (and its lines) to the pre-invoice of the platform
 * issuer. The invoice totals are the source of truth: the lines must add up to
 * the subtotal and the provider's tax must match the stored tax, otherwise the
 * mapping fails instead of issuing a document that disagrees with the billing.
 */
export function platformInvoiceToPreInvoice(input: PlatformInvoiceFiscalInput): PreInvoice {
  const { invoice, issuer, customer } = input;
  if (issuer.issuerScope !== "platform") {
    throw new PlatformBillingFiscalError("invalid_issuer_scope", "platform billing needs the platform issuer, not a copropiedad one");
  }
  if (input.lines.length === 0) throw new PlatformBillingFiscalError("no_lines", "an invoice needs at least one line");

  const subtotal = assertMinor(invoice.subtotalMinor, "subtotalMinor");
  const tax = assertMinor(invoice.taxMinor, "taxMinor");
  const total = assertMinor(invoice.totalMinor, "totalMinor");
  if (subtotal + tax !== total) {
    throw new PlatformBillingFiscalError("total_mismatch", "total must equal subtotal + tax");
  }

  let lineSum = 0n;
  const lines: PreInvoiceLine[] = input.lines.map((line, index) => {
    const amount = assertMinor(line.amountMinor, `line ${index} amountMinor`);
    if (line.description.trim().length === 0) {
      throw new PlatformBillingFiscalError("no_lines", `line ${index} needs a description`);
    }
    lineSum += amount;
    return {
      description: line.description,
      quantity: 1,
      // DIAN unit code "94": unidad. One invoice line is one billed item.
      unitCode: "94",
      unitPriceMinor: amount,
      taxRateBps: input.taxRateBps,
    };
  });
  if (lineSum !== subtotal) {
    throw new PlatformBillingFiscalError("subtotal_mismatch", `lines add up to ${lineSum}, invoice says ${subtotal}`);
  }

  const provider = resolveIssuerProvider(issuer);
  const preInvoice = provider.prepare({
    documentType: input.documentType ?? "factura",
    issuerNit: issuer.issuerNit,
    issuerName: input.issuerName,
    customerDocType: customer.docType,
    customerDocNumber: customer.docNumber,
    customerName: customer.name,
    currency: invoice.currency,
    issueDate: input.issueDate,
    paymentMeans: input.paymentMeans,
    referencedDocument: input.referencedDocument ?? null,
    lines,
  });
  if (preInvoice.taxMinor !== tax) {
    throw new PlatformBillingFiscalError("tax_mismatch", `provider computed ${preInvoice.taxMinor}, invoice says ${tax}`);
  }
  return preInvoice;
}

/**
 * Registers the record the operator brings back from the DIAN portal for a
 * platform invoice. Reuses the provider's range and no-reuse checks, so a
 * number of another issuer or an already consumed one is refused.
 */
export function registerPlatformInvoiceEmission(input: {
  issuer: FiscalIssuerConfig;
  preInvoice: PreInvoice;
  record: EmissionRecord;
  range: NumberingRange;
  consumed: ReadonlySet<string>;
}): EmissionRecord {
  if (input.issuer.issuerScope !== "platform") {
    throw new PlatformBillingFiscalError("invalid_issuer_scope", "platform billing needs the platform issuer, not a copropiedad one");
  }
  const provider = resolveIssuerProvider(input.issuer);
  return provider.register(input.preInvoice, input.record, input.range, input.consumed);
}

/** Platform FE issuer configuration, loaded from the environment by the production caller. */
export interface PlatformFiscalConfig {
  issuer: FiscalIssuerConfig;
  issuerName: string;
  paymentMeans: string;
}

const FE_ENV_KEYS = [
  "GESTIAPH_FE_NIT",
  "GESTIAPH_FE_LEGAL_NAME",
  "GESTIAPH_FE_PREFIX",
  "GESTIAPH_FE_RANGE_FROM",
  "GESTIAPH_FE_RANGE_TO",
  "GESTIAPH_FE_VALID_UNTIL",
  "GESTIAPH_FE_PAYMENT_MEANS",
] as const;

/**
 * Builds the platform issuer config from environment values (#297 production caller). All-or-nothing:
 * a missing or invalid required value returns null instead of inventing a NIT, a DIAN numbering range
 * or payment means. Optional: GESTIAPH_FE_TENANT_ID (default "gestiaph"), GESTIAPH_FE_OFE_STATUS
 * ("ofe" | "no_ofe", default "ofe"), GESTIAPH_FE_CONTINGENCY_DEADLINE_HOURS (default 48).
 */
export function platformFiscalConfigFromEnv(env: Record<string, string | undefined>): PlatformFiscalConfig | null {
  const value = (key: string): string => (env[key] ?? "").trim();
  for (const key of FE_ENV_KEYS) if (value(key).length === 0) return null;
  if (!/^\d{6,12}$/.test(value("GESTIAPH_FE_NIT"))) return null;
  if (!/^[A-Z0-9]{1,4}$/.test(value("GESTIAPH_FE_PREFIX"))) return null;
  if (!/^\d+$/.test(value("GESTIAPH_FE_RANGE_FROM")) || !/^\d+$/.test(value("GESTIAPH_FE_RANGE_TO"))) return null;
  const from = BigInt(value("GESTIAPH_FE_RANGE_FROM"));
  const to = BigInt(value("GESTIAPH_FE_RANGE_TO"));
  if (from > to) return null;
  try {
    assertCalendarDate(value("GESTIAPH_FE_VALID_UNTIL"), "GESTIAPH_FE_VALID_UNTIL");
  } catch {
    return null;
  }
  const ofeStatus = value("GESTIAPH_FE_OFE_STATUS");
  if (ofeStatus.length > 0 && ofeStatus !== "ofe" && ofeStatus !== "no_ofe") return null;
  const deadlineRaw = value("GESTIAPH_FE_CONTINGENCY_DEADLINE_HOURS");
  const contingencyDeadlineHours = deadlineRaw.length === 0 ? 48 : Number(deadlineRaw);
  if (!Number.isInteger(contingencyDeadlineHours) || contingencyDeadlineHours <= 0) return null;
  return {
    issuerName: value("GESTIAPH_FE_LEGAL_NAME"),
    paymentMeans: value("GESTIAPH_FE_PAYMENT_MEANS"),
    issuer: {
      issuerScope: "platform",
      tenantId: value("GESTIAPH_FE_TENANT_ID") || "gestiaph",
      issuerNit: value("GESTIAPH_FE_NIT"),
      ofeStatus: ofeStatus === "no_ofe" ? "no_ofe" : "ofe",
      providerKind: "manual-dian",
      numberingRange: { prefix: value("GESTIAPH_FE_PREFIX"), from, to, validUntil: value("GESTIAPH_FE_VALID_UNTIL") },
      documentLimitPerPeriod: null,
      contingencyDeadlineHours,
    },
  };
}

/**
 * Base/IVA split of a credit note against an invoice. Only a credit for the whole total has an exact
 * split (the original subtotal and tax); a partial credit would need an IVA apportionment rule from
 * the accountant, so it returns null instead of inventing one (#297).
 */
export function splitFullCredit(
  invoice: { subtotalMinor: bigint; taxMinor: bigint; totalMinor: bigint },
  creditAmountMinor: bigint,
): { baseMinor: bigint; taxMinor: bigint } | null {
  if (creditAmountMinor <= 0n || creditAmountMinor !== invoice.totalMinor) return null;
  return { baseMinor: invoice.subtotalMinor, taxMinor: invoice.taxMinor };
}

/**
 * Checks the one split invariant the code can prove without an external
 * account: the platform's Wompi merchant account is not the copropiedad's.
 * The ids are configuration (environment), never constants.
 */
export function assertSeparatePlatformMerchantAccount(
  platformMerchantId: string,
  copropiedadMerchantId: string,
): void {
  const platform = platformMerchantId.trim();
  const copropiedad = copropiedadMerchantId.trim();
  if (platform.length === 0 || copropiedad.length === 0) {
    throw new FiscalProviderError("both Wompi merchant accounts are required");
  }
  if (platform === copropiedad) {
    throw new FiscalProviderError("the GestiaPH Wompi account must be separate from the copropiedad account");
  }
}
