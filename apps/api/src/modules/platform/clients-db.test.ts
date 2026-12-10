// M59 client accounts against Postgres: RBAC matrix, transitions, append-only history. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { managementCompanies, platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M59 client accounts (Postgres)", () => {
  const financeId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const complianceId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const mcRef = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const app = createApp();

  function call(path: string, userId?: string, init: { method?: string; body?: string } = {}): Promise<Response> {
    const headers = new Headers();
    if (userId) headers.set("x-dev-user-id", userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { ...init, headers })));
  }
  const post = (path: string, userId: string, body: unknown) =>
    call(path, userId, { method: "POST", body: JSON.stringify(body) });

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(financeId), mk(supportId), mk(complianceId), mk(operatorId)]);
    await db.insert(platformRoleGrants).values([
      { userId: financeId, role: "platform_finance" },
      { userId: supportId, role: "platform_support" },
      { userId: complianceId, role: "platform_compliance" },
      { userId: operatorId, role: "platform_operator" },
    ]);
    await db.insert(managementCompanies).values({ id: mcRef, legalName: "M59 clients test" });
    // Platform table: seed as the operator, so the insert policy (operator grant) applies.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`
        insert into platform_client_account (id, kind, ref_id, plan_code, country_code)
        values (${accountId}, 'management_company', ${mcRef}, 'pro', 'CO')
      `);
    });
  });

  test("every L0 role reads the list and one client", async () => {
    for (const id of [operatorId, supportId, financeId, complianceId]) {
      const list = await call("/v1/platform/clients?limit=10", id);
      expect(list.status).toBe(200);
      const body = (await list.json()) as { clients: Record<string, string>[] };
      expect(body.clients.some((c) => c.id === accountId)).toBe(true);
      expect((await call(`/v1/platform/clients/${accountId}`, id)).status).toBe(200);
    }
  });

  test("unknown client answers 404, malformed id too", async () => {
    expect((await call(`/v1/platform/clients/${crypto.randomUUID()}`, operatorId)).status).toBe(404);
    expect((await call("/v1/platform/clients/nope", operatorId)).status).toBe(404);
  });

  test("only the operator may suspend or reactivate", async () => {
    for (const id of [supportId, financeId, complianceId]) {
      const res = await post(`/v1/platform/clients/${accountId}/suspend`, id, { reason: "intento de cambio no autorizado" });
      expect(res.status).toBe(403);
    }
  });

  test("suspend needs a reason; a repeated suspend is 409 and writes no second history row", async () => {
    expect((await post(`/v1/platform/clients/${accountId}/suspend`, operatorId, { reason: "corta" })).status).toBe(422);

    const first = await post(`/v1/platform/clients/${accountId}/suspend`, operatorId, { reason: "inadimplencia acordada con la administradora" });
    expect(first.status).toBe(200);
    const again = await post(`/v1/platform/clients/${accountId}/suspend`, operatorId, { reason: "segundo intento de suspensión" });
    expect(again.status).toBe(409);

    const list = (await (await call("/v1/platform/clients?status=suspended", financeId)).json()) as { clients: { id: string }[] };
    expect(list.clients.some((c) => c.id === accountId)).toBe(true);
  });

  test("reactivate returns the account to active; reactivating an active one is 409", async () => {
    const back = await post(`/v1/platform/clients/${accountId}/reactivate`, operatorId, { reason: "pago recibido, se reactiva el servicio" });
    expect(back.status).toBe(200);
    expect((await post(`/v1/platform/clients/${accountId}/reactivate`, operatorId, { reason: "ya estaba activo, otra vez" })).status).toBe(409);
  });

  test("history rows are append-only and record actor and reason", async () => {
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      return tx.execute(sql`select from_status, to_status, actor_id, reason from platform_account_status_history where account_id = ${accountId} order by at`);
    });
    const list = rows as unknown as { from_status: string; to_status: string; actor_id: string }[];
    expect(list.map((r) => `${r.from_status}->${r.to_status}`)).toEqual(["active->suspended", "suspended->active"]);
    expect(list.every((r) => r.actor_id === operatorId)).toBe(true);

    // An UPDATE either raises (superuser: the trigger) or matches no row (owner under FORCE RLS, no UPDATE
    // policy). Both leave the stored history untouched, which is what the test checks.
    await db
      .transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
        await tx.execute(sql`update platform_account_status_history set reason = 'alterado a posteriori'`);
      })
      .catch(() => undefined);
    const kept = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      return tx.execute(sql`select reason from platform_account_status_history where account_id = ${accountId}`);
    });
    const reasons = (kept as unknown as { reason: string }[]).map((r) => r.reason);
    expect(reasons.includes("alterado a posteriori")).toBe(false);
  });
});
