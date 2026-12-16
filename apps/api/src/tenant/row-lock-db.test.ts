// #286 against a real Postgres: the tenant locks are row locks on rows that FORCE RLS shows only to their tenant, so one
// tenant can neither block another nor reach its row. Sessions here are separate pooled connections, each in its own
// transaction as gestiaph_app (withTenantContext). Gated on TEST_DATABASE_URL; no skip logic beyond that.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { user } from "../db/auth-schema.ts";
import { db } from "../db/client.ts";
import { aiBudget, coproperties, platformRoleGrants, pqrs } from "../db/schema.ts";
import { Role } from "../auth/roles.ts";
import { resetOperationsFixtures, SEED_UNITS } from "../modules/operations/fixture-store.ts";
import { createPqrs, createReservation } from "../modules/operations/store.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "./dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "./owner-write.ts";
import { enterUserContext, withTenantContext, type DbTx } from "./rls.ts";
import { RowLockError, lockCopropertyRow, lockRow, type RowLockMode } from "./row-lock.ts";
import type { TenantContext } from "./types.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const WAIT_MS = 400;
const SETTLE_MS = 8000;

type Holder = { pid: number; release: () => void; done: Promise<void> };

describe.skipIf(!enabled)("#286 row locks: two sessions, two tenants (Postgres)", () => {
  const mc = crypto.randomUUID();
  const ctxOf = (copropertyId: string): TenantContext => ({
    userId: `lock-user-${crypto.randomUUID()}`,
    managementCompanyId: mc,
    copropertyId,
    roles: [Role.ADMIN_PH],
  });
  let A: TenantContext;
  let B: TenantContext;
  const holders: Holder[] = [];

  async function newTenant(): Promise<TenantContext> {
    const id = crypto.randomUUID();
    await ownerInsertCoproperties({ id, managementCompanyId: mc, displayName: "lock", countryCode: "CO" });
    return ctxOf(id);
  }

  /** Opens a tenant transaction that takes the lock, reports its backend pid and then holds the lock until released. */
  async function hold(ctx: TenantContext, mode: RowLockMode = "no key update"): Promise<Holder> {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let ready!: (pid: number) => void;
    const pidReady = new Promise<number>((resolve) => (ready = resolve));
    const done = withTenantContext(ctx, async (tx) => {
      await lockCopropertyRow(tx, ctx.copropertyId, mode);
      const rows = (await tx.execute(sql`select pg_backend_pid() as pid`)) as unknown as { pid: number }[];
      ready(Number(rows[0]?.pid));
      await gate;
    });
    const h = { pid: await pidReady, release, done };
    holders.push(h);
    return h;
  }

  /** True when `p` has not settled within WAIT_MS: the short window is only for proving that something is waiting. */
  const stillPending = (p: Promise<unknown>): Promise<boolean> =>
    Promise.race([
      p.then(
        () => false,
        () => false,
      ),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(true), WAIT_MS)),
    ]);

  /** True when `p` settles (resolved or rejected) within SETTLE_MS: generous, so a slow runner does not fail it. */
  const settles = (p: Promise<unknown>): Promise<boolean> =>
    Promise.race([
      p.then(
        () => true,
        () => true,
      ),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), SETTLE_MS)),
    ]);

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mc, legalName: "row lock test" });
    A = await newTenant();
    B = await newTenant();
  });

  afterAll(() => {
    for (const h of holders) h.release();
  });

  test("a session holding tenant A's row does not block tenant B, and holds no advisory lock", async () => {
    const holder = await hold(A);
    const b = withTenantContext(B, (tx) => lockCopropertyRow(tx, B.copropertyId));
    expect(await settles(b)).toBe(true);
    await b;
    const advisory = (await db.execute(
      sql`select count(*)::int as n from pg_locks where pid = ${holder.pid} and locktype = 'advisory'`,
    )) as unknown as { n: number }[];
    expect(advisory[0]?.n).toBe(0);
    holder.release();
    await holder.done;
  });

  test("tenant B cannot reach tenant A's row: the lock finds no row and returns at once (nothing to wait on)", async () => {
    const holder = await hold(A);
    const reach = withTenantContext(B, (tx) =>
      lockRow(tx, coproperties, coproperties.id, A.copropertyId, "foreign coproperty", "update"),
    );
    expect(await settles(reach)).toBe(true);
    await expect(reach).rejects.toBeInstanceOf(RowLockError);
    holder.release();
    await holder.done;
  });

  test("a platform operator, who can read every coproperty, still cannot lock another tenant's row", async () => {
    const operatorId = crypto.randomUUID();
    const now = new Date();
    await db.insert(user).values({ id: operatorId, name: "Operator", email: `${operatorId}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(platformRoleGrants).values({ userId: operatorId, role: "platform_operator" });
    const holder = await hold(A);
    const outcome = db.transaction(async (tx: DbTx) => {
      await enterUserContext(tx, operatorId);
      await tx.execute(sql`select set_config('app.coproperty_id', '00000000-0000-0000-0000-000000000000', true)`);
      const visible = await tx.select({ id: coproperties.id }).from(coproperties).where(eq(coproperties.id, A.copropertyId));
      let lockError: unknown = null;
      try {
        await lockRow(tx, coproperties, coproperties.id, A.copropertyId, "coproperty", "no key update");
      } catch (err) {
        lockError = err;
      }
      return { visible: visible.length, lockError };
    });
    expect(await settles(outcome)).toBe(true);
    const { visible, lockError } = await outcome;
    expect(visible).toBe(1); // the read policy shows the row...
    expect(lockError).toBeInstanceOf(RowLockError); // ...but only the tenant-isolation policy allows a row lock
    holder.release();
    await holder.done;
  });

  test("a second session of the same tenant waits for the holder and proceeds when it commits", async () => {
    const holder = await hold(A);
    const second = withTenantContext(A, (tx) => lockCopropertyRow(tx, A.copropertyId));
    expect(await stillPending(second)).toBe(true);
    holder.release();
    await holder.done;
    expect(await settles(second)).toBe(true);
    await second;
  });

  test("FOR NO KEY UPDATE does not stall inserts that reference the tenant row (FK key share); FOR UPDATE does", async () => {
    const t1 = await newTenant();
    const h1 = await hold(t1, "no key update");
    const insert1 = ownerTx(t1.copropertyId, (tx) => tx.insert(aiBudget).values({ copropertyId: t1.copropertyId, dailyTokenLimit: 1 }));
    expect(await settles(insert1)).toBe(true);
    await insert1;
    h1.release();
    await h1.done;

    const t2 = await newTenant();
    const h2 = await hold(t2, "update");
    const insert2 = ownerTx(t2.copropertyId, (tx) => tx.insert(aiBudget).values({ copropertyId: t2.copropertyId, dailyTokenLimit: 1 }));
    expect(await stillPending(insert2)).toBe(true);
    h2.release();
    await h2.done;
    await insert2;
  });

  test("guards (KEY SHARE) do not block each other nor a NO KEY UPDATE; an engagement (UPDATE) waits for them", async () => {
    const t = await newTenant();
    const g1 = await hold(t, "key share");
    const g2 = withTenantContext(t, (tx) => lockCopropertyRow(tx, t.copropertyId, "key share"));
    expect(await settles(g2)).toBe(true);
    const quota = withTenantContext(t, (tx) => lockCopropertyRow(tx, t.copropertyId, "no key update"));
    expect(await settles(quota)).toBe(true);
    const engage = withTenantContext(t, (tx) => lockCopropertyRow(tx, t.copropertyId, "update"));
    expect(await stillPending(engage)).toBe(true);
    g1.release();
    await g1.done;
    expect(await settles(engage)).toBe(true);
  });

  test("createPqrs of tenant A queues behind a session holding A's row, while tenant B radicates at once", async () => {
    const holder = await hold(A);
    const forA = createPqrs(A, "Prueba bloqueo A", "PQRS-PET", "M5");
    const forB = createPqrs(B, "Prueba bloqueo B", "PQRS-PET", "M5");
    expect(await settles(forB)).toBe(true);
    expect((await forB).radicado_number).toBeGreaterThanOrEqual(1);
    expect(await stillPending(forA)).toBe(true);
    holder.release();
    await holder.done;
    const created = await forA;
    expect(created.copropertyId).toBe(A.copropertyId);
    const rows = await withTenantContext(A, (tx) => tx.select({ n: pqrs.radicadoNumber }).from(pqrs).where(eq(pqrs.copropertyId, A.copropertyId)));
    expect(rows.map((r) => r.n)).toContain(created.radicado_number);
  });

  test("the #286 attack no longer works: tenant B holding the old advisory keys of tenant A does not stall A's PQRS or reservation", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const lockedP = new Promise<void>((resolve) => (locked = resolve));
    const attacker = withTenantContext(B, async (tx) => {
      for (const key of [`pqrs:${A.copropertyId}`, `reservation:${A.copropertyId}:area-bbq`, `reservation-unit:${A.copropertyId}:u1`]) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
      }
      locked();
      await gate;
    });
    await lockedP;
    const pqrsA = createPqrs(A, "Prueba ataque advisory", "PQRS-PET", "M5");
    expect(await settles(pqrsA)).toBe(true);
    await pqrsA;
    release();
    await attacker;
  });

  test("concurrent createPqrs of one tenant get distinct, consecutive radicado numbers", async () => {
    const t = await newTenant();
    const made = await Promise.all([1, 2, 3, 4, 5].map((i) => createPqrs(t, `Prueba concurrente ${i}`, "PQRS-PET", "M5")));
    const numbers = made.map((m) => m.radicado_number).sort((a, b) => a - b);
    expect(numbers).toEqual([1, 2, 3, 4, 5]);
  });
});

describe.skipIf(!enabled)("#286 reservations: the old advisory keys no longer stall another tenant (Postgres)", () => {
  const ctxFor = (copropertyId: string): TenantContext => ({
    userId: DEV_USER_ALPHA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId,
    roles: [Role.ADMIN_PH],
  });
  const D = 24 * 3_600_000;
  const slot = (days: number) => ({
    starts_at: new Date(Date.now() + days * D).toISOString(),
    ends_at: new Date(Date.now() + days * D + 2 * 3_600_000).toISOString(),
  });
  const settles = (p: Promise<unknown>) =>
    Promise.race([
      p.then(
        () => true,
        () => true,
      ),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), SETTLE_MS)),
    ]);

  beforeEach(resetOperationsFixtures);

  test("tenant B holding reservation:<A>:<area> and reservation-unit:<A>:<unit> does not stall createReservation of tenant A", async () => {
    const A = ctxFor(DEV_COPROPERTY_A);
    const B = ctxFor(DEV_COPROPERTY_B);
    const unit = SEED_UNITS["2001"];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const lockedP = new Promise<void>((resolve) => (locked = resolve));
    const attacker = withTenantContext(B, async (tx) => {
      for (const key of [`reservation:${A.copropertyId}:area-bbq`, `reservation-unit:${A.copropertyId}:${unit}`, `reservation-blackout:${A.copropertyId}:area-bbq`]) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
      }
      locked();
      await gate;
    });
    await lockedP;
    const booking = createReservation(A, { area_id: "area-bbq", unit_id: unit, ...slot(20), guest_count: 2 });
    expect(await settles(booking)).toBe(true);
    expect((await booking).ok).toBe(true);
    release();
    await attacker;
  });

  test("two createReservation of one tenant for one slot still serialize: exactly one wins", async () => {
    const A = ctxFor(DEV_COPROPERTY_A);
    const results = await Promise.all(
      [1, 2].map(() => createReservation(A, { area_id: "area-salon", unit_id: SEED_UNITS["2001"], ...slot(25), guest_count: 5 })),
    );
    expect(results.filter((r) => r.ok).length).toBe(1);
    expect(results.filter((r) => !r.ok && r.code === "overlap").length).toBe(1);
  });
});
