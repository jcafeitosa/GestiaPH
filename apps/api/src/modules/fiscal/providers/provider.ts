/**
 * Electronic invoice provider port (M13 FE). Pure types; no I/O.
 *
 * Decision (CEO, 2026-12-11, revogável): electronic invoices are issued through
 * the DIAN free invoicer (manual web portal, no API). The `manual-dian`
 * provider prepares a pre-invoice with every field the portal asks for; an
 * operator records back the prefix, consecutive, CUFE and file hashes. A charge
 * is billed only after that record. A provider with an API can replace it later
 * through this same port.
 *
 * The provider is chosen per issuer (platform, administradora, condominio),
 * never globally. Each issuer has its own numbering range and its own queue.
 * Sources: docs/fiscal/dian-facturador-gratuito.md.
 */

export type FiscalProviderKind = "manual-dian";

export type IssuerScope = "platform" | "administradora" | "condominio";

export class FiscalProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FiscalProviderError";
  }
}

export interface PreInvoiceLine {
  description: string;
  /** Positive integer quantity in the unit below. */
  quantity: number;
  unitCode: string;
  /** Unit price in minor units (COP cents), never float. */
  unitPriceMinor: bigint;
  /** VAT rate in basis points (1900 = 19%). Injected per product; never hard-coded. */
  taxRateBps: number;
}

export interface PreInvoiceInput {
  issuerNit: string;
  issuerName: string;
  customerDocType: string;
  customerDocNumber: string;
  customerName: string;
  currency: string;
  issueDate: string;
  /** Payment means text the portal asks for. Not listed field-by-field in the guide: [pendente: Anexo Técnico 1.9]. */
  paymentMeans: string;
  lines: readonly PreInvoiceLine[];
}

export interface PreInvoiceLineTotals {
  description: string;
  quantity: number;
  unitCode: string;
  unitPriceMinor: bigint;
  baseMinor: bigint;
  taxRateBps: number;
  taxMinor: bigint;
}

export interface PreInvoice {
  provider: FiscalProviderKind;
  issuerNit: string;
  issuerName: string;
  customerDocType: string;
  customerDocNumber: string;
  customerName: string;
  currency: string;
  issueDate: string;
  paymentMeans: string;
  lines: readonly PreInvoiceLineTotals[];
  subtotalMinor: bigint;
  taxMinor: bigint;
  totalMinor: bigint;
  /** What the operator must fill in the portal, in order. */
  portalChecklist: readonly string[];
}

/** Numbering range authorized by the DIAN for one issuer (Res. 165/2023 art. 11 n.º 4). */
export interface NumberingRange {
  /** Up to four alphanumeric characters. */
  prefix: string;
  from: bigint;
  to: bigint;
  /** Last calendar day the authorization is valid, YYYY-MM-DD. */
  validUntil: string;
}

/**
 * Per-issuer configuration. Every limit and deadline is an input, never a constant.
 * `documentLimitPerPeriod: null` means "no limit declared" (F2 says unlimited; not verified against F1).
 */
export interface FiscalIssuerConfig {
  issuerScope: IssuerScope;
  /** Tenant that owns the issuer: coproperty_id for condominio, administradora id, or the platform id. */
  tenantId: string;
  issuerNit: string;
  /** Obligated (OFE) or not obligated (NO OFE) to invoice electronically (F1 p. 2). */
  ofeStatus: "ofe" | "no_ofe";
  providerKind: FiscalProviderKind;
  numberingRange: NumberingRange;
  documentLimitPerPeriod: number | null;
  /** Transmission window after a DIAN-side contingency, in hours. Res. 165/2023 art. 3 and 10 (text read); art. 37 pending. */
  contingencyDeadlineHours: number;
}

/** Recorded by the operator after the DIAN portal issued the invoice. */
export interface EmissionRecord {
  /** Numbering prefix shown by the portal (up to 4 alphanumeric characters). */
  prefix: string;
  /** Consecutive number shown by the portal, digits only. */
  consecutive: string;
  /** Unique fiscal code: 96 lowercase hexadecimal characters. Size [não verificado: confirmar no Anexo Técnico 1.9]. */
  cufe: string;
  xmlSha256: string;
  pdfSha256: string;
  issuedOn: string;
  operatorUserId: string;
  /** True when the invoice was issued on the portal's contingency form. */
  contingency: boolean;
}

/** Port: a provider prepares a document and, later, receives its record. */
export interface FiscalDocumentProvider {
  readonly kind: FiscalProviderKind;
  prepare(input: PreInvoiceInput): PreInvoice;
  register(preInvoice: PreInvoice, record: EmissionRecord, range: NumberingRange): EmissionRecord;
}
