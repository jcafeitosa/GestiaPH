// M75 analytics core (migration 0103): tenant isolation and portfolio scope, run as the RLS role.
//
// Needs TEST_DATABASE_URL (migrations applied). Each run uses fresh UUIDs and a unique metric key, so suites can share
// a database. Portfolio reads go through analytics_portfolio_ids(), which returns only ACTIVE, not-ended links of the
// management company in app.management_company_id, and only when app.portfolio_scope = 'on' and app.coproperty_id is
// empty (CISO P1, 2026-12-11).
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, copropertyManagements, managementCompanies } from "../db/schema.ts";
import { enterUserContext, type DbTx } from "./rls.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "./owner-write.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

type Ctx = { copropertyId?: string; managementCompanyId?: string; portfolio?: boolean };

/** Runs fn as gestiaph_app with the given tenant GUCs, then rolls the transaction back. */
async function asApp<T>(ctx: Ctx, fn: (tx: DbTx) => Promise<T>): Promise<T> {
  class Rollback extends Error {}
  let result: T | undefined;
  try {
    await db.transaction(async (tx) => {
      await enterUserContext(tx, randomUUID());
      if (ctx.copropertyId !== undefined)
        await tx.execute(sql`select set_config('app.coproperty_id', ${ctx.copropertyId}, true)`);
      if (ctx.managementCompanyId !== undefined)
        await tx.execute(sql`select set_config('app.management_company_id', ${ctx.managementCompanyId}, true)`);
      if (ctx.portfolio !== undefined)
        await tx.execute(sql`select set_config('app.portfolio_scope', ${ctx.portfolio ? "on" : "off"}, true)`);
      result = await fn(tx);
      throw new Rollback();
    });
  } catch (err) {
    if (!(err instanceof Rollback)) throw err;
  }
  return result as T;
}

/** Each attempt is one transaction; a refused write aborts it, so the refusal is returned, not thrown. */
async function refused(ctx: Ctx, fn: (tx: DbTx) => Promise<unknown>): Promise<boolean> {
  try {
    await asApp(ctx, fn);
    return false;
  } catch {
    return true;
  }
}

async function countFacts(ctx: Ctx, metricKey: string): Promise<number> {
  return asApp(ctx, async (tx) => {
    const rows = await tx.execute<{ n: number }>(
      sql`select count(*)::int as n from analytics_fact_daily where metric_key = ${metricKey}`,
    );
    return Number(rows[0]?.n ?? 0);
  });
}

