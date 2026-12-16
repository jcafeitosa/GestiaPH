// #286: the write lock of one coproperty is a row lock on its own coproperties row, not an advisory key that pg_locks
// shows to every role. Two writers of one coproperty serialize. Another coproperty cannot see that row (RLS), so it
// neither waits for it nor blocks it. Needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B } from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { CopropertyNotFoundError } from "../directorio/service.ts";
import { ADMIN_USER, ensureTenants, expectDbRefusal, tenantCtx } from "./convivencia-fixtures.ts";
import { lockCoproperty } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxA = tenantCtx(ADMIN_USER, DEV_COPROPERTY_A, ["admin_ph"]);
const ctxB = tenantCtx(ADMIN_USER, DEV_COPROPERTY_B, ["admin_ph"]);

beforeAll(async () => {
  if (!DB_TESTS) return;
  await ensureTenants();
});

/**
 * Opens a transaction of coproperty A that takes its lock and holds it until `release` is called. The lock_timeout
 * of the attempts below is a database-side bound, not a test sleep: while the holder is open, an attempt always
 * times out, so the outcome does not depend on timing.
 */
function holdLockOfA() {
  const acquired = Promise.withResolvers<void>();
  const gate = Promise.withResolvers<void>();
  const holder = withTenantContext(ctxA, async (tx) => {
    await lockCoproperty(tx, DEV_COPROPERTY_A);
    acquired.resolve();
    await gate.promise;
  });
  return { isAcquired: acquired.promise, release: gate.resolve, holder };
}

describe.skipIf(!DB_TESTS)("coproperty write lock (#286)", () => {
  test("a second writer of the same coproperty is refused while the first holds the lock, and passes after it commits", async () => {
    const { isAcquired, release, holder } = holdLockOfA();
    await isAcquired;

    await expectDbRefusal(
      withTenantContext(ctxA, async (tx) => {
        await tx.execute(sql`set local lock_timeout = '1ms'`);
        await lockCoproperty(tx, DEV_COPROPERTY_A);
      }),
      /lock timeout/,
    );

    release();
    await holder;
    await withTenantContext(ctxA, (tx) => lockCoproperty(tx, DEV_COPROPERTY_A));
  });

  test("another coproperty cannot see the row, so it neither waits for nor blocks the lock", async () => {
    const { isAcquired, release, holder } = holdLockOfA();
    await isAcquired;

    await expect(
      withTenantContext(ctxB, async (tx) => {
        await tx.execute(sql`set local lock_timeout = '1ms'`);
        await lockCoproperty(tx, DEV_COPROPERTY_A);
      }),
    ).rejects.toBeInstanceOf(CopropertyNotFoundError);

    release();
    await holder;
  });

  test("a coproperty row that is not visible throws instead of taking no lock", async () => {
    await expect(withTenantContext(ctxA, (tx) => lockCoproperty(tx, randomUUID()))).rejects.toBeInstanceOf(
      CopropertyNotFoundError,
    );
  });
});
