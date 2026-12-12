// M63 operations against Postgres: health shape (RN-3), incident owner and root cause (T-3), flag reason and version (T-2, T-4),
// global confirmation (C-1), append-only change log, and job retry only after a failure. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);

describe.skipIf(!enabled)("M63 operations (Postgres)", () => {
  const operatorId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const complianceId = crypto.randomUUID();
  const clientId = crypto.randomUUID();
  const tenantFlag = `ops.t${RUN}.tenant`;
  const globalFlag = `ops.t${RUN}.global`;
  const jobCode = "counts_refresh";
  const app = createApp();

  function call(path: string, userId?: string, init: { method?: string; body?: string } = {}): Promise<Response> {
    const headers = new Headers();
    if (userId) headers.set("x-dev-user-id", userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: init.method, body: init.body, headers })));
  }
  const post = (path: string, userId: string, body?: unknown) =>
    call(path, userId, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
  const patch = (path: string, userId: string, body: unknown) =>
    call(path, userId, { method: "PATCH", body: JSON.stringify(body) });

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(operatorId), mk(supportId), mk(complianceId), mk(clientId)]);
    await db.insert(platformRoleGrants).values([
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
      { userId: complianceId, role: "platform_compliance" },
    ]);
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        insert into platform_feature_flag (key, scope, value, owner_id)
        values (${tenantFlag}, 'tenant', 'off', ${operatorId}), (${globalFlag}, 'global', 'off', ${operatorId})
      `);
      await tx.execute(sql`
        insert into platform_job_run (job_code, status, requested_by) values (${jobCode}, 'failed', ${operatorId})
      `);
    });
  });

  test("health: every L0 role reads service states; the body has no payload fields (RN-3); clients get 403", async () => {
    for (const id of [operatorId, supportId, complianceId]) {
      const res = await call("/v1/platform/ops/health", id);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toContain("database");
      expect(text).not.toMatch(/payload|mqtt_message|resident/i);
    }
    expect((await call("/v1/platform/ops/health", clientId)).status).toBe(403);
  });

  test("T-3 / RN-1: an incident opens, and investigating needs an owner first", async () => {
    const opened = await post("/v1/platform/ops/incidents", supportId, { severity: "sev2", title: `Cola de salida lenta ${RUN}` });
    expect(opened.status).toBe(201);
    const id = ((await opened.json()) as { incident: { id: string } }).incident.id;
    expect((await patch(`/v1/platform/ops/incidents/${id}`, supportId, { status: "investigating" })).status).toBe(422);
    const moved = await patch(`/v1/platform/ops/incidents/${id}`, supportId, { status: "investigating", owner_id: operatorId });
    expect(moved.status).toBe(200);
    expect((await patch(`/v1/platform/ops/incidents/${id}`, supportId, { status: "resolved" })).status).toBe(422);
    const resolved = await patch(`/v1/platform/ops/incidents/${id}`, supportId, {
      status: "resolved",
      root_cause: "Pool de conexiones saturado tras un despliegue",
    });
    expect(resolved.status).toBe(200);
  });

  test("the incident timeline records the open, the owner and each status change", async () => {
    const n = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      const rows = await tx.execute(sql`
        select count(*)::int as n from platform_incident_event e
        join platform_incident i on i.id = e.incident_id where i.title = ${`Cola de salida lenta ${RUN}`}
      `);
      return (rows as unknown as { n: number }[])[0]?.n;
    });
    expect(n).toBe(4);
  });

  test("T-2: a flag change without reason is 422; the version must match (409 with current_version)", async () => {
    expect((await patch(`/v1/platform/ops/flags/${tenantFlag}`, operatorId, { value: "on", expected_version: 1 })).status).toBe(422);
    const ok = await patch(`/v1/platform/ops/flags/${tenantFlag}`, operatorId, {
      value: "on",
      reason: "Activar la ventana de mantenimiento del martes",
      expected_version: 1,
    });
    expect(ok.status).toBe(200);
    const stale = await patch(`/v1/platform/ops/flags/${tenantFlag}`, operatorId, {
      value: "off",
      reason: "Revertir el cambio del martes por prueba",
      expected_version: 1,
    });
    expect(stale.status).toBe(409);
    expect(((await stale.json()) as { current_version: number }).current_version).toBe(2);
  });

  test("T-4: support cannot change a flag (403)", async () => {
    const res = await patch(`/v1/platform/ops/flags/${tenantFlag}`, supportId, {
      value: "off",
      reason: "Intento de cambio desde soporte",
      expected_version: 2,
    });
    expect(res.status).toBe(403);
  });

  test("C-1: a global flag needs confirm_global equal to its key", async () => {
    const base = { value: "on", reason: "Activar el canal global de avisos", expected_version: 1 };
    expect((await patch(`/v1/platform/ops/flags/${globalFlag}`, operatorId, base)).status).toBe(422);
    expect((await patch(`/v1/platform/ops/flags/${globalFlag}`, operatorId, { ...base, confirm_global: "otra" })).status).toBe(422);
    expect((await patch(`/v1/platform/ops/flags/${globalFlag}`, operatorId, { ...base, confirm_global: globalFlag })).status).toBe(200);
  });

  test("the change log is append-only, even for the owner connection", async () => {
    let raised = false;
    try {
      await db.execute(sql`update platform_flag_change set reason = reason`);
    } catch {
      raised = true;
    }
    expect(raised).toBe(true);
  });

  test("jobs: a retry is allowed only after a failed run; then the queued run blocks another retry", async () => {
    // Seed a failed run as the latest of its job, so the test also holds on a DB reused between runs.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`insert into platform_job_run (job_code, status, requested_by) values (${jobCode}, 'failed', ${operatorId})`);
    });
    expect((await post(`/v1/platform/ops/jobs/${jobCode}/retry`, operatorId)).status).toBe(201);
    expect((await post(`/v1/platform/ops/jobs/${jobCode}/retry`, operatorId)).status).toBe(409);
    expect((await post("/v1/platform/ops/jobs/unknown_job/retry", operatorId)).status).toBe(404);
    expect((await post(`/v1/platform/ops/jobs/${jobCode}/retry`, supportId)).status).toBe(403);
  });
});
