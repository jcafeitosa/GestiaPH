// G-TENANT criterion 5, platform_support_session: A→B checks inside ONE transaction that always rolls back.
//
// The table is append-only (a trigger refuses UPDATE and DELETE), so the probe harness cannot clean up after itself.
// Instead, everything here runs in one owner transaction: the owner writes two sessions (one per coproperty, each for
// its own operator), then the app role is entered inside savepoints and attacks the other coproperty. The outer
// transaction is rolled back at the end, so no session row survives, and no row is visible to other transactions.
// Needs TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { user } from "../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_USER_ALPHA } from "./dev-store.ts";
import { DB_TESTS } from "./cross-tenant-probe.ts";
import { RLS_APP_ROLE } from "./rls.ts";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const A = DEV_COPROPERTY_A;
const B = DEV_COPROPERTY_B;
const OTHER = "00000000-0000-4000-8000-0000000000b2";
const REASON = "cross-g4 support session";
const ROLLBACK = Symbol("rollback");

/** Runs fn as the app role with the given user and coproperty, inside a savepoint that is always undone. */
async function asApp<T>(
  tx: Tx,
  userId: string,
  coproperty: string,
  fn: (tx: Tx) => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; error: unknown }> {
  const sp = `sp_${randomUUID().replaceAll("-", "")}`;
  await tx.execute(sql.raw(`savepoint ${sp}`));
  try {
    await tx.execute(sql`set local role ${sql.identifier(RLS_APP_ROLE)}`);
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    await tx.execute(sql`select set_config('app.coproperty_id', ${coproperty}, true)`);
    const value = await fn(tx);
    return { ok: true, value };
  } catch (error) {
    return { ok: false, error };
  } finally {
    await tx.execute(sql.raw(`rollback to savepoint ${sp}`));
    await tx.execute(sql.raw(`release savepoint ${sp}`));
  }
}

function count(rows: unknown): number {
  return Number((rows as { n: number }[])[0]?.n ?? 0);
}

describe.skipIf(!DB_TESTS)("G-TENANT 5: platform_support_session is not readable or writable across coproperties", () => {
  test("tenant A's operator neither sees nor writes B's session; everything is rolled back", async () => {
    try {
      await db.transaction(async (tx) => {
        // Owner writes: an operator grant and a user row for each operator, then one session per coproperty.
        for (const id of [DEV_USER_ALPHA, OTHER]) {
          await tx
            .insert(user)
            .values({
              id,
              name: "cross-g4 operator",
              email: `${id}@test.local`,
              emailVerified: true,
              createdAt: new Date(),
              updatedAt: new Date(),
            })
            .onConflictDoNothing();
        }
        for (const userId of [DEV_USER_ALPHA, OTHER]) {
          await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
          await tx.execute(sql`
            insert into platform_role_grant (user_id, role) values (${userId}, 'platform_operator')
            on conflict do nothing`);
        }
        for (const [operator, co] of [
          [DEV_USER_ALPHA, A],
          [OTHER, B],
        ] as const) {
          await tx.execute(sql`select set_config('app.user_id', ${operator}, true)`);
          await tx.execute(sql`select set_config('app.coproperty_id', ${co}, true)`);
          await tx.execute(sql`
            insert into platform_support_session (id, operator_user_id, coproperty_id, reason, started_at, expires_at)
            values (${randomUUID()}::uuid, ${operator}, ${co}::uuid, ${REASON}, now(), now() + interval '1 hour')`);
        }

        // Reads as A's operator under A: only A's own session is visible, B's is not.
        const visibleB = await asApp(tx, DEV_USER_ALPHA, A, (t) =>
          t.execute(sql`select count(*)::int as n from platform_support_session where coproperty_id = ${B}::uuid`),
        );
        expect(visibleB.ok).toBe(true);
        if (visibleB.ok) expect(count(visibleB.value)).toBe(0);

        const ownA = await asApp(tx, DEV_USER_ALPHA, A, (t) =>
          t.execute(sql`select count(*)::int as n from platform_support_session where reason = ${REASON} and coproperty_id = ${A}::uuid`),
        );
        expect(ownA.ok).toBe(true);
        if (ownA.ok) expect(count(ownA.value)).toBe(1);

        // Reads of B's operator's rows under A: none, whatever the coproperty predicate says.
        const otherOperator = await asApp(tx, DEV_USER_ALPHA, A, (t) =>
          t.execute(sql`select count(*)::int as n from platform_support_session where operator_user_id = ${OTHER}`),
        );
        expect(otherOperator.ok).toBe(true);
        if (otherOperator.ok) expect(count(otherOperator.value)).toBe(0);

        // Writes under A: a session for B, even as A's own operator, must be refused.
        const insertB = await asApp(tx, DEV_USER_ALPHA, A, (t) =>
          t.execute(sql`
            insert into platform_support_session (id, operator_user_id, coproperty_id, reason, started_at, expires_at)
            values (${randomUUID()}::uuid, ${DEV_USER_ALPHA}, ${B}::uuid, ${REASON}, now(), now() + interval '1 hour')`),
        );
        expect(insertB.ok).toBe(false);

        throw ROLLBACK;
      });
    } catch (err) {
      if (err !== ROLLBACK) throw err;
    }
  });
});
