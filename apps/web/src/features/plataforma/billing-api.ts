import { apiGet, apiPost } from "@/api/client.ts";

export type Invoice = {
  id: string;
  number: string;
  account_id: string;
  period: string;
  subtotal_minor: number | string;
  tax_minor: number | string;
  total_minor: number | string;
  currency: string;
  country_code: string;
  plan_code: string;
  issued_at: string;
};

export type MrrBreakdown = {
  country_code: string;
  plan_code: string;
  invoices: number;
  total_minor: number | string;
  credited_minor: number | string;
  net_minor: number | string;
};

export type Mrr = { period: string; currency: string; net_minor: number | string; breakdown: MrrBreakdown[] };

/** GET /v1/platform/finance/invoices?period. platform_finance, operator, or compliance. */
export async function fetchInvoices(period: string): Promise<Invoice[]> {
  const query = period ? `?period=${encodeURIComponent(period)}` : "";
  const raw = await apiGet<{ invoices?: unknown }>(`/v1/platform/finance/invoices${query}`);
  if (!Array.isArray(raw.invoices)) throw new Error("Respuesta inesperada de facturas");
  return raw.invoices as Invoice[];
}

/** GET /v1/platform/finance/mrr?period=YYYY-MM. */
export function fetchMrr(period: string): Promise<Mrr> {
  return apiGet<Mrr>(`/v1/platform/finance/mrr?period=${encodeURIComponent(period)}`);
}

/** POST /v1/platform/finance/invoices. Idempotency-Key is required; a replay returns the same invoice. */
export async function issueInvoice(
  accountId: string,
  period: string,
  idempotencyKey: string,
): Promise<{ invoice: Invoice; replayed: boolean }> {
  return apiPost<{ invoice: Invoice; replayed: boolean }>(
    "/v1/platform/finance/invoices",
    { account_id: accountId, period },
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
}

/** POST /v1/platform/finance/credit-notes. Full credit of one invoice, once. reason is 10 to 500 characters. */
export function creditInvoice(invoiceId: string, reason: string, idempotencyKey: string) {
  return apiPost<{ credit_note: { invoice_id: string }; replayed: boolean }>(
    "/v1/platform/finance/credit-notes",
    { invoice_id: invoiceId, reason },
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
}
