// M60 FE ledger caller against Postgres (#297): issuing an invoice or credit note creates the
// platform fiscal document in the same transaction; without issuer configuration it stays
// pendente_configuracao, with configuration it is prepared (a_emitir) and the portal record moves
// it to registrada with range/no-reuse checks. Gated on TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

const FE_ENV_KEYS = [
  "GESTIAPH_FE_NIT",
  "GESTIAPH_FE_LEGAL_NAME",
  "GESTIAPH_FE_PREFIX",
  "GESTIAPH_FE_RANGE_FROM",
  "GESTIAPH_FE_RANGE_TO",
  "GESTIAPH_FE_VALID_UNTIL",
  "GESTIAPH_FE_PAYMENT_MEANS",
] as const;

interface FeDocumentBody {
  id: string;
  invoice_id: string;
  credit_note_id: string | null;
  document_type: string;
  state: string;
  reason: string | null;
  pre_invoice: {
    documentType: string;
    issuerNit: string;
    subtotalMinor: string;
    taxMinor: string;
    totalMinor: string;
    referencedDocument: { prefix: string; consecutive: string } | null;
  } | null;
  emission_record: { prefix: string; consecutive: string } | null;
}

describe.skipIf(!enabled)("M60 platform FE ledger (Postgres, #297)", () => {
  const financeId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const complianceId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const accountTaxId = crypto.randomUUID(); // with fiscal document columns
  const accountNoTaxId = crypto.randomUUID(); // without: customer_document_missing
  const app = createApp();

  const RUN = crypto.randomUUID().slice(0, 8);
  // Random consecutive block per run: the shared test database keeps rows between runs.
  const BASE_CONSECUTIVE = 500_000 + (parseInt(RUN.slice(0, 6), 16) % 90_000) * 10;
  const consec = (n: number) => String(BASE_CONSECUTIVE + n);
  let periodSeq = 0;
  const nextPeriod = (): string => {
    periodSeq += 1;
    const year = 2200 + Math.floor(periodSeq / 12);
    const month = (periodSeq % 12) + 1;
    return `${year}-${String(month).padStart(2, "0")}`;
  };

  const savedEnv = new Map<string, string | undefined>();
  function setFeEnv(on: boolean): void {
    for (const key of FE_ENV_KEYS) {
      if (!savedEnv.has(key)) savedEnv.set(key, process.env[key]);
      if (!on) {
        delete process.env[key];
        continue;
      }
    }
    if (on) {
      process.env.GESTIAPH_FE_NIT = "900123456";
      process.env.GESTIAPH_FE_LEGAL_NAME = "GestiaPH S.A.S. (prueba)";
      process.env.GESTIAPH_FE_PREFIX = "SETP";
      process.env.GESTIAPH_FE_RANGE_FROM = "1";
      process.env.GESTIAPH_FE_RANGE_TO = "999999999";
      process.env.GESTIAPH_FE_VALID_UNTIL = "2027-12-31";
      process.env.GESTIAPH_FE_PAYMENT_MEANS = "Transferencia bancaria";
    }
  }

  function call(path: string, userId: string, init: { method?: string; body?: unknown; key?: string } = {}): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": userId });
    if (init.body !== undefined) headers.set("content-type", "application/json");
    if (init.key !== undefined) headers.set("idempotency-key", init.key);
    return Promise.resolve(
      app.handle(new Request(`http://localhost${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })),
    );
  }

  async function issueInvoice(accountId: string): Promise<{ id: string; total_minor: number }> {
    const period = nextPeriod();
    const res = await call("/v1/platform/finance/invoices", financeId, {
      method: "POST",
      body: { account_id: accountId, period },
      key: `fe-${RUN}-${period}`,
    });
    expect(res.status, await res.clone().text()).toBe(201);
    const { invoice } = (await res.json()) as { invoice: { id: string; total_minor: number } };
    return invoice;
  }

  async function feDocuments(invoiceId: string): Promise<FeDocumentBody[]> {
    const res = await call(`/v1/platform/finance/fe-documents?invoice_id=${invoiceId}`, financeId);
    expect(res.status).toBe(200);
    return ((await res.json()) as { documents: FeDocumentBody[] }).documents;
  }

  function registerBody(consecutive: string) {
    return {
      prefix: "SETP",
      consecutive,
      cufe: "a".repeat(96),
      xmlSha256: "b".repeat(64),
      pdfSha256: "c".repeat(64),
      issuedOn: "2026-12-11",
    };
  }

  beforeAll(async () => {
    setFeEnv(false);
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba FE L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(financeId), mk(operatorId), mk(complianceId), mk(supportId)]);
    await db.insert(platformRoleGrants).values([
      { userId: financeId, role: "platform_finance" },
      { userId: operatorId, role: "platform_operator" },
      { userId: complianceId, role: "platform_compliance" },
      { userId: supportId, role: "platform_support" },
    ]);
    // platform_client_account insert is operator-only (RLS): seed both accounts as the operator.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, plan_code, country_code, tax_id_type, tax_id, legal_name)
        values (${accountTaxId}, 'coproperty', ${crypto.randomUUID()}, 'basic', 'CO', 'NIT', '800987654', 'Administradora Prueba S.A.S.')
      `);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, plan_code, country_code)
        values (${accountNoTaxId}, 'coproperty', ${crypto.randomUUID()}, 'basic', 'CO')
      `);
    });
  });

  afterAll(() => {
    for (const [key, value] of savedEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  test("without issuer configuration the invoice FE document is born pendente_configuracao", async () => {
    setFeEnv(false);
    const invoice = await issueInvoice(accountTaxId);
    const documents = await feDocuments(invoice.id);
    expect(documents).toHaveLength(1);
    expect(documents[0]).toMatchObject({
      invoice_id: invoice.id,
      credit_note_id: null,
      document_type: "factura",
      state: "pendente_configuracao",
      reason: "issuer_config_missing",
      pre_invoice: null,
      emission_record: null,
    });
    // A pending document cannot be registered.
    const res = await call(`/v1/platform/finance/fe-documents/${documents[0]!.id}/register`, financeId, {
      method: "POST",
      body: registerBody(consec(1)),
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "invalid_state" });
  });

  test("with configuration and customer document the FE document is prepared and registers once", async () => {
    setFeEnv(true);
    const invoice = await issueInvoice(accountTaxId);
    const documents = await feDocuments(invoice.id);
    expect(documents).toHaveLength(1);
    const factura = documents[0]!;
    expect(factura).toMatchObject({ document_type: "factura", state: "a_emitir", reason: null });
    expect(factura.pre_invoice).toMatchObject({
      documentType: "factura",
      issuerNit: "900123456",
      subtotalMinor: "29000000",
      taxMinor: "5510000",
      totalMinor: "34510000",
    });

    const registered = await call(`/v1/platform/finance/fe-documents/${factura.id}/register`, financeId, {
      method: "POST",
      body: registerBody(consec(2)),
    });
    expect(registered.status, await registered.clone().text()).toBe(200);
    const body = (await registered.json()) as { document: FeDocumentBody };
    expect(body.document.state).toBe("registrada");
    expect(body.document.emission_record).toMatchObject({ prefix: "SETP", consecutive: consec(2) });

    // Re-registering a registrada document is refused by state.
    const again = await call(`/v1/platform/finance/fe-documents/${factura.id}/register`, financeId, {
      method: "POST",
      body: registerBody(consec(3)),
    });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: "invalid_state" });

    // The same consecutive on another document is refused by no-reuse.
    const other = await issueInvoice(accountTaxId);
    const otherDoc = (await feDocuments(other.id))[0]!;
    const reused = await call(`/v1/platform/finance/fe-documents/${otherDoc.id}/register`, financeId, {
      method: "POST",
      body: registerBody(consec(2)),
    });
    expect(reused.status).toBe(409);
    expect(await reused.json()).toMatchObject({ error: "consecutive_consumed" });
  });

  test("a full credit note prepares a nota_credito referencing the registered original FE", async () => {
    setFeEnv(true);
    const invoice = await issueInvoice(accountTaxId);
    const factura = (await feDocuments(invoice.id))[0]!;
    const reg = await call(`/v1/platform/finance/fe-documents/${factura.id}/register`, financeId, {
      method: "POST",
      body: registerBody(consec(4)),
    });
    expect(reg.status).toBe(200);

    const credit = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoice.id, reason: "error de facturación en el plan" },
      key: `fe-${RUN}-full-credit`,
    });
    expect(credit.status, await credit.clone().text()).toBe(201);

    const documents = await feDocuments(invoice.id);
    expect(documents).toHaveLength(2);
    const nota = documents.find((d) => d.document_type === "nota_credito")!;
    expect(nota.state).toBe("a_emitir");
    expect(nota.credit_note_id).not.toBeNull();
    expect(nota.pre_invoice).toMatchObject({
      documentType: "nota_credito",
      subtotalMinor: "29000000",
      taxMinor: "5510000",
      totalMinor: "34510000",
      referencedDocument: { prefix: "SETP", consecutive: consec(4) },
    });

    const notaReg = await call(`/v1/platform/finance/fe-documents/${nota.id}/register`, financeId, {
      method: "POST",
      body: { ...registerBody(consec(5)), cufe: "d".repeat(96) },
    });
    expect(notaReg.status, await notaReg.clone().text()).toBe(200);
    expect(((await notaReg.json()) as { document: FeDocumentBody }).document.state).toBe("registrada");
  });

  test("a partial credit stays pendente until the accountant IVA split rule exists", async () => {
    setFeEnv(true);
    const invoice = await issueInvoice(accountTaxId);
    const credit = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoice.id, reason: "error parcial de facturación", amount_minor: 1_000 },
      key: `fe-${RUN}-partial-credit`,
    });
    expect(credit.status).toBe(201);
    const nota = (await feDocuments(invoice.id)).find((d) => d.document_type === "nota_credito")!;
    expect(nota).toMatchObject({ state: "pendente_configuracao", reason: "partial_credit_tax_split_pending", pre_invoice: null });
  });

  test("a full credit before the original FE is registrada stays pendente with that reason", async () => {
    setFeEnv(true);
    const invoice = await issueInvoice(accountTaxId);
    const credit = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoice.id, reason: "error de facturación en el plan" },
      key: `fe-${RUN}-early-credit`,
    });
    expect(credit.status).toBe(201);
    const nota = (await feDocuments(invoice.id)).find((d) => d.document_type === "nota_credito")!;
    expect(nota).toMatchObject({ state: "pendente_configuracao", reason: "original_fe_not_registered" });
  });

  test("an account without fiscal document leaves the FE document pendente (customer_document_missing)", async () => {
    setFeEnv(true);
    const invoice = await issueInvoice(accountNoTaxId);
    const documents = await feDocuments(invoice.id);
    expect(documents[0]).toMatchObject({ state: "pendente_configuracao", reason: "customer_document_missing" });
  });

  test("register RBAC and body validation: operator 403, unknown field 422, bad CUFE 422, unknown id 404", async () => {
    setFeEnv(true);
    const invoice = await issueInvoice(accountTaxId);
    const doc = (await feDocuments(invoice.id))[0]!;
    expect(
      (await call(`/v1/platform/finance/fe-documents/${doc.id}/register`, operatorId, { method: "POST", body: registerBody(consec(6)) })).status,
    ).toBe(403);
    const extra = await call(`/v1/platform/finance/fe-documents/${doc.id}/register`, financeId, {
      method: "POST",
      body: { ...registerBody(consec(6)), operatorUserId: financeId },
    });
    expect(extra.status).toBe(422);
    expect(await extra.json()).toMatchObject({ error: "unknown_field" });
    const badCufe = await call(`/v1/platform/finance/fe-documents/${doc.id}/register`, financeId, {
      method: "POST",
      body: { ...registerBody(consec(6)), cufe: "xyz" },
    });
    expect(badCufe.status).toBe(422);
    expect(await badCufe.json()).toMatchObject({ error: "invalid_record" });
    const missing = await call(`/v1/platform/finance/fe-documents/${crypto.randomUUID()}/register`, financeId, {
      method: "POST",
      body: registerBody(consec(6)),
    });
    expect(missing.status).toBe(404);
  });

  test("list RBAC: compliance reads, support does not; invalid invoice_id is 400", async () => {
    const invoice = await issueInvoice(accountNoTaxId);
    expect((await call(`/v1/platform/finance/fe-documents?invoice_id=${invoice.id}`, complianceId)).status).toBe(200);
    expect((await call(`/v1/platform/finance/fe-documents?invoice_id=${invoice.id}`, operatorId)).status).toBe(200);
    expect((await call(`/v1/platform/finance/fe-documents?invoice_id=${invoice.id}`, supportId)).status).toBe(403);
    expect((await call("/v1/platform/finance/fe-documents?invoice_id=nope", financeId)).status).toBe(400);
  });

  test("the guard trigger refuses tampering with a prepared pre-invoice", async () => {
    setFeEnv(true);
    const invoice = await issueInvoice(accountTaxId);
    const doc = (await feDocuments(invoice.id))[0]!;
    // Same RLS context the API runs in (app.user_id + platform_finance grant); under FORCE RLS an
    // owner update without it would simply see no row and the trigger would never fire.
    const tamperUpdate = () =>
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${financeId}, true)`);
        await tx.execute(sql`update platform_fiscal_document set pre_invoice = '{"tampered":true}'::jsonb where id = ${doc.id}`);
      });
    await expect(tamperUpdate()).rejects.toThrow();
    // No DELETE policy exists, so under FORCE RLS the delete sees no row (and the row trigger
    // refuses deletion where RLS is bypassed): the document survives either way.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${financeId}, true)`);
      await tx.execute(sql`delete from platform_fiscal_document where id = ${doc.id}`);
    });
    expect(await feDocuments(invoice.id)).toHaveLength(1);
  });
});
