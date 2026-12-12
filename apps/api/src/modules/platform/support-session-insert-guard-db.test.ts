// The database refuses support sessions from anyone who is not platform staff, and for any coproperty
// other than the one the transaction is scoped to (migration 0081). Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);
const operatorId = `guard-op-${RUN}`;
const supportId = `guard-sup-${RUN}`;
const financeId = `guard-fin-${RUN}`;
const tenantUserId = `guard-tenant-${RUN}`;
const coA = crypto.randomUUID();
const coB = crypto.randomUUID();

/** Runs one insert as the runtime role, scoped to `scopeCo`, naming `targetCo` in the row. */
async function tryInsert(userId: string, scopeCo: string, targetCo: string): Promise<string> {
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
      await tx.execute(sql`select set_config('app.coproperty_id', ${scopeCo}, true)`);
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      await tx.execute(sql`
        insert into platform_support_session (operator_user_id, coproperty_id, reason, started_at, expires_at)
        values (${userId}, ${targetCo}, 'motivo de prueba guard', now(), now() + interval '1 hour')
      `);
    });
  } catch (err) {
    return String(err) + String((err as { cause?: unknown }).cause ?? "");
  }
  return "ok";
}

describe.skipIf(!enabled)("platform_support_session insert guard (DB)", () => {
  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Guard", email: `${id}@test.local`, emailVerified: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(operatorId), mk(supportId), mk(financeId), mk(tenantUserId)]);
    await db.insert(platformRoleGrants).values([
      { userId: operatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
      { userId: financeId, role: "platform_finance" },
    ]);
  });

  test("platform operator and support may start a session on the scoped coproperty", async () => {
    expect(await tryInsert(operatorId, coA, coA)).toBe("ok");
    expect(await tryInsert(supportId, coA, coA)).toBe("ok");
  });

  test("a tenant user with no platform role cannot write a session, even for their own scope", async () => {
    expect(await tryInsert(tenantUserId, coA, coA)).toMatch(/row-level security|violates/i);
  });

  test("another platform role (finance) cannot start a support session", async () => {
    expect(await tryInsert(financeId, coA, coA)).toMatch(/row-level security|violates/i);
  });

  test("a session naming a coproperty other than the scoped one is refused", async () => {
    expect(await tryInsert(operatorId, coA, coB)).toMatch(/row-level security|violates/i);
  });
});