describe.skipIf(!DB_TESTS)("M75 analytics core: tenant isolation (migration 0103)", () => {
  const mcA = randomUUID();
  const mcB = randomUUID();
  const coA = randomUUID();
  const coB = randomUUID();
  const coSuspended = randomUUID();
  const coEnded = randomUUID();
  // A second ACTIVE coproperty of administradora A: visible to A's portfolio, never to a copropiedad session of A.
  const coC = randomUUID();
  const metric = `t75-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    await ownerInsertManagementCompanies([
      { id: mcA, legalName: "M75 test MC A" },
      { id: mcB, legalName: "M75 test MC B" },
    ]);
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcA, displayName: "M75 A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcB, displayName: "M75 B", countryCode: "CO" },
      { id: coSuspended, managementCompanyId: mcA, displayName: "M75 S", countryCode: "CO" },
      { id: coEnded, managementCompanyId: mcA, displayName: "M75 E", countryCode: "CO" },
      { id: coC, managementCompanyId: mcA, displayName: "M75 C", countryCode: "CO" },
    ]);
    await ownerTx(coC, (tx) =>
      tx.insert(copropertyManagements).values({ managementCompanyId: mcA, copropertyId: coC, status: "ACTIVE" }),
    );
    await ownerTx(coA, (tx) =>
      tx.insert(copropertyManagements).values({ managementCompanyId: mcA, copropertyId: coA, status: "ACTIVE" }),
    );
    await ownerTx(coB, (tx) =>
      tx.insert(copropertyManagements).values({ managementCompanyId: mcB, copropertyId: coB, status: "ACTIVE" }),
    );
    await ownerTx(coSuspended, (tx) =>
      tx.insert(copropertyManagements).values({ managementCompanyId: mcA, copropertyId: coSuspended, status: "SUSPENDED" }),
    );
    await ownerTx(coEnded, (tx) =>
      tx.insert(copropertyManagements).values({
        managementCompanyId: mcA,
        copropertyId: coEnded,
        status: "TERMINATED",
        endedAt: new Date("2026-12-01T00:00:00Z"),
      }),
    );
    for (const co of [coA, coB, coSuspended, coEnded, coC]) {
      await ownerTx(co, (tx) =>
        tx.execute(sql`
          insert into analytics_fact_daily (coproperty_id, metric_key, day, dim_key, value, n, source, def_version)
          values (${co}, ${metric}, '2026-12-10', 'all', 1, 1, 'event', 1)`),
      );
    }
  });

  test("a tenant session sees only its own rows", async () => {
    expect(await countFacts({ copropertyId: coA, managementCompanyId: mcA }, metric)).toBe(1);
    expect(await countFacts({ copropertyId: coB, managementCompanyId: mcB }, metric)).toBe(1);
  });

  test("with no tenant context the table is fail-closed (0 rows)", async () => {
    expect(await countFacts({}, metric)).toBe(0);
  });

  test("a tenant session cannot write rows of another coproperty", async () => {
    const refusedWrite = await refused({ copropertyId: coA, managementCompanyId: mcA }, (tx) =>
      tx.execute(sql`
        insert into analytics_fact_daily (coproperty_id, metric_key, day, dim_key, value, n, source, def_version)
        values (${coB}, ${metric}, '2026-12-10', 'cross', 1, 1, 'event', 1)`),
    );
    expect(refusedWrite).toBe(true);
  });

  test("portfolio scope returns only ACTIVE, not-ended links of the administradora", async () => {
    const seen = await asApp({ copropertyId: "", managementCompanyId: mcA, portfolio: true }, (tx) =>
      tx.execute<{ coproperty_id: string }>(
        sql`select distinct coproperty_id from analytics_fact_daily where metric_key = ${metric}`,
      ),
    );
    const ids = seen.map((r) => r.coproperty_id);
    expect([...ids].sort()).toEqual([coA, coC].sort());
    expect(ids).not.toContain(coB);
    expect(ids).not.toContain(coSuspended);
    expect(ids).not.toContain(coEnded);
  });

  test("portfolio scope is off without app.portfolio_scope = 'on'", async () => {
    expect(await countFacts({ copropertyId: "", managementCompanyId: mcA, portfolio: false }, metric)).toBe(0);
  });

  test("forged portfolio scope from a copropiedad session returns only its own row (CISO P1)", async () => {
    const seen = await asApp({ copropertyId: coA, managementCompanyId: mcA, portfolio: true }, (tx) =>
      tx.execute<{ coproperty_id: string }>(
        sql`select distinct coproperty_id from analytics_fact_daily where metric_key = ${metric}`,
      ),
    );
    // Without the copropiedad guard the function would return coA and coC, and coC would show here.
    expect(seen.map((r) => r.coproperty_id)).toEqual([coA]);
  });

  test("a portfolio session cannot write rows (no write policy outside the tenant)", async () => {
    const refusedWrite = await refused({ copropertyId: "", managementCompanyId: mcA, portfolio: true }, (tx) =>
      tx.execute(sql`
        insert into analytics_fact_daily (coproperty_id, metric_key, day, dim_key, value, n, source, def_version)
        values (${coA}, ${metric}, '2026-12-10', 'portfolio', 1, 1, 'event', 1)`),
    );
    expect(refusedWrite).toBe(true);
  });

  afterAll(async () => {
    // Analytics partitions: delete from each partition table seeded in beforeAll (metric is first-describe local).
    // For each coproperty, use ownerTx (sets app.coproperty_id GUC so RLS policies allow deletes).
    // The metric is unique per suite, shared across all coproperties in this suite.
    for (const co of [coA, coB, coSuspended, coEnded, coC]) {
      await ownerTx(co, async (tx) => {
        // Delete analytics tables (no metric_key, FK to coproperties)
        await tx.execute(sql`delete from analytics_applied_event where coproperty_id = ${co}`);
        await tx.execute(sql`delete from analytics_projector_dlq where coproperty_id = ${co}`);
        // Delete metric_key tables for this coproperty (metric is unique per suite)
        const metricTables = [
          "analytics_fact_daily",
          "analytics_fact_daily_default",
          "analytics_fact_daily_2026_12",
          "analytics_fact_daily_2027_01",
          "analytics_fact_daily_2027_02",
          "analytics_fact_daily_2027_03",
          "analytics_fact_daily_2027_04",
          "analytics_fact_daily_2027_05",
          "analytics_fact_daily_2027_06",
          "analytics_fact_daily_2027_07",
          "analytics_fact_daily_2027_08",
          "analytics_fact_daily_2027_09",
          "analytics_fact_daily_2027_10",
          "analytics_fact_daily_2027_11",
          "analytics_fact_daily_2027_12",
          "analytics_metric_latest",
          "analytics_coverage",
        ];
        for (const table of metricTables) {
          await tx.execute(sql`delete from ${sql.identifier(table)} where coproperty_id = ${co} and metric_key = ${metric}`);
        }
        // Delete coproperty_managements (FK to coproperties)
        await tx.delete(copropertyManagements).where(sql`coproperty_id = ${co}`);
      });
    }
    // Finally delete coproperties and management companies via ownerTx (FORCE RLS)
    for (const co of [coA, coB, coSuspended, coEnded, coC]) {
      await ownerTx(co, (tx) => tx.delete(coproperties).where(sql`id = ${co}`));
    }
    await ownerTx(coA, (tx) => tx.delete(managementCompanies).where(sql`id in (${mcA}, ${mcB})`));
  });
});

describe.skipIf(!DB_TESTS)("M75 analytics core: applied_event idempotency and partitions", () => {
  const co = randomUUID();
  const mc = randomUUID();
  const eventId = randomUUID();

  beforeAll(async () => {
    await ownerInsertManagementCompanies([{ id: mc, legalName: "M75 idempotency MC" }]);
    await ownerInsertCoproperties([{ id: co, managementCompanyId: mc, displayName: "M75 I", countryCode: "CO" }]);
  });

  test("the same (coproperty, projector, event_id) is applied once", async () => {
    const insert = (tx: DbTx) =>
      tx.execute(sql`
        insert into analytics_applied_event (coproperty_id, projector, event_id)
        values (${co}, 'p.test', ${eventId})
        on conflict do nothing`);
    await ownerTx(co, (tx) => insert(tx));
    await ownerTx(co, (tx) => insert(tx));
    const [row] = await ownerTx(co, (tx) =>
      tx.execute<{ n: number }>(
        sql`select count(*)::int as n from analytics_applied_event where coproperty_id = ${co} and event_id = ${eventId}`,
      ),
    );
    expect(Number(row?.n)).toBe(1);
  });

  test("the fact table has 14 partitions (monthly 2026-12..2027-12 plus default)", async () => {
    const [row] = await db.execute<{ n: number }>(sql`
      select count(*)::int as n from pg_inherits i
        join pg_class c on c.oid = i.inhparent
       where c.relname = 'analytics_fact_daily'`);
    expect(Number(row?.n)).toBe(14);
  });

  test("dim_key is constrained: uppercase or spaces are refused", async () => {
    const refusedWrite = await refused({ copropertyId: co, managementCompanyId: mc }, (tx) =>
      tx.execute(sql`
        insert into analytics_fact_daily (coproperty_id, metric_key, day, dim_key, value, n, source, def_version)
        values (${co}, 'bad', '2026-12-10', 'Bad Key', 1, 1, 'event', 1)`),
    );
    expect(refusedWrite).toBe(true);
  });

  afterAll(async () => {
    // Second suite: clean its own co/mc and applied_event rows.
    // Use ownerTx (sets app.coproperty_id GUC so RLS policies allow deletes).
    await ownerTx(co, async (tx) => {
      await tx.execute(sql`delete from analytics_applied_event where coproperty_id = ${co}`);
      await tx.execute(sql`delete from analytics_projector_dlq where coproperty_id = ${co}`);
      await tx.delete(copropertyManagements).where(sql`coproperty_id = ${co}`);
    });
    // Now delete coproperties and management companies using ownerTx (FORCE RLS)
    await ownerTx(co, (tx) => tx.delete(coproperties).where(sql`id = ${co}`));
    await ownerTx(co, (tx) => tx.delete(managementCompanies).where(sql`id = ${mc}`));
  });
});
