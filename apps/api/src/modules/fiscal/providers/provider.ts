/**
 * Electronic invoice provider port (M13 FE). Pure types; no I/O.
 *
 * Decision (CEO, 2026-12-11, revogável): electronic invoices are issued through
 * the DIAN free invoicer (manual web portal, no API). The `manual-dian`
 * provider prepares a pre-invoice with every field the portal asks for; an
 * operator records back the prefix, consecutive, fiscal code (CUFE, or CUDE for
 * notes) and file hashes. A charge is billed only after that record and only once
 * the issuer is habilitado. A provider with an API can replace it later through
 * this same port.
 *
 * Provider is chosen per issuer (platform, administradora, condominio), never
 * globally. Sources: docs/fiscal/dian-facturador-gratuito.md.
 */

export type FiscalProviderKind = "manual-dian";

export type IssuerScope = "platform" | "administradora" | "condominio";

/** Res. 165/2023 documents handled by the manual flow: invoice and its two notes. */
export type FiscalDocumentType = "factura" | "nota_credito" | "nota_debito";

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

/** The document a credit or debit note refers to (portal: number, prefix and CUFE of the original). */
export interface ReferencedDocument {
  prefix: string;
  consecutive: string;
  /** Fiscal code of the referenced document: 96 lowercase hex (Anexo 1.9 §11.2, field length 96). */
  cufe: string;
  issuedOn: string;
}

/** Paper (talonario) invoice referenced by a contingency invoice (Anexo 1.9 FAI02, FAI05). */
export interface PaperReference {
  prefix: string;
  consecutive: string;
  issuedOn: string;
  /** CUFE of the referenced talonario invoice, 96 hex (Anexo 1.9 FAI03). Reading, not a rule: the CUFE of the paper invoice per §11.2; confirm at DIAN habilitação. */
  cufe: string;
}

export interface PreInvoiceInput {
  documentType: FiscalDocumentType;
  issuerNit: string;
  issuerName: string;
  customerDocType: string;
  customerDocNumber: string;
  customerName: string;
  currency: string;
  issueDate: string;
  /** Payment means text the portal asks for. Not listed field-by-field in the guide: [pendente: Anexo Técnico 1.9]. */
  paymentMeans: string;
  /** Required for notes, null for invoices. */
  referencedDocument: ReferencedDocument | null;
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
  documentType: FiscalDocumentType;
  issuerNit: string;
  issuerName: string;
  customerDocType: string;
  customerDocNumber: string;
  customerName: string;
  currency: string;
  issueDate: string;
  paymentMeans: string;
  referencedDocument: ReferencedDocument | null;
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
  /** Transmission window after a DIAN-side contingency, in hours. ET art. 616-1 as quoted in Res. 165/2023 considerandos; art. 37 not read. */
  contingencyDeadlineHours: number;
}

/** Recorded by the operator after the DIAN portal issued the document. */
export interface EmissionRecord {
  /** Numbering prefix shown by the portal (up to 4 alphanumeric characters). */
  prefix: string;
  /** Consecutive number shown by the portal, digits only. */
  consecutive: string;
  /** Fiscal code: CUFE for invoices, CUDE for notes. 96 lowercase hex (Anexo 1.9 §11.2 and §11.4, SHA-384). */
  cufe: string;
  xmlSha256: string;
  pdfSha256: string;
  issuedOn: string;
  operatorUserId: string;
  /** True when the invoice was issued on the portal's contingency form (invoice type 03). */
  contingency: boolean;
  /** Required when contingency is true: the paper invoice the contingency invoice replaces. */
  contingencyReference: PaperReference | null;
}

/** Port: a provider prepares a document and, later, receives its record. */
export interface FiscalDocumentProvider {
  readonly kind: FiscalProviderKind;
  prepare(input: PreInvoiceInput): PreInvoice;
  register(
    preInvoice: PreInvoice,
    record: EmissionRecord,
    range: NumberingRange,
    consumed: ReadonlySet<string>,
  ): EmissionRecord;
}
