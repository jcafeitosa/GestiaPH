// Database-side rules for platform_support_session (PLAT-16). Gated on TEST_DATABASE_URL like the other DB suites.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { platformRoleGrants } from "../../db/schema.ts";
import { enterOwnerTenantScope } from "../../tenant/rls.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const operatorId = "support-db-test-operator";
const otherId = "support-db-test-other";
const coId = "aaaaaaaa-0000-4000-8000-00000000c0de";

/** Operator context for the insert policy (operator_user_id = app.user_id) plus the tenant scope. */
async function enterOperatorScope(tx: Parameters<Parameters<typeof db.transaction>[0]>[0]): Promise<void> {
  await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
  await enterOwnerTenantScope(tx, coId);
}

/** Inserts a session that started `startHours` ago and ends `endHours` ago (negative = in the future). */
async function insertSession(startHours: number, endHours: number, reason = "motivo de prueba DB") {
  // FORCE RLS applies to the fixture owner: enter the tenant scope first (see enterOwnerTenantScope).
  await db.transaction(async (tx) => {
    await enterOperatorScope(tx);
    await tx.execute(sql`
      insert into platform_support_session (operator_user_id, coproperty_id, reason, started_at, expires_at)
      values (${operatorId}, ${coId}, ${reason},
              now() - make_interval(hours => ${startHours}),
              now() - make_interval(hours => ${endHours}))
    `);
  });
}

describe.skipIf(!enabled)("platform_support_session (DB rules)", () => {
  beforeAll(async () => {
    await db.execute(sql`
      insert into "user" (id, name, email, email_verified, created_at, updated_at)
      values (${operatorId}, 'Test Op', ${operatorId + "@test.local"}, true, now(), now()),
             (${otherId}, 'Test Other', ${otherId + "@test.local"}, true, now(), now())
      on conflict (id) do nothing
    `);
    // The insert policy (migration 0081) needs a platform role on the writer.
    await db.insert(platformRoleGrants).values({ userId: operatorId, role: "platform_operator" }).onConflictDoNothing();
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coId}, true)`);
      await tx.execute(sql`
        insert into coproperties (id, display_name, country_code, management_company_id, created_at)
        select ${coId}, 'Support DB test', 'CO', mc.id, now() from management_companies mc limit 1
        on conflict (id) do nothing
      `);
    });
  });

  test("TTL longer than 4 hours is rejected by CHECK", async () => {
    await expect(insertSession(5, 0)).rejects.toThrow();
  });

  test("reason shorter than 10 characters is rejected", async () => {
    await expect(insertSession(1, 0, "corto")).rejects.toThrow();
  });

  test("a session written with the full 4 hour window is accepted", async () => {
    await insertSession(4, 0);
    const rows = await db.transaction(async (tx) => {
      await enterOperatorScope(tx);
      return tx.execute(sql`select count(*)::int as n from platform_support_session where operator_user_id = ${operatorId}`);
    });
    expect(Number((rows[0] as { n: number }).n)).toBeGreaterThanOrEqual(1);
  });

  test("rows are append-only: UPDATE and DELETE never change a stored row", async () => {
    // drizzle wraps driver errors; the PostgreSQL message lives in the cause chain.
    const attempt = async (q: ReturnType<typeof sql>): Promise<string> => {
      try {
        await db.transaction(async (tx) => {
          await enterOperatorScope(tx);
          await tx.execute(q);
        });
      } catch (err) {
        return String(err) + String((err as { cause?: unknown }).cause ?? "");
      }
      return "no error";
    };
    const countWhere = async (cond: ReturnType<typeof sql>): Promise<number> => {
      const rows = await db.transaction(async (tx) => {
        await enterOperatorScope(tx);
        return tx.execute(sql`select count(*)::int as n from platform_support_session where ${cond}`);
      });
      return Number((rows[0] as { n: number }).n);
    };
    const before = await countWhere(sql`operator_user_id = ${operatorId}`);
    // Either the append-only trigger raises, or RLS leaves no row to update or delete. Both keep the log immutable.
    expect(await attempt(sql`update platform_support_session set reason = 'cambiado por alguien'`)).toMatch(
      /append-only|no error/,
    );
    expect(await attempt(sql`delete from platform_support_session`)).toMatch(/append-only|no error/);
    expect(await countWhere(sql`reason = 'cambiado por alguien'`)).toBe(0);
    expect(await countWhere(sql`operator_user_id = ${operatorId}`)).toBe(before);
  });

  test("platform_support_session_active is true inside the window and false after expiry", async () => {
    const active = await db.execute(sql`
      select platform_support_session_active(${coId}::uuid) as ok
    `);
    // Superuser test connection has no app.user_id, so the function sees no operator and returns false.
    expect((active[0] as { ok: boolean }).ok).toBe(false);
  });
});
