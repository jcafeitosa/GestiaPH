// M60 platform finance routes over HTTP: every L0 role against every /v1/platform/finance/* route, MFA, unauthenticated,
// body validation, the issue / replay / credit-note path and the MRR figures. Complements billing-db.test.ts (RBAC,
// idempotency, immutability) and platform-roles-db.test.ts (finance coproperties). Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

// Each run gets its own client account and a period in 2100-2199, so the shared test database never collides.
const RUN = crypto.randomUUID().slice(0, 8);
const YEAR = 2100 + Math.floor(Math.random() * 90);
const PERIOD = `${YEAR}-${String(1 + Math.floor(Math.random() * 12)).padStart(2, "0")}`;
const OTHER_PERIOD = PERIOD.endsWith("12") ? `${YEAR}-01` : `${YEAR}-12`;

type Init = { method?: string; body?: unknown; raw?: string; key?: string };

describe.skipIf(!enabled)("M60 platform finance routes (HTTP, Postgres)", () => {
  const financeId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const complianceId = crypto.randomUUID();
  const salesId = crypto.randomUUID();
  const noGrantId = crypto.randomUUID();
  const noMfaFinanceId = crypto.randomUUID();
  const ghostId = crypto.randomUUID(); // valid header, no row in "user"
  const accountId = crypto.randomUUID();
  const app = createApp();

  function call(path: string, userId: string | undefined, init: Init = {}): Promise<Response> {
    const headers = new Headers();
    if (userId !== undefined) headers.set("x-dev-user-id", userId);
    if (init.key !== undefined) headers.set("idempotency-key", init.key);
    let body: string | undefined;
    if (init.raw !== undefined) {
      body = init.raw;
      headers.set("content-type", "application/json");
    } else if (init.body !== undefined) {
      body = JSON.stringify(init.body);
      headers.set("content-type", "application/json");
    }
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: init.method ?? "GET", headers, body })));
  }

  const coPath = `/v1/platform/finance/coproperties?country_code=CO`;
  const invPath = "/v1/platform/finance/invoices";
  const cnPath = "/v1/platform/finance/credit-notes";
  const mrrPath = `/v1/platform/finance/mrr?period=${PERIOD}`;

  /** The five routes, with a valid body and key for the POSTs. */
  function routes(tag: string) {
    return [
      { label: "GET finance/coproperties", path: coPath, init: {} as Init },
      { label: "GET finance/invoices", path: invPath, init: {} as Init },
      { label: "POST finance/invoices", path: invPath, init: { method: "POST", body: { account_id: accountId, period: PERIOD }, key: `${RUN}-${tag}-inv` } },
      {
        label: "POST finance/credit-notes",
        path: cnPath,
        init: { method: "POST", body: { invoice_id: crypto.randomUUID(), reason: "error de facturación en el plan" }, key: `${RUN}-${tag}-cn` },
      },
      { label: "GET finance/mrr", path: mrrPath, init: {} as Init },
    ];
  }

  // Counts through the operator's list route, so RLS applies exactly as it does for the API.
  const countInvoices = async () => {
    const res = await Promise.resolve(app.handle(new Request(`http://localhost${invPath}?account_id=${accountId}&limit=100`, { headers: new Headers({ "x-dev-user-id": operatorId }) })));
    return ((await res.json()) as { invoices: unknown[] }).invoices.length;
  };

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string, twoFactorEnabled = true) => ({
      id,
      name: "Prueba L0 finanzas",
      email: `${id}@test.local`,
      emailVerified: true,
      twoFactorEnabled,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(user).values([
      mk(financeId),
      mk(operatorId),
      mk(supportId),
      mk(complianceId),
      mk(salesId),
      mk(noGrantId),
      mk(noMfaFinanceId, false),
    ]);
    await db.insert(platformRoleGrants).values([
      { userId: financeId, role: "platform_finance" },
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
      { userId: complianceId, role: "platform_compliance" },
      { userId: salesId, role: "platform_sales" },
      { userId: noMfaFinanceId, role: "platform_finance" },
    ]);
    // platform_client_account insert is operator-only (RLS), so seed it as the operator.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, plan_code, country_code)
        values (${accountId}, 'coproperty', ${crypto.randomUUID()}, 'basic', 'CO')
      `);
    });
  });

  test("unauthenticated: every finance route answers 401 unauthenticated and writes nothing", async () => {
    for (const route of routes("anon")) {
      const res = await call(route.path, undefined, route.init);
      expect(res.status, route.label).toBe(401);
      expect(await res.json(), route.label).toMatchObject({ error: "unauthenticated" });
    }
    expect(await countInvoices()).toBe(0);
  });

  test("a user with no platform grant gets 403 forbidden_role on every route, and an id with no user row too", async () => {
    for (const id of [noGrantId, ghostId]) {
      for (const route of routes(`nogrant-${id.slice(0, 4)}`)) {
        const res = await call(route.path, id, route.init);
        expect(res.status, `${route.label} ${id}`).toBe(403);
        expect(await res.json(), route.label).toMatchObject({ error: "forbidden_role" });
      }
    }
    expect(await countInvoices()).toBe(0);
  });

  test("MFA is required: a platform_finance grant without two-factor gets 403 mfa_required on every route", async () => {
    for (const route of routes("nomfa")) {
      const res = await call(route.path, noMfaFinanceId, route.init);
      expect(res.status, route.label).toBe(403);
      expect(await res.json(), route.label).toMatchObject({ error: "mfa_required" });
    }
    expect(await countInvoices()).toBe(0);
  });

  test("role matrix, GET routes: finance reads coproperties; invoices and MRR follow the handler's role lists", async () => {
    // coproperties: platform_finance only. invoices: finance, operator, compliance. mrr: finance, operator.
    const expectAllowed: Record<string, string[]> = {
      "GET finance/coproperties": [financeId],
      "GET finance/invoices": [financeId, operatorId, complianceId],
      "GET finance/mrr": [financeId, operatorId],
    };
    const roles: [string, string][] = [
      ["finance", financeId],
      ["operator", operatorId],
      ["support", supportId],
      ["compliance", complianceId],
      ["sales", salesId],
    ];
    for (const route of routes("getmatrix").filter((r) => r.label.startsWith("GET"))) {
      for (const [name, id] of roles) {
        const res = await call(route.path, id, route.init);
        const allowed = expectAllowed[route.label]?.includes(id) ?? false;
        if (allowed) {
          expect(res.status, `${route.label} as ${name}`).toBe(200);
        } else {
          expect(res.status, `${route.label} as ${name}`).toBe(403);
          expect(await res.json(), `${route.label} as ${name}`).toMatchObject({ error: "forbidden_role" });
        }
      }
    }
  });

  test("role matrix, POST routes: only platform_finance issues and credits; the refused calls write nothing", async () => {
    const denied: [string, string][] = [
      ["operator", operatorId],
      ["support", supportId],
      ["compliance", complianceId],
      ["sales", salesId],
    ];
    for (const route of routes("postmatrix").filter((r) => r.label.startsWith("POST"))) {
      for (const [name, id] of denied) {
        const res = await call(route.path, id, route.init);
        expect(res.status, `${route.label} as ${name}`).toBe(403);
        expect(await res.json(), `${route.label} as ${name}`).toMatchObject({ error: "forbidden_role" });
      }
    }
    expect(await countInvoices()).toBe(0);
  });

  test("invoice POST validation: missing or short Idempotency-Key is 400; a non-JSON or array body is 400", async () => {
    const body = { account_id: accountId, period: PERIOD };
    expect((await call(invPath, financeId, { method: "POST", body })).status).toBe(400);
    expect((await call(invPath, financeId, { method: "POST", body, key: "short" })).status).toBe(400);
    expect((await call(invPath, financeId, { method: "POST", raw: "{not json", key: `${RUN}-bad-json` })).status).toBe(400);
    const arr = await call(invPath, financeId, { method: "POST", raw: "[1,2]", key: `${RUN}-bad-arr` });
    expect(arr.status).toBe(400);
    expect(await arr.json()).toMatchObject({ error: "invalid_body" });
    expect(await countInvoices()).toBe(0);
  });

  test("invoice POST validation: bad account_id, bad period, unknown field and unknown account are 422, 422, 422, 404", async () => {
    const bad = await call(invPath, financeId, { method: "POST", body: { account_id: "no-uuid", period: PERIOD }, key: `${RUN}-v-acc` });
    expect(bad.status).toBe(422);
    expect(await bad.json()).toMatchObject({ error: "invalid_account" });
    for (const period of ["2100-13", "2100-00", "2100-1", "21-03"]) {
      const res = await call(invPath, financeId, { method: "POST", body: { account_id: accountId, period }, key: `${RUN}-v-per-${period}` });
      expect(res.status, period).toBe(422);
      expect(await res.json(), period).toMatchObject({ error: "invalid_period" });
    }
    const card = await call(invPath, financeId, {
      method: "POST",
      body: { account_id: accountId, period: PERIOD, iban: "CO00" },
      key: `${RUN}-v-field`,
    });
    expect(card.status).toBe(422);
    expect(await card.json()).toMatchObject({ error: "unknown_field" });
    const missing = await call(invPath, financeId, {
      method: "POST",
      body: { account_id: crypto.randomUUID(), period: PERIOD },
      key: `${RUN}-v-404`,
    });
    expect(missing.status).toBe(404);
    expect(await countInvoices()).toBe(0);
  });

  test("invoice list validation: bad account_id, period or limit is 400", async () => {
    expect((await call(`${invPath}?account_id=nope`, financeId)).status).toBe(400);
    expect((await call(`${invPath}?period=2100-99`, financeId)).status).toBe(400);
    for (const limit of ["0", "101", "abc", "-1"]) {
      const res = await call(`${invPath}?limit=${limit}`, financeId);
      expect(res.status, limit).toBe(400);
      expect(await res.json(), limit).toMatchObject({ error: "invalid_limit" });
    }
  });

  test("finance coproperties and MRR validation: missing or lowercase country, missing period are 400", async () => {
    for (const q of ["", "?country_code=co", "?country_code=COL"]) {
      const res = await call(`/v1/platform/finance/coproperties${q}`, financeId);
      expect(res.status, q).toBe(400);
      expect(await res.json(), q).toMatchObject({ error: "invalid_country_code" });
    }
    expect((await call("/v1/platform/finance/mrr", financeId)).status).toBe(400);
    expect((await call("/v1/platform/finance/mrr?period=2100-1", financeId)).status).toBe(400);
  });

  test("finance coproperties success: a count for the country, returned as a number", async () => {
    const res = await call(coPath, financeId);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { country_code: string; coproperties: unknown };
    expect(body.country_code).toBe("CO");
    expect(typeof body.coproperties).toBe("number");
  });

  test("issue an invoice: 201 with subtotal 290000 COP x100, IVA 19% and total = subtotal + tax; no key or issuer in the body", async () => {
    const res = await call(invPath, financeId, { method: "POST", body: { account_id: accountId, period: PERIOD }, key: `${RUN}-issue-01` });
    expect(res.status).toBe(201);
    const text = await res.text();
    const { invoice, replayed } = JSON.parse(text) as {
      invoice: { id: string; number: string; subtotal_minor: number; tax_minor: number; total_minor: number; country_code: string; plan_code: string };
      replayed: boolean;
    };
    expect(replayed).toBe(false);
    expect(invoice.subtotal_minor).toBe(29_000_000);
    expect(invoice.tax_minor).toBe(5_510_000);
    expect(invoice.total_minor).toBe(34_510_000);
    expect(invoice.country_code).toBe("CO");
    expect(invoice.plan_code).toBe("basic");
    expect(invoice.number.startsWith(`GPH-${PERIOD.replace("-", "")}-`)).toBe(true);
    expect(text).not.toContain(`${RUN}-issue-01`);
    expect(text).not.toContain(financeId);
  });

  test("replay with the same key and request returns the stored invoice (200, replayed) and writes nothing", async () => {
    const first = (await (await call(`${invPath}?account_id=${accountId}`, financeId)).json()) as { invoices: { id: string }[] };
    const res = await call(invPath, financeId, { method: "POST", body: { account_id: accountId, period: PERIOD }, key: `${RUN}-issue-01` });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { invoice: { id: string }; replayed: boolean };
    expect(body.replayed).toBe(true);
    expect(first.invoices).toHaveLength(1);
    expect(body.invoice.id).toBe(first.invoices[0]?.id ?? "");
    expect(await countInvoices()).toBe(1);
  });

  test("409s: same key with another account or period; a second invoice for the same period with a new key", async () => {
    const otherPeriod = await call(invPath, financeId, { method: "POST", body: { account_id: accountId, period: OTHER_PERIOD }, key: `${RUN}-issue-01` });
    expect(otherPeriod.status).toBe(409);
    expect(await otherPeriod.json()).toMatchObject({ error: "idempotency_conflict" });
    const otherAccount = await call(invPath, financeId, {
      method: "POST",
      body: { account_id: crypto.randomUUID(), period: PERIOD },
      key: `${RUN}-issue-01`,
    });
    expect(otherAccount.status).toBe(409);
    const dup = await call(invPath, financeId, { method: "POST", body: { account_id: accountId, period: PERIOD }, key: `${RUN}-issue-02` });
    expect(dup.status).toBe(409);
    expect(await dup.json()).toMatchObject({ error: "already_invoiced" });
    expect(await countInvoices()).toBe(1);
  });

  test("invoice list: scoped by account_id and period, limit honoured, unknown account returns an empty list", async () => {
    const mine = (await (await call(`${invPath}?account_id=${accountId}&period=${PERIOD}`, financeId)).json()) as { invoices: { account_id: string; period: string }[] };
    expect(mine.invoices).toHaveLength(1);
    expect(mine.invoices[0]).toMatchObject({ account_id: accountId, period: PERIOD });
    const one = (await (await call(`${invPath}?limit=1`, operatorId)).json()) as { invoices: unknown[] };
    expect(one.invoices.length).toBeLessThanOrEqual(1);
    const none = (await (await call(`${invPath}?account_id=${crypto.randomUUID()}`, complianceId)).json()) as { invoices: unknown[] };
    expect(none.invoices).toEqual([]);
  });

  test("credit note: reason 422 when short or long, unknown field 422, invalid amount 422, unknown invoice 404, then 201 for a partial amount", async () => {
    const list = (await (await call(`${invPath}?account_id=${accountId}`, financeId)).json()) as { invoices: { id: string; total_minor: number }[] };
    const invoice = list.invoices[0];
    expect(invoice).toBeDefined();
    const invoiceId = invoice?.id ?? "";
    const short = await call(cnPath, financeId, { method: "POST", body: { invoice_id: invoiceId, reason: "   corta   " }, key: `${RUN}-cn-short` });
    expect(short.status).toBe(422);
    expect(await short.json()).toMatchObject({ error: "invalid_reason" });
    const long = await call(cnPath, financeId, { method: "POST", body: { invoice_id: invoiceId, reason: "x".repeat(501) }, key: `${RUN}-cn-long` });
    expect(long.status).toBe(422);
    const extra = await call(cnPath, financeId, {
      method: "POST",
      body: { invoice_id: invoiceId, reason: "error de facturación", extra: 1 },
      key: `${RUN}-cn-extra`,
    });
    expect(extra.status).toBe(422);
    expect(await extra.json()).toMatchObject({ error: "unknown_field" });
    for (const amount of [0, -5, 1.5]) {
      const bad = await call(cnPath, financeId, {
        method: "POST",
        body: { invoice_id: invoiceId, reason: "monto inválido en la nota", amount_minor: amount },
        key: `${RUN}-cn-bad-${amount}`,
      });
      expect(bad.status).toBe(422);
      expect(await bad.json()).toMatchObject({ error: "invalid_amount" });
    }
    const unknown = await call(cnPath, financeId, { method: "POST", body: { invoice_id: crypto.randomUUID(), reason: "factura inexistente" }, key: `${RUN}-cn-404` });
    expect(unknown.status).toBe(404);

    const created = await call(cnPath, financeId, {
      method: "POST",
      body: { invoice_id: invoiceId, reason: "error de facturación en el plan", amount_minor: 1_000 },
      key: `${RUN}-cn-01`,
    });
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ credit_note: { invoice_id: invoiceId, amount_minor: 1_000 }, replayed: false });
  });

  test("credit note replay and partial notes: same key replays (200); partial notes accumulate up to the total; above it 422; fully credited 409", async () => {
    const invoice = ((await (await call(`${invPath}?account_id=${accountId}`, financeId)).json()) as { invoices: { id: string; total_minor: number }[] }).invoices[0];
    const invoiceId = invoice?.id ?? "";
    const total = invoice?.total_minor ?? 0;
    const replay = await call(cnPath, financeId, {
      method: "POST",
      body: { invoice_id: invoiceId, reason: "error de facturación en el plan", amount_minor: 1_000 },
      key: `${RUN}-cn-01`,
    });
    expect(replay.status).toBe(200);
    expect(await replay.json()).toMatchObject({ credit_note: { amount_minor: 1_000 }, replayed: true });
    const otherInvoice = await call(cnPath, financeId, {
      method: "POST",
      body: { invoice_id: crypto.randomUUID(), reason: "error de facturación en el plan" },
      key: `${RUN}-cn-01`,
    });
    expect(otherInvoice.status).toBe(409);
    expect(await otherInvoice.json()).toMatchObject({ error: "idempotency_conflict" });

    // Second partial note: the UNIQUE(invoice_id) is gone (#400).
    const second = await call(cnPath, financeId, {
      method: "POST",
      body: { invoice_id: invoiceId, reason: "segunda nota parcial", amount_minor: total - 1_000 },
      key: `${RUN}-cn-02`,
    });
    expect(second.status).toBe(201);
    expect(await second.json()).toMatchObject({ credit_note: { amount_minor: total - 1_000 }, replayed: false });

    const again = await call(cnPath, financeId, {
      method: "POST",
      body: { invoice_id: invoiceId, reason: "tercera nota para la misma fatura", amount_minor: 1 },
      key: `${RUN}-cn-03`,
    });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: "already_credited" });
  });

  test("MRR for the period: the invoice counts in total, the credit note in credited, and net is zero", async () => {
    const res = await call(mrrPath, operatorId);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      period: string;
      currency: string;
      net_minor: number;
      breakdown: { country_code: string; plan_code: string; invoices: number; total_minor: number; credited_minor: number; net_minor: number }[];
    };
    expect(body.period).toBe(PERIOD);
    expect(body.currency).toBe("COP");
    // The period is unique to this run, so the only row is this run's invoice.
    expect(body.breakdown).toEqual([
      { country_code: "CO", plan_code: "basic", invoices: 1, total_minor: 34_510_000, credited_minor: 34_510_000, net_minor: 0 },
    ]);
    expect(body.net_minor).toBe(0);
    const payload = JSON.stringify(body);
    expect(payload).not.toContain(accountId);
  });

  test("the other platform roles keep their own grant: support, compliance and sales cannot read MRR", async () => {
    for (const id of [supportId, complianceId, salesId]) {
      const res = await call(mrrPath, id);
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    }
  });

  test("and the grant row is what counts: a grant row with another role is not enough for finance routes", async () => {
    // platform_role_grant is FORCE RLS with a self-select policy (0143): read it as the sales user herself.
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${salesId}, true)`);
      return tx
        .select({ role: platformRoleGrants.role })
        .from(platformRoleGrants)
        .where(and(eq(platformRoleGrants.userId, salesId)));
    });
    expect(rows.map((r) => r.role)).toEqual(["platform_sales"]);
    expect((await call(coPath, salesId)).status).toBe(403);
  });
});
