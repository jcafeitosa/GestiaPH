// Contract conformance for the L0 ops, clients, finance, coproperty, compliance and support-session routes.
// Every success path is parsed with the route's zod schema from @gestiaph/contracts/platform-ops, and every write route
// gets one invalid body that must answer 4xx. Gated on TEST_DATABASE_URL like the other platform DB suites.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";
import {
  clientResponseSchema,
  clientsListResponseSchema,
  clientStatusBodySchema,
  clientStatusResponseSchema,
  complianceSupportSessionsResponseSchema,
  creditNoteBodySchema,
  creditNoteResponseSchema,
  financeCopropertiesResponseSchema,
  invoicesListResponseSchema,
  issueInvoiceBodySchema,
  issueInvoiceResponseSchema,
  mrrResponseSchema,
  moveIncidentBodySchema,
  moveIncidentResponseSchema,
  openIncidentBodySchema,
  openIncidentResponseSchema,
  platformCopropertiesResponseSchema,
  platformHealthSchema,
  retryJobResponseSchema,
  setFlagBodySchema,
  setFlagResponseSchema,
  startSupportSessionBodySchema,
  startSupportSessionResponseSchema,
} from "@gestiaph/contracts/platform-ops";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);
const PERIOD = "2030-01";

describe.skipIf(!enabled)("L0 ops, clients, finance and support contracts (Postgres)", () => {
  const operatorId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const financeId = crypto.randomUUID();
  const complianceId = crypto.randomUUID();
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const tenantFlag = `ops.c${RUN}.tenant`;
  const app = createApp();

  function call(
    path: string,
    userId: string,
    init: { method?: string; body?: unknown; raw?: string; key?: string } = {},
  ): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": userId });
    const hasBody = init.body !== undefined || init.raw !== undefined;
    if (hasBody) headers.set("content-type", "application/json");
    if (init.key !== undefined) headers.set("idempotency-key", init.key);
    const body = init.raw ?? (init.body === undefined ? undefined : JSON.stringify(init.body));
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: init.method ?? "GET", headers, body })));
  }
  const get = (path: string, userId: string) => call(path, userId);
  const post = (path: string, userId: string, body?: unknown, key?: string) =>
    call(path, userId, { method: "POST", body, key });
  const patch = (path: string, userId: string, body: unknown) => call(path, userId, { method: "PATCH", body });

  let incidentId = "";
  let invoiceId = "";

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({
      id,
      name: "Prueba L0 contrato",
      email: `${id}@test.local`,
      emailVerified: true,
      twoFactorEnabled: true,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(user).values([mk(operatorId), mk(supportId), mk(financeId), mk(complianceId)]);
    await db.insert(platformRoleGrants).values([
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
      { userId: financeId, role: "platform_finance" },
      { userId: complianceId, role: "platform_compliance" },
    ]);
    await ownerInsertManagementCompanies({ id: mcId, legalName: `Contrato L0 ${RUN}` });
    await ownerInsertCoproperties({ id: coId, managementCompanyId: mcId, displayName: `Conjunto contrato ${RUN}`, countryCode: "CO" });
    // Platform rows are written as the operator (insert policies). Seed the account and a failed job run for the retry.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, plan_code, country_code)
        values (${accountId}, 'coproperty', ${coId}, 'basic', 'CO')
      `);
      await tx.execute(sql`
        insert into platform_feature_flag (key, scope, value, owner_id) values (${tenantFlag}, 'tenant', 'off', ${operatorId})
      `);
      await tx.execute(sql`insert into platform_job_run (job_code, status, requested_by) values ('outbox_relay', 'failed', ${operatorId})`);
    });
  });

  test("GET /v1/platform/ops/health matches the health schema", async () => {
    const res = await get("/v1/platform/ops/health", operatorId);
    expect(res.status).toBe(200);
    platformHealthSchema.parse(await res.json());
  });

  test("POST /v1/platform/ops/incidents (201) and PATCH /v1/platform/ops/incidents/:id match their schemas", async () => {
    const fixture = { severity: "sev2", title: `Cola lenta contrato ${RUN}` };
    openIncidentBodySchema.parse(fixture);
    const opened = await post("/v1/platform/ops/incidents", supportId, fixture);
    expect(opened.status).toBe(201);
    const openedBody = openIncidentResponseSchema.parse(await opened.json());
    incidentId = openedBody.incident.id;

    const investigating = { status: "investigating", owner_id: operatorId };
    moveIncidentBodySchema.parse(investigating);
    const moved = await patch(`/v1/platform/ops/incidents/${incidentId}`, supportId, investigating);
    expect(moved.status).toBe(200);
    moveIncidentResponseSchema.parse(await moved.json());

    const resolved = { status: "resolved", root_cause: "Pool de conexiones saturado tras un despliegue" };
    moveIncidentBodySchema.parse(resolved);
    const done = await patch(`/v1/platform/ops/incidents/${incidentId}`, supportId, resolved);
    expect(done.status).toBe(200);
    moveIncidentResponseSchema.parse(await done.json());
  });

  test("PATCH /v1/platform/ops/flags/:key matches the flag schema", async () => {
    const fixture = { value: "on", reason: "Activar la ventana de mantenimiento del martes", expected_version: 1 };
    setFlagBodySchema.parse(fixture);
    const res = await patch(`/v1/platform/ops/flags/${tenantFlag}`, operatorId, fixture);
    expect(res.status).toBe(200);
    setFlagResponseSchema.parse(await res.json());
  });

  test("POST /v1/platform/ops/jobs/:code/retry (201, no body) matches the run schema", async () => {
    const res = await post("/v1/platform/ops/jobs/outbox_relay/retry", operatorId);
    expect(res.status).toBe(201);
    retryJobResponseSchema.parse(await res.json());
  });

  test("GET /v1/platform/clients and /clients/:id match the client schemas", async () => {
    const list = await get(`/v1/platform/clients?status=active&kind=coproperty&limit=5`, operatorId);
    expect(list.status).toBe(200);
    clientsListResponseSchema.parse(await list.json());
    const one = await get(`/v1/platform/clients/${accountId}`, operatorId);
    expect(one.status).toBe(200);
    clientResponseSchema.parse(await one.json());
  });

  test("POST suspend and reactivate match the status-change schema", async () => {
    const reason = { reason: "Suspensión de prueba del contrato L0" };
    clientStatusBodySchema.parse(reason);
    const suspended = await post(`/v1/platform/clients/${accountId}/suspend`, operatorId, reason);
    expect(suspended.status).toBe(200);
    clientStatusResponseSchema.parse(await suspended.json());
    const reactivated = await post(`/v1/platform/clients/${accountId}/reactivate`, operatorId, reason);
    expect(reactivated.status).toBe(200);
    clientStatusResponseSchema.parse(await reactivated.json());
  });

  test("GET coproperty listings match their schemas", async () => {
    const platform = await get("/v1/platform/coproperties?country_code=CO&limit=10", supportId);
    expect(platform.status).toBe(200);
    platformCopropertiesResponseSchema.parse(await platform.json());
    const finance = await get("/v1/platform/finance/coproperties?country_code=CO", financeId);
    expect(finance.status).toBe(200);
    financeCopropertiesResponseSchema.parse(await finance.json());
  });

  test("POST /v1/platform/finance/invoices (201) and GET invoices match their schemas", async () => {
    const key = `inv-${RUN}-000001`;
    const fixture = { account_id: accountId, period: PERIOD };
    issueInvoiceBodySchema.parse(fixture);
    const issued = await post("/v1/platform/finance/invoices", financeId, fixture, key);
    expect(issued.status).toBe(201);
    const body = issueInvoiceResponseSchema.parse(await issued.json());
    invoiceId = body.invoice.id;

    const list = await get(`/v1/platform/finance/invoices?account_id=${accountId}&period=${PERIOD}&limit=5`, operatorId);
    expect(list.status).toBe(200);
    invoicesListResponseSchema.parse(await list.json());
  });

  test("POST /v1/platform/finance/credit-notes (201) matches the credit-note schema", async () => {
    const fixture = { invoice_id: invoiceId, reason: "Nota de crédito de prueba del contrato" };
    creditNoteBodySchema.parse(fixture);
    const res = await post("/v1/platform/finance/credit-notes", financeId, fixture, `cn-${RUN}-000001`);
    expect(res.status).toBe(201);
    creditNoteResponseSchema.parse(await res.json());
  });

  test("GET /v1/platform/finance/mrr matches the MRR schema", async () => {
    const res = await get(`/v1/platform/finance/mrr?period=${PERIOD}`, financeId);
    expect(res.status).toBe(200);
    mrrResponseSchema.parse(await res.json());
  });

  test("POST /v1/platform/support-sessions (201) and GET compliance support-sessions match their schemas", async () => {
    const fixture = { coproperty_id: coId, reason: "Revisión de incidencia de contrato L0" };
    startSupportSessionBodySchema.parse(fixture);
    // Only platform_operator can read the coproperty row under RLS (coproperties_platform_operator_read), so the
    // success path runs as the operator. A platform_support caller gets 404 coproperty_not_found (see report).
    const started = await post("/v1/platform/support-sessions", operatorId, fixture);
    expect(started.status).toBe(201);
    startSupportSessionResponseSchema.parse(await started.json());

    const list = await get("/v1/platform/compliance/support-sessions?limit=5", complianceId);
    expect(list.status).toBe(200);
    complianceSupportSessionsResponseSchema.parse(await list.json());
  });

  test("every write route answers 4xx to an invalid body", async () => {
    const cases: Array<{ path: string; userId: string; method: string; body: unknown; key?: string }> = [
      { path: "/v1/platform/ops/incidents", userId: supportId, method: "POST", body: { severity: "sev9", title: "x" } },
      { path: `/v1/platform/ops/incidents/${incidentId}`, userId: supportId, method: "PATCH", body: { status: "open" } },
      { path: `/v1/platform/ops/flags/${tenantFlag}`, userId: operatorId, method: "PATCH", body: { value: "on", reason: "corto", expected_version: 1 } },
      { path: "/v1/platform/finance/invoices", userId: financeId, method: "POST", body: { account_id: accountId, period: "2030-13" }, key: `bad-${RUN}-000001` },
      { path: "/v1/platform/finance/credit-notes", userId: financeId, method: "POST", body: { invoice_id: invoiceId, reason: "corto", extra: 1 }, key: `bad-${RUN}-000002` },
      { path: `/v1/platform/clients/${accountId}/suspend`, userId: operatorId, method: "POST", body: { reason: "corto" } },
      { path: "/v1/platform/support-sessions", userId: supportId, method: "POST", body: { coproperty_id: "not-a-uuid", reason: "Motivo válido de prueba" } },
    ];
    for (const c of cases) {
      const res = await call(c.path, c.userId, { method: c.method, body: c.body, key: c.key });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    }
  });
});
