/**
 * M60 Facturación y finanzas SaaS (L0): invoices GestiaPH issues to its client accounts.
 * platform_finance issues invoices and credit notes; operator, compliance and finance read them.
 * Every POST needs an Idempotency-Key: a replay with the same key returns the stored row and writes nothing.
 * Invoices, lines and credit notes are immutable (RN-1). The body is strict: resident or card fields
 * are rejected, so the L0 never receives resident payment data (RN-4).
 */
import { sql } from "drizzle-orm";
import { applyBps } from "@gestiaph/contracts/money";
import { Role } from "../../auth/roles.ts";
import { sqlStateOf } from "../../db/pg-errors.ts";
import { runAsPlatformRole } from "./guard.ts";
import {
  listInvoiceFiscalDocuments,
  queueCreditNoteFiscalDocument,
  queueInvoiceFiscalDocument,
  registerPlatformFiscalDocument,
  resolveInvoiceCustomer,
  type PlatformClientAccountFiscal,
} from "./billing-fiscal-queue.ts";
import type { EmissionRecord } from "../fiscal/providers/provider.ts";

/** Plan prices in whole pesos (COP). Stored as minor units (x100). Placeholder list until the commercial catalog exists. */
export const PLAN_PRICES_COP: Readonly<Record<string, number>> = { basic: 290_000, pro: 590_000 };

/** IVA on SaaS, in basis points (19%). [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: 19% is the general rate (Estatuto Tributario art. 468); the e-invoicing (FE) flow follows the DIAN rules. */
export const TAX_RATE_BPS = 1900;

const READ_ROLES = [Role.PLATFORM_FINANCE, Role.PLATFORM_OPERATOR, Role.PLATFORM_COMPLIANCE];
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISSUE_FIELDS = ["account_id", "period"] as const;
const CREDIT_FIELDS = ["invoice_id", "reason", "amount_minor"] as const;
const REASON_MIN = 10;
const REASON_MAX = 500;

export const INVOICE_EXPORT_FIELDS = [
  "id",
  "number",
  "account_id",
  "period",
  "subtotal_minor",
  "tax_minor",
  "total_minor",
  "currency",
  "country_code",
  "plan_code",
  "issued_at",
] as const;

function err(code: string, message: string, status: number): Response {
  return Response.json({ error: code, message }, { status });
}

/** Money fields of an invoice, in minor units. */
const INVOICE_MONEY_FIELDS = new Set(["subtotal_minor", "tax_minor", "total_minor"]);

/**
 * A bigint column arrives as a decimal string. Values inside Number's safe
 * range keep the historical JSON number shape; larger ones stay decimal
 * strings so no digit is lost.
 */
export function jsonMinor(value: unknown): number | string {
  if (typeof value === "bigint") return value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value.toString();
  if (typeof value === "number") return value;
  const text = value === null || value === undefined ? "0" : String(value);
  if (!/^\d+$/.test(text)) return text;
  const parsed = BigInt(text);
  return parsed <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(parsed) : text;
}

/** Allowlist projection. The idempotency key and the issuing actor never leave the API. */
export function toInvoiceRow(row: Record<string, unknown>): Record<(typeof INVOICE_EXPORT_FIELDS)[number], string | number> {
  const out = {} as Record<(typeof INVOICE_EXPORT_FIELDS)[number], string | number>;
  for (const field of INVOICE_EXPORT_FIELDS) {
    const value = row[field];
    if (INVOICE_MONEY_FIELDS.has(field)) out[field] = jsonMinor(value);
    else if (value instanceof Date) out[field] = value.toISOString();
    else if (typeof value === "number") out[field] = value;
    else out[field] = value === null || value === undefined ? "" : String(value);
  }
  return out;
}

/**
 * Tax in minor units, half-up to the minor unit. Half-up is the documented provisional rule for IVA
 * (CEO P27, 2026-12-11, until the accountant validates) and the same rule the FE provider applies in
 * `taxMinorOf`, so a platform invoice and its pre-invoice never disagree on tax (#297). Pure, so the
 * rule is testable without a database.
 */
export function taxMinor(subtotalMinor: bigint): bigint {
  return applyBps(subtotalMinor, TAX_RATE_BPS, "half_up");
}

