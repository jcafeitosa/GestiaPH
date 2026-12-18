// M61 sales against Postgres: RBAC matrix (T-4), won handoff (T-2), duplicate guard, outbox append-only. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);

describe.skipIf(!enabled)("M61 sales CRM (Postgres)", () => {
  const salesId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const financeId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const clientId = crypto.randomUUID();
  const proposalLeadId = crypto.randomUUID();
  const newLeadId = crypto.randomUUID();
  const app = createApp();

  function call(path: string, userId?: string, init: { method?: string; body?: string } = {}): Promise<Response> {
    const headers = new Headers();
    if (userId) headers.set("x-dev-user-id", userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { ...init, headers })));
  }
  const post = (path: string, userId: string, body: unknown) =>
    call(path, userId, { method: "POST", body: JSON.stringify(body) });
  const patch = (path: string, userId: string, body: unknown) =>
    call(path, userId, { method: "PATCH", body: JSON.stringify(body) });

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(salesId), mk(operatorId), mk(financeId), mk(supportId), mk(clientId)]);
    await db.insert(platformRoleGrants).values([
      { userId: salesId, role: "platform_sales" },
      { userId: operatorId, role: "platform_operator" },
      { userId: financeId, role: "platform_finance" },
      { userId: supportId, role: "platform_support" },
    ]);
    // Seed the lead in `proposal` as the sales user, so the insert policy applies.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${salesId}, true)`);
      await tx.execute(sql`
        insert into platform_lead (id, company_name, contact_name, contact_email, source, stage, owner_id, country_code)
        values (${proposalLeadId}, ${`Admin Prueba ${RUN}`}, 'Carlos Ruiz', ${`c.${RUN}@prueba.test`}, 'partner', 'proposal', ${salesId}, 'CO'),
               (${newLeadId}, ${`Admin Nueva ${RUN}`}, 'Ana Torres', ${`a.${RUN}@prueba.test`}, 'website', 'new', ${salesId}, 'CO')
      `);
    });
  });

  test("T-4: a client user and a support user cannot reach sales endpoints (403)", async () => {
    expect((await post("/v1/platform/sales/leads", clientId, { company_name: "X Co", contact_name: "Ana Ruiz", contact_email: "x@y.test", source: "other" })).status).toBe(403);
    expect((await call("/v1/platform/sales/pipeline", supportId)).status).toBe(403);
    expect((await patch(`/v1/platform/sales/leads/${newLeadId}/stage`, operatorId, { stage: "qualified" })).status).toBe(403);
  });

  test("sales creates a lead, duplicate is 409, lead without company is 422", async () => {
    const body = { company_name: `Nueva Admin ${RUN}`, contact_name: "Marta Díaz", contact_email: `m.${RUN}@prueba.test`, source: "event" };
    expect((await post("/v1/platform/sales/leads", salesId, body)).status).toBe(201);
    expect((await post("/v1/platform/sales/leads", salesId, body)).status).toBe(409);
    expect((await post("/v1/platform/sales/leads", salesId, { ...body, company_name: "" })).status).toBe(422);
  });

  test("T-1: invalid stage move is 409; valid move to qualified works", async () => {
    expect((await patch(`/v1/platform/sales/leads/${newLeadId}/stage`, salesId, { stage: "proposal" })).status).toBe(409);
    const ok = await patch(`/v1/platform/sales/leads/${newLeadId}/stage`, salesId, { stage: "qualified" });
    expect(ok.status).toBe(200);
  });

  test("pipeline is readable by sales, operator and finance, with masked contacts (T-5)", async () => {
    for (const id of [salesId, operatorId, financeId]) {
      const res = await call("/v1/platform/sales/pipeline", id);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).not.toContain(`c.${RUN}@prueba.test`);
      expect(text).toContain("stages");
    }
  });

  test("T-2: winning a lead in proposal creates a provisioning account and an outbox event", async () => {
    const res = await post(`/v1/platform/sales/leads/${proposalLeadId}/won`, salesId, { plan_code: "pro" });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { account: { id: string; status: string } };
    expect(body.account.status).toBe("provisioning");
    // The outbox is read as the operator (select policy), inside a transaction with the app user scope.
    const n = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      const events = await tx.execute(sql`
        select count(*)::int as n from platform_outbox_event
        where topic = 'platform.lead.won' and payload->>'account_id' = ${body.account.id}
      `);
      return (events as unknown as { n: number }[])[0]?.n;
    });
    expect(n).toBe(1);
  });

  test("winning again or winning a lead not in proposal is 409", async () => {
    expect((await post(`/v1/platform/sales/leads/${proposalLeadId}/won`, salesId, { plan_code: "pro" })).status).toBe(409);
    expect((await post(`/v1/platform/sales/leads/${newLeadId}/won`, salesId, { plan_code: "basic" })).status).toBe(409);
  });

  test("the outbox is append-only, even for the owner connection", async () => {
    // Since 0127 the only UPDATE policy on platform_outbox_event is for the relay login, so the owner
    // (which inherits gestiaph_app, not gestiaph_relay) has no row it may update; the row-level guard
    // still refuses any update a policy would let through. A real attempted change must not land.
    const rowsAsOperator = () =>
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
        return tx.execute<{ id: string; topic: string }>(sql`select id, topic from platform_outbox_event order by id`);
      });
    const before = await rowsAsOperator();
    expect(before.length).toBeGreaterThan(0);
    await db.execute(sql`update platform_outbox_event set topic = topic || '.tampered'`);
    expect(await rowsAsOperator()).toEqual(before);
  });
});
