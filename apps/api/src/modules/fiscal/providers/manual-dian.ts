/**
 * `manual-dian` provider: builds a pre-invoice for the DIAN free invoicer portal
 * and validates the record the operator brings back. Pure; no I/O.
 *
 * Sources: docs/fiscal/dian-facturador-gratuito.md (F1 guide v2 07/2023, F3 Res. 165/2023,
 * F5 Anexo Técnico 1.9 pp. 1–34). Legal points are [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].
 */
import {
  FiscalProviderError,
  type EmissionRecord,
  type FiscalDocumentProvider,
  type NumberingRange,
  type PaperReference,
  type PreInvoice,
  type PreInvoiceInput,
  type PreInvoiceLineTotals,
  type ReferencedDocument,
} from "./provider.ts";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HEX_64 = /^[0-9a-f]{64}$/;
// CUFE/CUDE: SHA-384 (Anexo Técnico 1.9 §11.2 and §11.4), field length 96 (FAD06, FBH04, FBI04, FAI03).
// Lowercase hex encoding of the 96-char value is inferred from the length; the annex text read does not state it.
const FISCAL_CODE = /^[0-9a-f]{96}$/;
export const NIT = /^\d{6,12}$/;
const PREFIX = /^[A-Z0-9]{1,4}$/;
const CONSECUTIVE = /^\d{1,12}$/;

/** Calendar-valid YYYY-MM-DD, rejecting 2026-02-31 (no reliance on Date.parse rollover). */
export function assertCalendarDate(value: string, label: string): void {
  const match = ISO_DATE.exec(value);
  if (!match) throw new FiscalProviderError(`${label} must be YYYY-MM-DD`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    throw new FiscalProviderError(`${label} is not a calendar date: ${value}`);
  }
}

/**
 * Basis-points tax, rounded half-up to minor units with bigint math. Rates are injected per line.
 * Half-up is the documented provisional rule for taxes (CEO P27, 2026-12-11: 19% half-up until the
 * accountant validates; contracts money.ts `applyBps(..., "half_up")` for taxes), and the SaaS billing
 * applies the same rule, so the adapter never disagrees with the invoice on tax (#297).
 */
export function taxMinorOf(baseMinor: bigint, taxRateBps: number): bigint {
  if (!Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 10_000) {
    throw new FiscalProviderError("taxRateBps must be an integer between 0 and 10000");
  }
  if (typeof baseMinor !== "bigint") throw new FiscalProviderError("baseMinor must be a bigint in minor units");
  const negative = baseMinor < 0n;
  const absolute = negative ? -baseMinor : baseMinor;
  const result = (absolute * BigInt(taxRateBps) + 5_000n) / 10_000n;
  return negative ? -result : result;
}

function assertLine(line: PreInvoiceInput["lines"][number], index: number): void {
  if (line.description.trim().length === 0) {
    throw new FiscalProviderError(`line ${index}: description is required`);
  }
  if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
    throw new FiscalProviderError(`line ${index}: quantity must be a positive integer`);
  }
  if (line.unitCode.trim().length === 0) {
    throw new FiscalProviderError(`line ${index}: unit code is required`);
  }
  if (typeof line.unitPriceMinor !== "bigint" || line.unitPriceMinor <= 0n) {
    throw new FiscalProviderError(`line ${index}: unitPriceMinor must be a positive bigint`);
  }
}

function assertReferencedDocument(ref: ReferencedDocument): void {
  if (!PREFIX.test(ref.prefix)) throw new FiscalProviderError("referenced prefix is invalid");
  if (!CONSECUTIVE.test(ref.consecutive)) throw new FiscalProviderError("referenced consecutive is invalid");
  if (!FISCAL_CODE.test(ref.cufe)) throw new FiscalProviderError("referenced cufe must be 96 lowercase hex characters");
  assertCalendarDate(ref.issuedOn, "referenced issuedOn");
}

