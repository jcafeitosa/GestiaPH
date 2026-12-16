// #286: the write lock of one coproperty is a row lock on its own coproperties row, not an advisory key that pg_locks
// shows to every role. Two writers of one coproperty serialize. Another coproperty cannot see that row (RLS), so it
// neither waits for it nor blocks it. Needs TEST_DATABASE_URL; the gestiaph_api suite also needs TEST_API_DATABASE_URL.
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL } from "bun";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { sqlStateOf } from "../../db/pg-errors.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { CopropertyNotFoundError } from "../directorio/service.ts";
import { ADMIN_USER, ensureTenants, expectDbRefusal, tenantCtx } from "./convivencia-fixtures.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";
import { lockCoproperty } from "../../tenant/coproperty-lock.ts";
import { changeWorkTaskStatus, createPqrs, createTaskFromPqrs } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const TEST_API_DATABASE_URL = process.env.TEST_API_DATABASE_URL ?? "";
const ctxA = tenantCtx(ADMIN_USER, DEV_COPROPERTY_A, ["admin_ph"]);
const ctxB = tenantCtx(ADMIN_USER, DEV_COPROPERTY_B, ["admin_ph"]);

beforeAll(async () => {
  if (!DB_TESTS) return;
  await ensureTenants();
});

/**
 * Opens a transaction of coproperty `copropertyId` that takes its lock and holds it until `release` is called. The
 * lock_timeout of the attempts below is a database-side bound, not a test sleep: while the holder is open, an attempt
 * always times out, so the outcome does not depend on timing.
 */
function holdCoproperty(ctx: TenantContext, copropertyId: string) {
  const acquired = Promise.withResolvers<void>();
  const gate = Promise.withResolvers<void>();
  const holder = withTenantContext(ctx, async (tx) => {
    await lockCoproperty(tx, copropertyId);
    acquired.resolve();
    await gate.promise;
  });
  return { isAcquired: acquired.promise, release: gate.resolve, holder };
}

function holdLockOfA() {
  return holdCoproperty(ctxA, DEV_COPROPERTY_A);
}

/**
 * Waits until some backend of the test database is blocked on a lock. Each iteration is one database round trip and the
 * loop is bounded, so a run that never blocks fails instead of hanging. No timer decides the outcome.
 */
async function untilBlockedOnLock(): Promise<void> {
  for (let attempt = 0; attempt < 10_000; attempt++) {
    const blocked = await db.execute(
      sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
    );
    if (blocked.length > 0) return;
  }
  throw new Error("no backend blocked on a lock");
}

/** An open order with an area window in coproperty A, created through the PQRS path (RN-10). */
async function openOrderInA(): Promise<string> {
  const startsAt = new Date(Date.now() + 10 * 24 * 3_600_000);
  const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);
  const pqrs = await createPqrs(ctxA, "Mantenimiento de la zona húmeda", "PQRS-QUE", "M11");
  const created = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high", areaId: "area-bbq", startsAt, endsAt });
  if (!created.ok) throw new Error(`setup failed: ${created.code}`);
  return created.task.id;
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

describe.skipIf(!DB_TESTS)("coproperty lock and task row lock order (#286)", () => {
  beforeEach(async () => {
    await resetOperationsFixtures();
  });

  test("changeWorkTaskStatus waits for the coproperty lock before it locks the task row", async () => {
    const taskId = await openOrderInA();
    const { isAcquired, release, holder } = holdLockOfA();
    await isAcquired;

    const attempt = changeWorkTaskStatus(ctxA, taskId, { status: "in_progress" }, "any");
    try {
      await untilBlockedOnLock();
      // The task row is still free: a NOWAIT lock on it succeeds. The attempt must not hold the row while it waits.
      await withTenantContext(ctxA, (tx) =>
        tx.execute(sql`select id from work_task where id = ${taskId} for update nowait`),
      );
    } finally {
      release();
      await holder;
    }
    expect((await attempt).ok).toBe(true);
  });

  test("a transaction that locks the coproperty and then a task row does not deadlock with changeWorkTaskStatus on that task", async () => {
    const taskId = await openOrderInA();
    const acquired = Promise.withResolvers<void>();
    const gate = Promise.withResolvers<void>();
    // The inverse of changeWorkTaskStatus's order: coproperty first, then the task row.
    const holder = withTenantContext(ctxA, async (tx) => {
      await lockCoproperty(tx, DEV_COPROPERTY_A);
      acquired.resolve();
      await gate.promise;
      await tx.execute(sql`select id from work_task where id = ${taskId} for update`);
    });
    await acquired.promise;

    const attempt = changeWorkTaskStatus(ctxA, taskId, { status: "in_progress" }, "any");
    try {
      await untilBlockedOnLock();
    } finally {
      gate.resolve();
      await holder;
    }
    expect((await attempt).ok).toBe(true);
  });
});

describe.skipIf(!DB_TESTS || !TEST_API_DATABASE_URL)("gestiaph_api under RLS (#286)", () => {
  test("with coproperty A in context, another coproperty's row is invisible and FOR UPDATE NOWAIT returns nothing", async () => {
    const { isAcquired, release, holder } = holdCoproperty(ctxB, DEV_COPROPERTY_B);
    await isAcquired;

    const api = new SQL({ url: TEST_API_DATABASE_URL, max: 1 });
    try {
      const outcome = await api.begin(async (tx) => {
        await tx.unsafe("select set_config('app.user_id', $1, true)", [ADMIN_USER]);
        await tx.unsafe("SET LOCAL ROLE gestiaph_app");
        await tx.unsafe("select set_config('app.coproperty_id', $1, true)", [DEV_COPROPERTY_A]);
        await tx.unsafe("select set_config('app.management_company_id', $1, true)", [DEV_MANAGEMENT_COMPANY_ID]);
        const visible = await tx.unsafe("select id from coproperties where id = $1", [DEV_COPROPERTY_B]);
        const locked = await tx.unsafe("select id from coproperties where id = $1 for update nowait", [DEV_COPROPERTY_B]);
        return { visible: visible.length, locked: locked.length };
      });
      expect(outcome).toEqual({ visible: 0, locked: 0 });
    } finally {
      await api.close();
      release();
      await holder;
    }
  });

  test("gestiaph_api has no direct read on coproperties: permission denied (42501), not a visible row", async () => {
    const api = new SQL({ url: TEST_API_DATABASE_URL, max: 1 });
    try {
      const outcome = await api.unsafe("select id from coproperties").then(
        (rows) => rows.length,
        (err: unknown) => sqlStateOf(err),
      );
      expect(outcome).toBe("42501");
    } finally {
      await api.close();
    }
  });
});
