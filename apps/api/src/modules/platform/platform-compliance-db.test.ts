// platform_compliance reads the support-session log; platform_finance reads no tenant rows (PLAT-15).
// Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";
import { ownerInsertManagementCompanies, ownerInsertCoproperties } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

/** Every table with coproperty_id from 0020, plus the support-session log. Finance must read none of them. */
const TENANT_TABLES = [
  "access_audit_log", "approval", "approval_vote", "coefficient_value", "coefficient_version", "common_area",
  "coproperty_management", "event_store", "membership_invitation", "memberships", "obligation", "parcel", "person",
  "pqrs", "reservation", "sac_ticket", "security_incident", "unit", "unit_membership", "visitor_log", "work_task",
];

describe.skipIf(!enabled)("platform_compliance and platform_finance (Postgres)", () => {
  const financeId = crypto.randomUUID();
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

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Prueba L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(financeId), mk(complianceId), mk(operatorId)]);
    await db.insert(platformRoleGrants).values([
      { userId: financeId, role: "platform_finance" },
      { userId: complianceId, role: "platform_compliance" },
      { userId: operatorId, role: "platform_operator" },
    ]);
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Compliance L0 test" });
    await ownerInsertCoproperties({ id: coId, managementCompanyId: mcId, displayName: "Conjunto compliance", countryCode: "PE" });
    // The log is append-only and RLS-scoped: the insert must run as the operator who owns the row.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      // The insert policy also pins the row to the coproperty the transaction is scoped to (migration 0081).
      await tx.execute(sql`select set_config('app.coproperty_id', ${coId}, true)`);
      await tx.execute(sql`
        insert into platform_support_session (operator_user_id, coproperty_id, reason, started_at, expires_at)
        values (${operatorId}, ${coId}, 'Sesión registrada para revisión de cumplimiento', now(), now() + interval '1 hour')
      `);
    });
  });

  test("platform_compliance lists the support-session log with allowlisted fields only", async () => {
    const res = await call("/v1/platform/compliance/support-sessions?limit=10", complianceId);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { support_sessions: Record<string, string>[] };
    expect(body.support_sessions.length).toBeGreaterThanOrEqual(1);
    expect(Object.keys(body.support_sessions[0]!).sort()).toEqual(
      ["coproperty_id", "expires_at", "id", "operator_user_id", "reason", "started_at"].sort(),
    );
  });

  test("compliance rejects an invalid limit and other L0 roles get 403", async () => {
    expect((await call("/v1/platform/compliance/support-sessions?limit=0", complianceId)).status).toBe(400);
    expect((await call("/v1/platform/compliance/support-sessions", financeId)).status).toBe(403);
    expect((await call("/v1/platform/compliance/support-sessions", operatorId)).status).toBe(403);
  });

  test("platform_finance reads zero rows from every tenant table and from the support-session log", async () => {
    for (const table of [...TENANT_TABLES, "platform_support_session"]) {
      const count = await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${financeId}, true)`);
        await tx.execute(sql`set local role gestiaph_app`);
        const rows = await tx.execute(sql.raw(`select count(*)::int as n from "${table}"`));
        return Number((rows[0] as { n: number }).n);
      });
      expect({ table, count }).toEqual({ table, count: 0 });
    }
  });

  test("platform_compliance reads zero rows from tenant tables (no L1/L2 policy for compliance)", async () => {
    for (const table of TENANT_TABLES) {
      const count = await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${complianceId}, true)`);
        await tx.execute(sql`set local role gestiaph_app`);
        const rows = await tx.execute(sql.raw(`select count(*)::int as n from "${table}"`));
        return Number((rows[0] as { n: number }).n);
      });
      expect({ table, count }).toEqual({ table, count: 0 });
    }
  });
});