/** Builds the pre-invoice and the field checklist the operator follows in the portal. */
export function buildPreInvoice(input: PreInvoiceInput): PreInvoice {
  if (input.documentType !== "factura" && input.documentType !== "nota_credito" && input.documentType !== "nota_debito") {
    throw new FiscalProviderError("documentType must be factura, nota_credito or nota_debito");
  }
  if (input.documentType === "factura" && input.referencedDocument !== null) {
    throw new FiscalProviderError("an invoice has no referenced document");
  }
  if (input.documentType !== "factura") {
    if (input.referencedDocument === null) {
      throw new FiscalProviderError("a credit or debit note must reference the original document");
    }
    assertReferencedDocument(input.referencedDocument);
  }
  if (!NIT.test(input.issuerNit)) throw new FiscalProviderError("issuerNit must be 6 to 12 digits");
  if (input.issuerName.trim().length === 0) throw new FiscalProviderError("issuerName is required");
  if (input.customerDocType.trim().length === 0) {
    throw new FiscalProviderError("customerDocType is required");
  }
  if (input.customerDocNumber.trim().length === 0) {
    throw new FiscalProviderError("customerDocNumber is required");
  }
  if (input.customerName.trim().length === 0) throw new FiscalProviderError("customerName is required");
  if (!/^[A-Z]{3}$/.test(input.currency)) throw new FiscalProviderError("currency must be ISO 4217");
  assertCalendarDate(input.issueDate, "issueDate");
  if (input.paymentMeans.trim().length === 0) throw new FiscalProviderError("paymentMeans is required");
  if (input.lines.length === 0) throw new FiscalProviderError("at least one line is required");

  let subtotalMinor = 0n;
  let taxMinor = 0n;
  const lines: PreInvoiceLineTotals[] = input.lines.map((line, index) => {
    assertLine(line, index);
    const baseMinor = line.unitPriceMinor * BigInt(line.quantity);
    const lineTax = taxMinorOf(baseMinor, line.taxRateBps);
    subtotalMinor += baseMinor;
    taxMinor += lineTax;
    return {
      description: line.description,
      quantity: line.quantity,
      unitCode: line.unitCode,
      unitPriceMinor: line.unitPriceMinor,
      baseMinor,
      taxRateBps: line.taxRateBps,
      taxMinor: lineTax,
    };
  });

  const docName =
    input.documentType === "factura"
      ? "factura de venta"
      : input.documentType === "nota_credito"
        ? "nota crédito"
        : "nota débito";
  const fiscalCodeName = input.documentType === "factura" ? "CUFE" : "CUDE";

  return {
    provider: "manual-dian",
    documentType: input.documentType,
    issuerNit: input.issuerNit,
    issuerName: input.issuerName,
    customerDocType: input.customerDocType,
    customerDocNumber: input.customerDocNumber,
    customerName: input.customerName,
    currency: input.currency,
    issueDate: input.issueDate,
    paymentMeans: input.paymentMeans,
    referencedDocument: input.referencedDocument,
    lines,
    subtotalMinor,
    taxMinor,
    totalMinor: subtotalMinor + taxMinor,
    portalChecklist: [
      "Iniciar sesión con el certificado .PFX del NIT emisor (RUT, código de actividad en casilla 46)",
      `Elegir el tipo de documento: ${docName}`,
      ...(input.referencedDocument
        ? [`Referenciar el documento original: prefijo ${input.referencedDocument.prefix}, número ${input.referencedDocument.consecutive}`]
        : []),
      "Crear o seleccionar el cliente con tipo y número de documento",
      "Agregar cada línea con descripción, cantidad, unidad, precio e IVA indicados",
      "Verificar total, IVA y medio de pago antes de la vista previa",
      "Firmar y guardar; descargar el XML y la representación gráfica (PDF)",
      `Registrar en GestiaPH el prefijo, el consecutivo, el ${fiscalCodeName} y el hash del XML y del PDF`,
    ],
  };
}

function assertPaperReference(ref: PaperReference): void {
  if (!PREFIX.test(ref.prefix)) throw new FiscalProviderError("contingency paper prefix is invalid");
  if (!CONSECUTIVE.test(ref.consecutive)) throw new FiscalProviderError("contingency paper consecutive is invalid");
  assertCalendarDate(ref.issuedOn, "contingency paper issuedOn");
  if (!FISCAL_CODE.test(ref.cufe)) throw new FiscalProviderError("contingency paper cufe must be 96 lowercase hex characters");
}

