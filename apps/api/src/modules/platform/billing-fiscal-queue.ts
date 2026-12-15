/**
 * Production caller of the platform FE adapter (#297): the billing handlers create the fiscal
 * document of every `platform_invoice` / `platform_credit_note` in the same transaction, through
 * `platformInvoiceToPreInvoice` (M13 manual-dian port). When the issuer configuration
 * (env `GESTIAPH_FE_*`) or the customer fiscal document is missing, the document is persisted as
 * `pendente_configuracao` with a stable reason instead of inventing a NIT, a DIAN numbering range or
 * a customer document. A document is `registrada` only after the operator registers the record the
 * DIAN portal returned, validated here by the same range and no-reuse checks as every other issuer.
 *
 * Platform tables live outside schema.ts (precedent 0039), so this file uses raw SQL like billing.ts.
 */
import { sql } from "drizzle-orm";
import type { PreInvoice as WirePreInvoice } from "@gestiaph/contracts/fiscal";
import type { DbTx } from "../../tenant/rls.ts";
import { FiscalProviderError, type EmissionRecord } from "../fiscal/providers/provider.ts";
import { preInvoiceFromWire, preInvoiceToWire } from "../fiscal/wire.ts";
import {
  PlatformBillingFiscalError,
  platformFiscalConfigFromEnv,
  platformInvoiceToPreInvoice,
  registerPlatformInvoiceEmission,
  splitFullCredit,
  type PlatformFiscalConfig,
  type PlatformInvoiceCustomer,
  type PlatformInvoiceForFiscal,
  type PlatformInvoiceLineForFiscal,
} from "./billing-fiscal.ts";

/** IVA rate applied per FE line (19%, the same rate the SaaS billing charges in billing.ts). */
const TAX_RATE_BPS_IVA = 1900;

export type PlatformFiscalDocumentState = "pendente_configuracao" | "a_emitir" | "registrada" | "faturada" | "anulada";

/** Stable pending reasons: the exact external fact that is missing (never invented). */
export type PlatformFiscalPendingReason =
  | "issuer_config_missing"
  | "customer_document_missing"
  | "partial_credit_tax_split_pending"
  | "original_fe_not_registered"
  | "pre_invoice_rejected";

export interface PlatformFiscalDocumentRow {
  id: string;
  invoice_id: string;
  credit_note_id: string | null;
  document_type: "factura" | "nota_credito";
  state: PlatformFiscalDocumentState;
  reason: string | null;
  pre_invoice: WirePreInvoice | null;
  emission_record: EmissionRecord | null;
  created_at: string;
}

/** Client account row in the shape the customer resolver needs (fiscal document columns from 0140). */
export interface PlatformClientAccountFiscal {
  kind: string;
  ref_id: string;
  tax_id_type: string | null;
  tax_id: string | null;
  legal_name: string | null;
}

const DOCUMENT_COLUMNS = `id, invoice_id, credit_note_id, document_type, state, reason, pre_invoice, emission_record, created_at`;

