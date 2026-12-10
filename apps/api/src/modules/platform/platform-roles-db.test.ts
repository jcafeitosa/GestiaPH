// L0 roles and support-session read policies (PLAT-15, PLAT-16) against Postgres. Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { enterOwnerTenantScope, enterUserContext } from "../../tenant/rls.ts";
import { coproperties, managementCompanies, platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("L0 roles and support read (Postgres)", () => {
  const financeId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const complianceId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const app = createApp();

  function call(path: string, userId?: string, init: { method?: string; body?: string } = {}): Promise<Response> {
    const headers = new Headers();
    if (userId) headers.set("x-dev-user-id", userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { ...init, headers })));
  }

  /** Support-session start is a POST; the guard runs before the body is read. */
  const startSession = (userId: string) =>
    call("/v1/platform/support-sessions", userId, { method: "POST", body: "{}" });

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
    await db.insert(managementCompanies).values({ id: mcId, legalName: "L0 roles test" });
    await db.insert(coproperties).values({ id: coId, managementCompanyId: mcId, displayName: "Conjunto L0", countryCode: "PE" });
  });

  test("platform_finance counts coproperties by country", async () => {
    const res = await call("/v1/platform/finance/coproperties?country_code=PE", financeId);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { coproperties: number };
    expect(body.coproperties).toBeGreaterThanOrEqual(1);
  });

  test("platform_finance gets 403 on the operator listing and on support sessions", async () => {
    expect((await call("/v1/platform/coproperties?country_code=PE", financeId)).status).toBe(403);
    expect((await startSession(financeId)).status).toBe(403);
  });

  test("platform_support cannot count finance data", async () => {
    expect((await call("/v1/platform/finance/coproperties?country_code=PE", supportId)).status).toBe(403);
  });

  test("platform_compliance can list coproperties but not start support sessions", async () => {
    expect((await call("/v1/platform/coproperties?country_code=PE", complianceId)).status).toBe(200);
    expect((await startSession(complianceId)).status).toBe(403);
  });

  test("finance grant alone cannot read tenant rows (no L1/L2 policy)", async () => {
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${financeId}, true)`);
      await tx.execute(sql`set local role gestiaph_app`);
      return tx.execute(sql`select count(*)::int as n from memberships`);
    });
    expect(Number((rows[0] as { n: number }).n)).toBe(0);
  });

  test("an active support session lets the operator read the coproperty's tenant rows", async () => {
    await db.transaction(async (tx) => {
      // The insert policy needs the operator as app.user_id; the owner also needs the coproperty scope.
      await enterUserContext(tx, operatorId);
      await enterOwnerTenantScope(tx, coId);
      await tx.execute(sql`
        insert into platform_support_session (operator_user_id, coproperty_id, reason, started_at, expires_at)
        values (${operatorId}, ${coId}, 'Revisión de soporte para prueba L0', now(), now() + interval '1 hour')
      `);
    });
    const count = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`set local role gestiaph_app`);
      const rows = await tx.execute(sql`select count(*)::int as n from coproperties where id = ${coId}`);
      return Number((rows[0] as { n: number }).n);
    });
    expect(count).toBe(1);
  });
});