/** Returns the first key outside `allowed`, or null. Unknown fields (for example resident payment data) are refused. */
export function unknownField(body: Record<string, unknown>, allowed: readonly string[]): string | null {
  for (const key of Object.keys(body)) if (!allowed.includes(key)) return key;
  return null;
}

export function validateIdempotencyKey(request: Request): string | Response {
  const key = request.headers.get("idempotency-key")?.trim() ?? "";
  if (key.length < 8 || key.length > 128) {
    return err("missing_idempotency_key", "Idempotency-Key es obligatorio (8 a 128 caracteres).", 400);
  }
  return key;
}

async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  try {
    const body = (await request.json()) as unknown;
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      return err("invalid_body", "El cuerpo debe ser un objeto JSON.", 400);
    }
    return body as Record<string, unknown>;
  } catch {
    return err("invalid_body", "El cuerpo debe ser JSON.", 400);
  }
}

/** POST /v1/platform/finance/invoices {account_id, period: "YYYY-MM"}. platform_finance only. */
export function handleIssueInvoice(request: Request): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_FINANCE], async (tx, operator) => {
    const key = validateIdempotencyKey(request);
    if (key instanceof Response) return key;
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const extra = unknownField(body, ISSUE_FIELDS);
    if (extra !== null) return err("unknown_field", `Campo no permitido en L0: ${extra}.`, 422);

    const accountId = typeof body.account_id === "string" ? body.account_id : "";
    const period = typeof body.period === "string" ? body.period : "";
    if (!UUID_RE.test(accountId)) return err("invalid_account", "account_id debe ser un UUID.", 422);
    if (!PERIOD_RE.test(period)) return err("invalid_period", "period debe tener formato YYYY-MM.", 422);

    // Replay: the same key returns the stored invoice; a different request under the same key is a conflict.
    const replay = (await tx.execute(sql`
      select id, number, account_id, period, subtotal_minor, tax_minor, total_minor, currency, country_code, plan_code, issued_at
      from platform_invoice where idempotency_key = ${key}
    `)) as unknown as Record<string, unknown>[];
    const [replayed] = replay;
    if (replayed) {
      const row = replayed;
      if (row.account_id !== accountId || row.period !== period) {
        return err("idempotency_conflict", "La Idempotency-Key ya se usó con otra fatura.", 409);
      }
      return Response.json({ invoice: toInvoiceRow(row), replayed: true });
    }

    const accounts = (await tx.execute(sql`
      select id, plan_code, country_code, kind, ref_id, tax_id_type, tax_id, legal_name
      from platform_client_account where id = ${accountId}
    `)) as unknown as ({ id: string; plan_code: string; country_code: string } & PlatformClientAccountFiscal)[];
    const [account] = accounts;
    if (!account) return err("not_found", "Cliente no encontrado.", 404);

    const price = PLAN_PRICES_COP[account.plan_code];
    if (price === undefined) return err("unknown_plan", `No hay precio para el plan ${account.plan_code}.`, 422);

    const subtotal = BigInt(price) * 100n;
    const tax = taxMinor(subtotal);
    const total = subtotal + tax;
    const number = `GPH-${period.replace("-", "")}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const duplicate = (await tx.execute(sql`
      select id from platform_invoice where account_id = ${accountId} and period = ${period}
    `)) as unknown as unknown[];
    if (duplicate.length > 0) return err("already_invoiced", "Ese período ya tiene fatura para este cliente.", 409);

    const inserted = (await tx.execute(sql`
      insert into platform_invoice
        (account_id, number, period, subtotal_minor, tax_minor, total_minor, currency, country_code, plan_code, idempotency_key, issued_by)
      values
        (${accountId}, ${number}, ${period}, ${subtotal.toString()}, ${tax.toString()}, ${total.toString()}, 'COP', ${account.country_code}, ${account.plan_code}, ${key}, ${operator.userId})
      returning id, number, account_id, period, subtotal_minor, tax_minor, total_minor, currency, country_code, plan_code, issued_at
    `)) as unknown as Record<string, unknown>[];
    const [invoice] = inserted;
    if (!invoice) throw new Error("invoice insert returned no row");
    await tx.execute(sql`
      insert into platform_invoice_line (invoice_id, description, amount_minor)
      values (${invoice.id as string}, ${`Licencia plan ${account.plan_code} ${period}`}, ${subtotal.toString()})
    `);
    // FE caller (#297): the platform fiscal document is born in the same transaction. Without issuer
    // configuration or customer fiscal document it stays pendente_configuracao with the reason.
    const customer = await resolveInvoiceCustomer(tx, account);
    await queueInvoiceFiscalDocument(tx, {
      invoice: {
        id: invoice.id as string,
        number,
        period,
        currency: "COP",
        countryCode: account.country_code,
        subtotalMinor: subtotal,
        taxMinor: tax,
        totalMinor: total,
      },
      lines: [{ description: `Licencia plan ${account.plan_code} ${period}`, amountMinor: subtotal }],
      customer,
      operatorUserId: operator.userId,
      issueDate: new Date().toISOString().slice(0, 10),
    });
    return Response.json({ invoice: toInvoiceRow(invoice), replayed: false }, { status: 201 });
  });
}

/** GET /v1/platform/finance/invoices?account_id&period&limit=50 (newest first). Finance, operator, compliance. */
export function handleListInvoices(request: Request): Promise<Response> {
  return runAsPlatformRole(request, READ_ROLES, async (tx) => {
    const url = new URL(request.url);
    const accountId = url.searchParams.get("account_id");
    const period = url.searchParams.get("period");
    if (accountId !== null && !UUID_RE.test(accountId)) return err("invalid_account", "account_id debe ser un UUID.", 400);
    if (period !== null && !PERIOD_RE.test(period)) return err("invalid_period", "period debe tener formato YYYY-MM.", 400);
    const raw = url.searchParams.get("limit");
    const limit = raw === null ? DEFAULT_LIMIT : /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!(limit >= 1 && limit <= MAX_LIMIT)) return err("invalid_limit", `limit debe estar entre 1 y ${MAX_LIMIT}.`, 400);

    const rows = await tx.execute(sql`
      select id, number, account_id, period, subtotal_minor, tax_minor, total_minor, currency, country_code, plan_code, issued_at
      from platform_invoice
      where (${accountId}::text is null or account_id = ${accountId}::uuid)
        and (${period}::text is null or period = ${period})
      order by issued_at desc, id desc
      limit ${limit}
    `);
    return Response.json({ invoices: (rows as unknown as Record<string, unknown>[]).map(toInvoiceRow) });
  });
}

/**
 * POST /v1/platform/finance/credit-notes {invoice_id, reason, amount_minor?}. A credit note never changes the
 * invoice itself (RN-1). Partial notes are allowed: several notes per invoice, their sum capped at the invoice
 * total by the `platform_credit_note_total_guard` trigger (#400). Omitted amount = the whole remaining balance.
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] Double approval: the spec's second approver is not built in
 * this PR; one finance approver issues it for now.
 */
export function handleCreditNote(request: Request): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_FINANCE], async (tx, operator) => {
    const key = validateIdempotencyKey(request);
    if (key instanceof Response) return key;
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const extra = unknownField(body, CREDIT_FIELDS);
    if (extra !== null) return err("unknown_field", `Campo no permitido en L0: ${extra}.`, 422);

    const invoiceId = typeof body.invoice_id === "string" ? body.invoice_id : "";
    if (!UUID_RE.test(invoiceId)) return err("invalid_invoice", "invoice_id debe ser un UUID.", 422);
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
      return err("invalid_reason", `reason debe tener entre ${REASON_MIN} y ${REASON_MAX} caracteres.`, 422);
    }
    const requested = body.amount_minor;
    if (requested !== undefined && (typeof requested !== "number" || !Number.isInteger(requested) || requested <= 0)) {
      return err("invalid_amount", "amount_minor debe ser un entero positivo.", 422);
    }

    const replay = (await tx.execute(sql`
      select invoice_id, amount_minor from platform_credit_note where idempotency_key = ${key}
    `)) as unknown as { invoice_id: string; amount_minor: string }[];
    if (replay.length > 0) {
      const [previous] = replay;
      if (previous?.invoice_id !== invoiceId) return err("idempotency_conflict", "La Idempotency-Key ya se usó con otra nota.", 409);
      return Response.json({ credit_note: { invoice_id: invoiceId, amount_minor: jsonMinor(previous.amount_minor) }, replayed: true });
    }

    const invoices = (await tx.execute(sql`
      select id, number, account_id, period, currency, country_code, subtotal_minor, tax_minor, total_minor
      from platform_invoice where id = ${invoiceId}
    `)) as unknown as {
      id: string; number: string; account_id: string; period: string; currency: string; country_code: string;
      subtotal_minor: string; tax_minor: string; total_minor: string;
    }[];
    const [invoice] = invoices;
    if (!invoice) return err("not_found", "Fatura no encontrada.", 404);

    const existing = (await tx.execute(sql`
      select coalesce(sum(amount_minor), 0)::bigint as credited from platform_credit_note where invoice_id = ${invoiceId}
    `)) as unknown as { credited: string }[];
    const remaining = BigInt(invoice.total_minor) - BigInt(existing[0]?.credited ?? "0");
    if (remaining <= 0n) return err("already_credited", "Esa fatura ya está acreditada por completo.", 409);
    const amount = requested !== undefined ? BigInt(requested) : remaining;
    if (amount > remaining) {
      return err("credit_exceeds_invoice", "La nota supera el saldo acreditable de la fatura.", 422);
    }

    let creditNoteId: string;
    try {
      const inserted = (await tx.execute(sql`
        insert into platform_credit_note (invoice_id, amount_minor, reason, idempotency_key, issued_by)
        values (${invoiceId}, ${amount.toString()}, ${reason}, ${key}, ${operator.userId})
        returning id
      `)) as unknown as { id: string }[];
      creditNoteId = inserted[0]?.id ?? "";
      if (creditNoteId.length === 0) throw new Error("platform_credit_note insert returned no row");
    } catch (error) {
      // The trigger serializes concurrent notes: the loser exceeds the total (23514) or repeats the key (23505).
      const state = sqlStateOf(error);
      if (state === "23514") return err("credit_exceeds_invoice", "La nota supera el saldo acreditable de la fatura.", 422);
      if (state === "23505") return err("idempotency_conflict", "La Idempotency-Key ya se usó con otra nota.", 409);
      throw error;
    }
    // FE credit note (#297): full reversals prepare a nota_credito against the registered original
    // FE; partial credits stay pendente_configuracao until the accountant's IVA split rule exists.
    const accountRows = (await tx.execute(sql`
      select kind, ref_id, tax_id_type, tax_id, legal_name from platform_client_account where id = ${invoice.account_id}
    `)) as unknown as PlatformClientAccountFiscal[];
    const customer = accountRows[0] ? await resolveInvoiceCustomer(tx, accountRows[0]) : null;
    const originalRows = (await tx.execute(sql`
      select emission_record from platform_fiscal_document
      where invoice_id = ${invoiceId} and document_type = 'factura'
    `)) as unknown as { emission_record: EmissionRecord | null }[];
    await queueCreditNoteFiscalDocument(tx, {
      invoice: {
        id: invoice.id,
        number: invoice.number,
        period: invoice.period,
        currency: invoice.currency,
        countryCode: invoice.country_code,
        subtotalMinor: BigInt(invoice.subtotal_minor),
        taxMinor: BigInt(invoice.tax_minor),
        totalMinor: BigInt(invoice.total_minor),
      },
      creditNoteId,
      amountMinor: amount,
      customer,
      originalRecord: originalRows[0]?.emission_record ?? null,
      operatorUserId: operator.userId,
      issueDate: new Date().toISOString().slice(0, 10),
    });
    return Response.json(
      { credit_note: { invoice_id: invoiceId, amount_minor: jsonMinor(amount) }, replayed: false },
      { status: 201 },
    );
  });
}

/**
 * GET /v1/platform/finance/mrr?period=YYYY-MM. Monthly recurring revenue for the period, by country and plan:
 * invoiced total minus credit notes. Aggregates only; no account ids.
 */
export function handleMrr(request: Request): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_FINANCE, Role.PLATFORM_OPERATOR], async (tx) => {
    const period = new URL(request.url).searchParams.get("period") ?? "";
    if (!PERIOD_RE.test(period)) return err("invalid_period", "period debe tener formato YYYY-MM.", 400);
    const rows = (await tx.execute(sql`
      select i.country_code, i.plan_code,
             count(*)::int as invoices,
             coalesce(sum(i.total_minor), 0)::bigint as total_minor,
             coalesce(sum(c.credited_minor), 0)::bigint as credited_minor
      from platform_invoice i
      -- One invoice may have several partial credit notes (#400): aggregate them first, or the join would
      -- repeat the invoice total once per note.
      left join (
        select invoice_id, sum(amount_minor)::bigint as credited_minor
        from platform_credit_note
        group by invoice_id
      ) c on c.invoice_id = i.id
      where i.period = ${period}
      group by i.country_code, i.plan_code
      order by i.country_code, i.plan_code
    `)) as unknown as Record<string, unknown>[];
    const breakdown = rows.map((r) => {
      const total = BigInt(String(r.total_minor ?? "0"));
      const credited = BigInt(String(r.credited_minor ?? "0"));
      return {
        country_code: String(r.country_code),
        plan_code: String(r.plan_code),
        invoices: Number(r.invoices),
        total_minor: jsonMinor(total),
        credited_minor: jsonMinor(credited),
        net_minor: jsonMinor(total - credited),
      };
    });
    const netMinor = breakdown.reduce((sum, b) => sum + BigInt(String(b.net_minor)), 0n);
    return Response.json({ period, currency: "COP", net_minor: jsonMinor(netMinor), breakdown });
  });
}

/**
 * GET /v1/platform/finance/fe-documents?invoice_id=<uuid>. The FE ledger of one invoice: its factura
 * document plus any credit-note documents, with state, pending reason, pre-invoice and portal record.
 * Finance, operator and compliance read it (the same roles that read invoices).
 */
export function handleListFiscalDocuments(request: Request): Promise<Response> {
  return runAsPlatformRole(request, READ_ROLES, async (tx) => {
    const invoiceId = new URL(request.url).searchParams.get("invoice_id") ?? "";
    if (!UUID_RE.test(invoiceId)) return err("invalid_invoice", "invoice_id debe ser un UUID.", 400);
    const documents = await listInvoiceFiscalDocuments(tx, invoiceId);
    return Response.json({ documents });
  });
}

const REGISTER_FIELDS = ["prefix", "consecutive", "cufe", "xmlSha256", "pdfSha256", "issuedOn"] as const;

/**
 * POST /v1/platform/finance/fe-documents/:id/register {prefix, consecutive, cufe, xmlSha256, pdfSha256,
 * issuedOn}. Records back the document the operator issued in the DIAN portal: the platform issuer's
 * range and the no-reuse rule are rechecked, and the document becomes registrada. The operator and the
 * non-contingency flags come from the session, never from the body. platform_finance only.
 */
export function handleRegisterFiscalDocument(request: Request, documentId: string): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_FINANCE], async (tx, operator) => {
    if (!UUID_RE.test(documentId)) return err("not_found", "Documento FE no encontrado.", 404);
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const extra = unknownField(body, REGISTER_FIELDS);
    if (extra !== null) return err("unknown_field", `Campo no permitido en el registro FE: ${extra}.`, 422);
    const text = (field: string): string => (typeof body[field] === "string" ? (body[field] as string) : "");
    const record: EmissionRecord = {
      prefix: text("prefix"),
      consecutive: text("consecutive"),
      cufe: text("cufe"),
      xmlSha256: text("xmlSha256"),
      pdfSha256: text("pdfSha256"),
      issuedOn: text("issuedOn"),
      operatorUserId: operator.userId,
      contingency: false,
      contingencyReference: null,
    };
    const result = await registerPlatformFiscalDocument(tx, { documentId, record });
    if (!result.ok) {
      if (result.code === "not_found") return err("not_found", "Documento FE no encontrado.", 404);
      if (result.code === "consecutive_consumed") return err("consecutive_consumed", "El consecutivo ya fue consumido (no reutilización).", 409);
      if (result.code === "invalid_state") return err("invalid_state", "El documento no está listo para registrar la emisión.", 409);
      if (result.code === "issuer_config_missing") return err("issuer_config_missing", "La configuración del emisor FE de la plataforma no está disponible.", 409);
      return err("invalid_record", "El registro del portal no es válido para el rango del emisor.", 422);
    }
    return Response.json({ document: result.document });
  });
}