function toDocumentRow(row: Record<string, unknown>): PlatformFiscalDocumentRow {
  return {
    id: String(row.id),
    invoice_id: String(row.invoice_id),
    credit_note_id: row.credit_note_id === null || row.credit_note_id === undefined ? null : String(row.credit_note_id),
    document_type: row.document_type as PlatformFiscalDocumentRow["document_type"],
    state: row.state as PlatformFiscalDocumentState,
    reason: row.reason === null || row.reason === undefined ? null : String(row.reason),
    pre_invoice: (row.pre_invoice as WirePreInvoice | null) ?? null,
    emission_record: (row.emission_record as EmissionRecord | null) ?? null,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

/**
 * Resolves the DIAN customer of a platform invoice from the client account: the fiscal document
 * columns (0140) and the legal name, falling back to the copropiedad display name or the management
 * company legal name. Returns null when the tax document is absent — the FE document then stays
 * pending instead of guessing one.
 */
export async function resolveInvoiceCustomer(tx: DbTx, account: PlatformClientAccountFiscal): Promise<PlatformInvoiceCustomer | null> {
  const docType = (account.tax_id_type ?? "").trim();
  const docNumber = (account.tax_id ?? "").trim();
  if (docType.length === 0 || docNumber.length === 0) return null;
  let name = (account.legal_name ?? "").trim();
  if (name.length === 0) {
    if (account.kind === "coproperty") {
      const rows = (await tx.execute(sql`select display_name from coproperties where id = ${account.ref_id}`)) as unknown as { display_name: string }[];
      name = (rows[0]?.display_name ?? "").trim();
    } else if (account.kind === "management_company") {
      const rows = (await tx.execute(sql`select legal_name from management_companies where id = ${account.ref_id}`)) as unknown as { legal_name: string }[];
      name = (rows[0]?.legal_name ?? "").trim();
    }
  }
  if (name.length === 0) return null;
  return { docType, docNumber, name };
}

async function insertDocument(
  tx: DbTx,
  input: {
    invoiceId: string;
    creditNoteId: string | null;
    documentType: "factura" | "nota_credito";
    state: PlatformFiscalDocumentState;
    reason: PlatformFiscalPendingReason | null;
    preInvoiceWire: WirePreInvoice | null;
    operatorUserId: string;
  },
): Promise<PlatformFiscalDocumentRow> {
  const rows = (await tx.execute(sql`
    insert into platform_fiscal_document
      (invoice_id, credit_note_id, document_type, state, reason, pre_invoice, created_by)
    values
      (${input.invoiceId}, ${input.creditNoteId}, ${input.documentType}, ${input.state}, ${input.reason},
       ${input.preInvoiceWire === null ? null : sql`${JSON.stringify(input.preInvoiceWire)}::text::jsonb`},
       ${input.operatorUserId})
    returning ${sql.raw(DOCUMENT_COLUMNS)}
  `)) as unknown as Record<string, unknown>[];
  const [row] = rows;
  if (!row) throw new Error("platform_fiscal_document insert returned no row");
  return toDocumentRow(row);
}

function isProviderRejection(error: unknown): boolean {
  return error instanceof PlatformBillingFiscalError || error instanceof FiscalProviderError;
}

export interface QueueInvoiceFiscalInput {
  invoice: PlatformInvoiceForFiscal;
  lines: readonly PlatformInvoiceLineForFiscal[];
  customer: PlatformInvoiceCustomer | null;
  operatorUserId: string;
  issueDate: string;
  env?: Record<string, string | undefined>;
}

/**
 * Creates the FE document of a just-issued platform invoice in the caller's transaction: `a_emitir`
 * with the prepared pre-invoice when issuer config and customer document exist, otherwise
 * `pendente_configuracao` with the missing fact as the reason.
 */
export async function queueInvoiceFiscalDocument(tx: DbTx, input: QueueInvoiceFiscalInput): Promise<PlatformFiscalDocumentRow> {
  const config: PlatformFiscalConfig | null = platformFiscalConfigFromEnv(input.env ?? process.env);
  if (config === null) {
    return insertDocument(tx, {
      invoiceId: input.invoice.id, creditNoteId: null, documentType: "factura",
      state: "pendente_configuracao", reason: "issuer_config_missing", preInvoiceWire: null,
      operatorUserId: input.operatorUserId,
    });
  }
  if (input.customer === null) {
    return insertDocument(tx, {
      invoiceId: input.invoice.id, creditNoteId: null, documentType: "factura",
      state: "pendente_configuracao", reason: "customer_document_missing", preInvoiceWire: null,
      operatorUserId: input.operatorUserId,
    });
  }
  try {
    const preInvoice = platformInvoiceToPreInvoice({
      invoice: input.invoice,
      lines: input.lines,
      customer: input.customer,
      taxRateBps: TAX_RATE_BPS_IVA,
      paymentMeans: config.paymentMeans,
      issueDate: input.issueDate,
      issuer: config.issuer,
      issuerName: config.issuerName,
    });
    return insertDocument(tx, {
      invoiceId: input.invoice.id, creditNoteId: null, documentType: "factura",
      state: "a_emitir", reason: null, preInvoiceWire: preInvoiceToWire(preInvoice),
      operatorUserId: input.operatorUserId,
    });
  } catch (error) {
    if (!isProviderRejection(error)) throw error;
    return insertDocument(tx, {
      invoiceId: input.invoice.id, creditNoteId: null, documentType: "factura",
      state: "pendente_configuracao", reason: "pre_invoice_rejected", preInvoiceWire: null,
      operatorUserId: input.operatorUserId,
    });
  }
}

export interface QueueCreditNoteFiscalInput {
  invoice: PlatformInvoiceForFiscal;
  creditNoteId: string;
  amountMinor: bigint;
  customer: PlatformInvoiceCustomer | null;
  /** Emission record of the original invoice FE, when already registrada. */
  originalRecord: EmissionRecord | null;
  operatorUserId: string;
  issueDate: string;
  env?: Record<string, string | undefined>;
}

/**
 * Creates the FE credit note of a just-issued platform credit note. A full reversal (credit equal to
 * the invoice total) prepares a `nota_credito` with the exact original base/IVA split referencing
 * the original FE; a partial credit stays pending (`partial_credit_tax_split_pending`) until the
 * accountant defines the IVA apportionment — the split is never invented here.
 */
export async function queueCreditNoteFiscalDocument(tx: DbTx, input: QueueCreditNoteFiscalInput): Promise<PlatformFiscalDocumentRow> {
  const pending = (reason: PlatformFiscalPendingReason) =>
    insertDocument(tx, {
      invoiceId: input.invoice.id, creditNoteId: input.creditNoteId, documentType: "nota_credito",
      state: "pendente_configuracao", reason, preInvoiceWire: null, operatorUserId: input.operatorUserId,
    });
  const config: PlatformFiscalConfig | null = platformFiscalConfigFromEnv(input.env ?? process.env);
  if (config === null) return pending("issuer_config_missing");
  if (input.customer === null) return pending("customer_document_missing");
  const split = splitFullCredit(input.invoice, input.amountMinor);
  if (split === null) return pending("partial_credit_tax_split_pending");
  if (input.originalRecord === null) return pending("original_fe_not_registered");
  try {
    const preInvoice = platformInvoiceToPreInvoice({
      invoice: { ...input.invoice, subtotalMinor: split.baseMinor, taxMinor: split.taxMinor, totalMinor: input.amountMinor },
      lines: [{ description: `Nota crédito factura ${input.invoice.number}`, amountMinor: split.baseMinor }],
      customer: input.customer,
      taxRateBps: TAX_RATE_BPS_IVA,
      paymentMeans: config.paymentMeans,
      issueDate: input.issueDate,
      issuer: config.issuer,
      issuerName: config.issuerName,
      documentType: "nota_credito",
      referencedDocument: {
        prefix: input.originalRecord.prefix,
        consecutive: input.originalRecord.consecutive,
        cufe: input.originalRecord.cufe,
        issuedOn: input.originalRecord.issuedOn,
      },
    });
    return insertDocument(tx, {
      invoiceId: input.invoice.id, creditNoteId: input.creditNoteId, documentType: "nota_credito",
      state: "a_emitir", reason: null, preInvoiceWire: preInvoiceToWire(preInvoice), operatorUserId: input.operatorUserId,
    });
  } catch (error) {
    if (!isProviderRejection(error)) throw error;
    return pending("pre_invoice_rejected");
  }
}

/** All FE documents of one invoice (the factura plus its credit notes), oldest first. */
export async function listInvoiceFiscalDocuments(tx: DbTx, invoiceId: string): Promise<PlatformFiscalDocumentRow[]> {
  const rows = (await tx.execute(sql`
    select ${sql.raw(DOCUMENT_COLUMNS)} from platform_fiscal_document
    where invoice_id = ${invoiceId}
    order by created_at asc, id asc
  `)) as unknown as Record<string, unknown>[];
  return rows.map(toDocumentRow);
}

export type RegisterFiscalDocumentResult =
  | { ok: true; document: PlatformFiscalDocumentRow }
  | { ok: false; code: "not_found" | "invalid_state" | "issuer_config_missing" | "consecutive_consumed" | "invalid_record" };

/**
 * Registers the record the operator brings back from the DIAN portal on an `a_emitir` document:
 * range and no-reuse are rechecked against every registered platform document, and the row moves to
 * `registrada` in the database guard's only allowed transition.
 */
export async function registerPlatformFiscalDocument(
  tx: DbTx,
  input: { documentId: string; record: EmissionRecord; env?: Record<string, string | undefined> },
): Promise<RegisterFiscalDocumentResult> {
  const rows = (await tx.execute(sql`
    select ${sql.raw(DOCUMENT_COLUMNS)} from platform_fiscal_document where id = ${input.documentId} for update
  `)) as unknown as Record<string, unknown>[];
  const [row] = rows;
  if (!row) return { ok: false, code: "not_found" };
  const document = toDocumentRow(row);
  if (document.state !== "a_emitir" || document.pre_invoice === null) return { ok: false, code: "invalid_state" };
  const config: PlatformFiscalConfig | null = platformFiscalConfigFromEnv(input.env ?? process.env);
  if (config === null) return { ok: false, code: "issuer_config_missing" };

  const consumedRows = (await tx.execute(sql`
    select emission_record from platform_fiscal_document where emission_record is not null
  `)) as unknown as { emission_record: EmissionRecord }[];
  const consumed = new Set(consumedRows.map((r) => `${r.emission_record.prefix}:${r.emission_record.consecutive}`));

  let accepted: EmissionRecord;
  try {
    accepted = registerPlatformInvoiceEmission({
      issuer: config.issuer,
      preInvoice: preInvoiceFromWire(document.pre_invoice),
      record: input.record,
      range: config.issuer.numberingRange,
      consumed,
    });
  } catch (error) {
    if (error instanceof FiscalProviderError && error.message.includes("already consumed")) {
      return { ok: false, code: "consecutive_consumed" };
    }
    if (error instanceof FiscalProviderError || error instanceof PlatformBillingFiscalError) {
      return { ok: false, code: "invalid_record" };
    }
    throw error;
  }

  const updated = (await tx.execute(sql`
    update platform_fiscal_document
    set state = 'registrada', reason = null, emission_record = ${JSON.stringify(accepted)}::text::jsonb
    where id = ${input.documentId}
    returning ${sql.raw(DOCUMENT_COLUMNS)}
  `)) as unknown as Record<string, unknown>[];
  const [saved] = updated;
  if (!saved) throw new Error("platform_fiscal_document update returned no row");
  return { ok: true, document: toDocumentRow(saved) };
}
