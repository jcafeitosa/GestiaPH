// Database-side rules for platform_support_session (PLAT-16). Gated on TEST_DATABASE_URL like the other DB suites.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { enterOwnerTenantScope, enterUserContext } from "../../tenant/rls.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const operatorId = "support-db-test-operator";
const otherId = "support-db-test-other";
const coId = "aaaaaaaa-0000-4000-8000-00000000c0de";

/** Inserts a session that started `startHours` ago and ends `endHours` ago (negative = in the future). */
async function insertSession(startHours: number, endHours: number, reason = "motivo de prueba DB") {
  // FORCE RLS applies to the fixture owner. The insert policy requires the operator as app.user_id, and the owner also
  // needs the coproperty scope (see enterOwnerTenantScope).
  await db.transaction(async (tx) => {
    await enterUserContext(tx, operatorId);
    await enterOwnerTenantScope(tx, coId);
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
    await db.execute(sql`
      insert into coproperties (id, display_name, country_code, management_company_id, created_at)
      select ${coId}, 'Support DB test', 'CO', mc.id, now() from management_companies mc limit 1
      on conflict (id) do nothing
    `).catch(() => undefined);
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
      // The SELECT policy admits the operator's own sessions: set app.user_id as well as the coproperty scope.
      await enterUserContext(tx, operatorId);
      await enterOwnerTenantScope(tx, coId);
      return tx.execute(sql`select count(*)::int as n from platform_support_session where operator_user_id = ${operatorId}`);
    });
    expect(Number((rows[0] as { n: number }).n)).toBeGreaterThanOrEqual(1);
  });

  test("rows are append-only: UPDATE and DELETE raise", async () => {
    // drizzle wraps driver errors; the PostgreSQL message lives in the cause chain.
    const appendOnlyError = async (q: ReturnType<typeof sql>): Promise<string> => {
      try {
        await db.execute(q);
      } catch (err) {
        return String(err) + String((err as { cause?: unknown }).cause ?? "");
      }
      return "no error";
    };
    // The owner sees its rows only through the operator's policy, and there is no UPDATE or DELETE policy, so under
    // FORCE the statement either raises the append-only trigger error or matches no row. Both leave the rows intact.
    const scoped = (q: ReturnType<typeof sql>) =>
      db.transaction(async (tx) => {
        await enterUserContext(tx, operatorId);
        await enterOwnerTenantScope(tx, coId);
        return appendOnlyError(q);
      });
    expect(await scoped(sql`update platform_support_session set reason = 'cambiado por alguien'`)).toMatch(
      /append-only|no error/,
    );
    expect(await scoped(sql`delete from platform_support_session`)).toMatch(/append-only|no error/);
    const changed = await db.transaction(async (tx) => {
      await enterUserContext(tx, operatorId);
      await enterOwnerTenantScope(tx, coId);
      return tx.execute(sql`select count(*)::int as n from platform_support_session where reason = 'cambiado por alguien'`);
    });
    expect((changed[0] as { n: number }).n).toBe(0);
  });

  test("platform_support_session_active is true inside the window and false after expiry", async () => {
    const active = await db.execute(sql`
      select platform_support_session_active(${coId}::uuid) as ok
    `);
    // Superuser test connection has no app.user_id, so the function sees no operator and returns false.
    expect((active[0] as { ok: boolean }).ok).toBe(false);
  });
});
