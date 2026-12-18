// M60 billing against Postgres: RBAC, idempotency, immutability, MRR. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";
import { sqlStateOf } from "../../db/pg-errors.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M60 billing (Postgres)", () => {
  const financeId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const app = createApp();

  function call(path: string, userId: string, init: { method?: string; body?: unknown; key?: string } = {}): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": userId });
    if (init.body !== undefined) headers.set("content-type", "application/json");
    if (init.key !== undefined) headers.set("idempotency-key", init.key);
    return Promise.resolve(
      app.handle(new Request(`http://localhost${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })),
    );
  }

  // Per-run period and keys: the test database is not reset between runs, so every run uses fresh values.
  const RUN = crypto.randomUUID().slice(0, 8);
  const PERIOD = `${2040 + Math.floor(Math.random() * 50)}-${String(1 + Math.floor(Math.random() * 11)).padStart(2, "0")}`;
  const PERIOD_NEXT_YEAR = Number(PERIOD.slice(5)) === 12 ? Number(PERIOD.slice(0, 4)) + 1 : Number(PERIOD.slice(0, 4));
  const PERIOD_NEXT = `${PERIOD_NEXT_YEAR}-${String(Number(PERIOD.slice(5)) === 12 ? 1 : Number(PERIOD.slice(5)) + 1).padStart(2, "0")}`;

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(financeId), mk(operatorId), mk(supportId)]);
    await db.insert(platformRoleGrants).values([
      { userId: financeId, role: "platform_finance" },
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
    ]);
    // Seed the client account as the operator, since platform_client_account insert is operator-only.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, plan_code, country_code)
        values (${accountId}, 'coproperty', ${crypto.randomUUID()}, 'basic', 'CO')
      `);
    });
  });

  test("only platform_finance issues invoices", async () => {
    const body = { account_id: accountId, period: PERIOD };
    expect((await call("/v1/platform/finance/invoices", operatorId, { method: "POST", body, key: `op-${RUN}-000001` })).status).toBe(403);
    expect((await call("/v1/platform/finance/invoices", supportId, { method: "POST", body, key: `sp-${RUN}-000001` })).status).toBe(403);
  });

  test("a POST without Idempotency-Key is refused", async () => {
    const res = await call("/v1/platform/finance/invoices", financeId, { method: "POST", body: { account_id: accountId, period: PERIOD } });
    expect(res.status).toBe(400);
  });

  test("resident or card fields are refused with 422 (RN-4)", async () => {
    const res = await call("/v1/platform/finance/invoices", financeId, {
      method: "POST",
      body: { account_id: accountId, period: PERIOD, card_number: "4111111111111111" },
      key: `fin-${RUN}-resident`,
    });
    expect(res.status).toBe(422);
  });

  test("issues an invoice: 201, total = subtotal + tax, one line", async () => {
    const res = await call("/v1/platform/finance/invoices", financeId, {
      method: "POST",
      body: { account_id: accountId, period: PERIOD },
      key: `fin-${RUN}-issue-01`,
    });
    expect(res.status).toBe(201);
    const { invoice } = (await res.json()) as { invoice: { total_minor: number; subtotal_minor: number; tax_minor: number; number: string } };
    expect(invoice.total_minor).toBe(invoice.subtotal_minor + invoice.tax_minor);
    expect(invoice.number.startsWith(`GPH-${PERIOD.replace("-", "")}-`)).toBe(true);
  });

  test("a bigint total above 2^31 survives the API (#295)", async () => {
    const big = 2_147_483_648n + 123_456n; // above the old integer ceiling (~COP 21.4 million)
    // Previous year: PERIOD and PERIOD_NEXT share PERIOD's year (its month is 1-11), so this never collides with them.
    // The old "month 1 or 2" choice equalled PERIOD_NEXT when PERIOD's month was 01 (~1 run in 11).
    const period = `${Number(PERIOD.slice(0, 4)) - 1}-01`;
    const invoiceId = crypto.randomUUID();
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${financeId}, true)`);
      await tx.execute(sql`
        insert into platform_invoice
          (id, account_id, number, period, subtotal_minor, tax_minor, total_minor, currency, country_code, plan_code, idempotency_key, issued_by)
        values
          (${invoiceId}, ${accountId}, ${`GPH-BIGINT-${RUN}`}, ${period}, ${big.toString()}, 0, ${big.toString()}, 'COP', 'CO', 'basic', ${`bigint-${RUN}`}, ${financeId})
      `);
      await tx.execute(sql`
        insert into platform_invoice_line (invoice_id, description, amount_minor)
        values (${invoiceId}, 'Prueba bigint', ${big.toString()})
      `);
    });
    const list = (await (await call(`/v1/platform/finance/invoices?period=${period}`, financeId)).json()) as {
      invoices: { id: string; total_minor: number | string }[];
    };
    const invoice = list.invoices.find((i) => i.id === invoiceId);
    expect(invoice).toBeDefined();
    expect(BigInt(String(invoice?.total_minor))).toBe(big);
    const note = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoiceId, reason: "prueba de bigint en la nota" },
      key: `cn-${RUN}-bigint`,
    });
    expect(note.status).toBe(201);
    const noteBody = (await note.json()) as { credit_note: { amount_minor: number | string } };
    expect(BigInt(String(noteBody.credit_note.amount_minor))).toBe(big);
  });

  test("same key and same request replays the stored invoice without a second row", async () => {
    const res = await call("/v1/platform/finance/invoices", financeId, {
      method: "POST",
      body: { account_id: accountId, period: PERIOD },
      key: `fin-${RUN}-issue-01`,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { replayed: boolean };
    expect(body.replayed).toBe(true);
  });

  test("same key with another request is 409; a second invoice for the period is 409", async () => {
    const other = await call("/v1/platform/finance/invoices", financeId, {
      method: "POST",
      body: { account_id: accountId, period: PERIOD_NEXT },
      key: `fin-${RUN}-issue-01`,
    });
    expect(other.status).toBe(409);
    const dup = await call("/v1/platform/finance/invoices", financeId, {
      method: "POST",
      body: { account_id: accountId, period: PERIOD },
      key: `fin-${RUN}-issue-02`,
    });
    expect(dup.status).toBe(409);
  });

  test("invoices are immutable: UPDATE and DELETE raise for the owner too", async () => {
    const update = async () => {
      await db.execute(sql`update platform_invoice set total_minor = 1`);
    };
    const remove = async () => {
      await db.execute(sql`delete from platform_invoice`);
    };
    await expect(update()).rejects.toThrow();
    await expect(remove()).rejects.toThrow();
  });

  test("list is visible to finance, operator and compliance, not to support", async () => {
    expect((await call(`/v1/platform/finance/invoices?period=${PERIOD}`, operatorId)).status).toBe(200);
    expect((await call("/v1/platform/finance/invoices", financeId)).status).toBe(200);
    expect((await call("/v1/platform/finance/invoices", supportId)).status).toBe(403);
  });

  test("MRR sums the period by country and plan", async () => {
    const res = await call(`/v1/platform/finance/mrr?period=${PERIOD}`, operatorId);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { net_minor: number; breakdown: { country_code: string; plan_code: string; net_minor: number }[] };
    const co = body.breakdown.find((b) => b.country_code === "CO" && b.plan_code === "basic");
    expect(co).toBeDefined();
    expect(body.net_minor).toBeGreaterThan(0);
    expect((await call("/v1/platform/finance/mrr?period=2031-13", financeId)).status).toBe(400);
  });

  test("credit notes are partial and several per invoice, capped at the total, and leave the invoice unchanged", async () => {
    const list = (await (await call(`/v1/platform/finance/invoices?period=${PERIOD}`, financeId)).json()) as { invoices: { id: string; total_minor: number }[] };
    const invoice = list.invoices[0]!;
    expect((await call("/v1/platform/finance/credit-notes", financeId, { method: "POST", body: { invoice_id: invoice.id, reason: "corta" }, key: `cn-${RUN}-000001` })).status).toBe(422);
    const first = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoice.id, reason: "error de facturación en el plan", amount_minor: 1_000 },
      key: `cn-${RUN}-000002`,
    });
    expect(first.status).toBe(201);
    // A second note for the same invoice is allowed now (#400), but not above what is left.
    const above = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoice.id, reason: "segunda nota para la misma fatura", amount_minor: invoice.total_minor },
      key: `cn-${RUN}-000003`,
    });
    expect(above.status).toBe(422);
    expect(await above.json()).toMatchObject({ error: "credit_exceeds_invoice" });
    const second = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoice.id, reason: "segunda nota para la misma fatura", amount_minor: invoice.total_minor - 1_000 },
      key: `cn-${RUN}-000004`,
    });
    expect(second.status).toBe(201);
    const again = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoice.id, reason: "tercera nota para la misma fatura", amount_minor: 1 },
      key: `cn-${RUN}-000005`,
    });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: "already_credited" });
    const mrr = (await (await call(`/v1/platform/finance/mrr?period=${PERIOD}`, financeId)).json()) as { breakdown: { credited_minor: number }[] };
    // Two notes of one invoice must sum once, not repeat the invoice total per note.
    expect(mrr.breakdown.some((b) => b.credited_minor === invoice.total_minor)).toBe(true);
    expect(mrr.breakdown.every((b) => b.credited_minor <= invoice.total_minor)).toBe(true);
  });

  // The API pre-checks the remaining balance, but the cap that survives a race is the trigger, so exercise it
  // directly: a raw insert above the total must be refused by platform_credit_note_total_guard (23514).
  test("the total guard trigger refuses a note above the invoice total even bypassing the API", async () => {
    const issued = await call("/v1/platform/finance/invoices", financeId, {
      method: "POST",
      body: { account_id: accountId, period: PERIOD_NEXT },
      key: `cn-${RUN}-000101`,
    });
    expect(issued.status).toBe(201);
    const { invoice } = (await issued.json()) as { invoice: { id: string; total_minor: number } };

    // Same RLS context the API runs in (app.user_id + platform_finance grant); without it the guard's own
    // SELECT sees no invoice under FORCE RLS and raises 23503 instead.
    const over = await db
      .transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${financeId}, true)`);
        await tx.execute(sql`
          insert into platform_credit_note (invoice_id, amount_minor, reason, idempotency_key, issued_by)
          values (${invoice.id}, ${invoice.total_minor + 1}, ${"direct insert above the total"}, ${`cn-${RUN}-000102`}, ${financeId})
        `);
      })
      .catch((error: unknown) => error);
    expect(sqlStateOf(over)).toBe("23514");

    // Omitted amount still means the whole remaining balance (full reversal regression, #400).
    const full = await call("/v1/platform/finance/credit-notes", financeId, {
      method: "POST",
      body: { invoice_id: invoice.id, reason: "error de facturación en el plan" },
      key: `cn-${RUN}-000103`,
    });
    expect(full.status).toBe(201);
    expect(await full.json()).toMatchObject({
      credit_note: { invoice_id: invoice.id, amount_minor: invoice.total_minor },
      replayed: false,
    });
  });
});