/** Validates the record format only (no range). Used on its own and by {@link manualDianProvider}. */
export function validateEmissionRecord(record: EmissionRecord): EmissionRecord {
  if (!PREFIX.test(record.prefix)) {
    throw new FiscalProviderError("prefix must be 1 to 4 uppercase alphanumeric characters");
  }
  if (!CONSECUTIVE.test(record.consecutive)) {
    throw new FiscalProviderError("consecutive must be digits only");
  }
  if (!FISCAL_CODE.test(record.cufe)) {
    throw new FiscalProviderError("cufe must be 96 lowercase hexadecimal characters");
  }
  if (!HEX_64.test(record.xmlSha256)) throw new FiscalProviderError("xmlSha256 must be 64 hex characters");
  if (!HEX_64.test(record.pdfSha256)) throw new FiscalProviderError("pdfSha256 must be 64 hex characters");
  assertCalendarDate(record.issuedOn, "issuedOn");
  if (record.operatorUserId.trim().length === 0) {
    throw new FiscalProviderError("operatorUserId is required");
  }
  if (record.contingency) {
    if (record.contingencyReference === null) {
      throw new FiscalProviderError("a contingency invoice must reference its paper invoice (type 03, FAI02/FAI05)");
    }
    assertPaperReference(record.contingencyReference);
  } else if (record.contingencyReference !== null) {
    throw new FiscalProviderError("contingencyReference is only allowed on contingency invoices");
  }
  return record;
}

/**
 * Checks the record against the issuer's numbering range: same prefix, consecutive
 * inside [from, to], and issued before the range expires. A record outside the range
 * is refused, so a number from another issuer or an expired range is never billed.
 */
export function assertWithinRange(record: EmissionRecord, range: NumberingRange): void {
  if (record.prefix !== range.prefix) {
    throw new FiscalProviderError("prefix does not match the issuer's numbering range");
  }
  const n = BigInt(record.consecutive);
  if (n < range.from || n > range.to) {
    throw new FiscalProviderError("consecutive is outside the issuer's authorized range");
  }
  if (record.issuedOn > range.validUntil) {
    throw new FiscalProviderError("invoice date is after the numbering range expiry");
  }
}

/** Key of a consumed number: prefix plus consecutive, per issuer and coproperty (the caller scopes the set). */
export function numberKey(prefix: string, consecutive: string): string {
  return `${prefix}:${consecutive}`;
}

/**
 * No reuse (review-findings #532): a prefix and consecutive that were already consumed, registered or
 * anulada, are refused. The caller loads the consumed set from fiscal_emission_number for the issuer.
 */
export function assertNotConsumed(record: EmissionRecord, consumed: ReadonlySet<string>): void {
  // Runtime guard (CISO P3): an untyped caller passing no set must fail closed, never skip the no-reuse check.
  if (!consumed || typeof consumed.has !== "function") {
    throw new FiscalProviderError("consumed set is required (no reuse check cannot be skipped)");
  }
  if (consumed.has(numberKey(record.prefix, record.consecutive))) {
    throw new FiscalProviderError("consecutive was already consumed (no reuse, Res. 165 art. 11)");
  }
}

export const manualDianProvider: FiscalDocumentProvider = {
  kind: "manual-dian",
  prepare: buildPreInvoice,
  register(preInvoice, record, range, consumed) {
    if (preInvoice.provider !== "manual-dian") {
      throw new FiscalProviderError("pre-invoice belongs to another provider");
    }
    const valid = validateEmissionRecord(record);
    assertWithinRange(valid, range);
    assertNotConsumed(valid, consumed);
    return valid;
  },
};

/**
 * Production emission stays behind two locks: the fiscal flag (M13 RN-6) and the
 * issuer's habilitation (habilitacion.ts). Without both, nothing is marked as billed.
 */
export function canMarkBilled(input: {
  fiscalFlagOn: boolean;
  habilitated: boolean;
  record: EmissionRecord | null;
}): boolean {
  return input.fiscalFlagOn && input.habilitated && input.record !== null;
}
