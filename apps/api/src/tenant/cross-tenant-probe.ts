// Reusable A→B probe harness (G-TENANT criterion 5). Not a test file: the suites that use it are *.test.ts files.
//
// A probe describes one table: how the owner seeds one row per coproperty, how a tenant-A INSERT carrying B's
// coproperty_id is built, which SET list the UPDATE probe uses, and how the fixtures are removed. defineProbeSuite
// registers, inside the caller's describe block, a beforeAll that seeds the probes for A and B, an afterAll that
// removes them, and four tests per probe: read isolation, INSERT refusal, UPDATE changes 0 rows, DELETE changes 0 rows.
//
// How to add a table (one probe file, one entry in the coverage list):
//   1. Add a Probe (table, parents, seedManagementCompany, insert, mutate, cleanup) to a probe file's PROBES array.
//   2. Add the table name to PROBED_TABLES in cross-tenant-probe-tables.ts.
//   3. Remove the table from GENERIC_COVERAGE_ALLOW in cross-tenant-rls.test.ts, if it was listed there.
//   4. In that probe file, call defineProbeSuite(PROBES, { tables: [...] }) inside a describe.skipIf(!DB_TESTS) block.
//      The tables list must equal the probes' tables, and each must be in PROBED_TABLES. Otherwise the file fails to load.
//
// State: every defineProbeSuite call creates its own ProbeScope (parent ids, link rows, seeded predicates). Nothing is
// module-level and mutable, so several probe files can run in one process without sharing fixtures. Fixture ids come
// from randomUUID, so two runs never reuse a row.
//
// Needs TEST_DATABASE_URL. Fixtures are written through ownerTx, so the suites also run as the non-superuser owner.
import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../db/client.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "./dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "./owner-write.ts";
import { PROBED_TABLES } from "./cross-tenant-probe-tables.ts";
import { RLS_APP_ROLE, enterTenantContext, enterUserContext, type DbTx } from "./rls.ts";

export const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
export const A = DEV_COPROPERTY_A;
export const B = DEV_COPROPERTY_B;
export const scopeA = { userId: DEV_USER_ALPHA, copropertyId: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };

// A second management company. It owns B's coproperty_management link, so A's management company has no legitimate
// read path to that row. The coproperty_management probe checks that A cannot write one either.
export const MC_OTHER = randomUUID();

const ROLLBACK = Symbol("rollback");

/** Runs fn as the app role under tenant A. The transaction always rolls back, so the suite leaves no writes behind. */
export async function asTenantA<T>(fn: (tx: DbTx) => Promise<T>): Promise<T> {
  try {
    return await db.transaction(async (tx) => {
      await enterUserContext(tx, DEV_USER_ALPHA);
      await enterTenantContext(tx, scopeA);
      const value = await fn(tx);
      throw Object.assign(new Error("rollback"), { value, [ROLLBACK]: true });
    });
  } catch (err) {
    const e = err as Error & { value?: T; [ROLLBACK]?: boolean };
    if (e[ROLLBACK]) return e.value as T;
    throw err;
  }
}

export type Attempt<T> = { ok: true; value: T } | { ok: false; error: unknown };

/** Like asTenantA, but a refusal is returned instead of thrown, so the caller can assert on it. */
export async function attempt<T>(fn: (tx: DbTx) => Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await asTenantA(fn) };
  } catch (error) {
    return { ok: false, error };
  }
}

/** Every table in public that has a coproperty_id column. */
export async function tenantTables(): Promise<string[]> {
  const rows = await db.execute<{ table_name: string }>(sql`
    select c.relname as table_name
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped)
     order by 1`);
  return rows.map((r) => r.table_name);
}

type Queryable = Pick<DbTx, "execute">;

export async function countWhere(q: Queryable, table: string, predicate: SQL): Promise<number> {
  const [row] = await q.execute<{ n: number }>(
    sql`select count(*)::int as n from ${sql.identifier(table)} where ${predicate}`,
  );
  return Number(row?.n ?? 0);
}

export function rowCount(result: unknown): number {
  return (result as unknown[]).length;
}

/**
 * Rows changed by an UPDATE or DELETE, from the driver's command result. Never use RETURNING for this: RETURNING also
 * needs the new row to pass the SELECT policy, so a WITH CHECK refusal can be hidden or a move can look like a miss.
 * A result without a count fails the test instead of passing as zero.
 */
export function affected(result: unknown): number {
  const count = (result as { count?: unknown } | null)?.count;
  if (typeof count !== "number") throw new Error("driver result has no affected-row count");
  return count;
}

/** Text of an error, including the driver's cause and code, for matching. */
function errorText(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = err.cause instanceof Error ? err.cause : undefined;
  const code = (err as { code?: unknown }).code ?? (cause as { code?: unknown } | undefined)?.code ?? "";
  return `${err.message} ${cause?.message ?? ""} ${String(code)}`;
}

/** The RLS WITH CHECK refusal (SQLSTATE 42501 with the policy message). */
export function isRlsRefusal(err: unknown): boolean {
  return /row-level security/i.test(errorText(err));
}

/** The GRANT refusal (SQLSTATE 42501, "permission denied for table ..."). */
export function isPermissionDenied(err: unknown): boolean {
  return /permission denied/i.test(errorText(err));
}

export type Privileges = { select: boolean; insert: boolean; update: boolean; delete: boolean };

export async function privilegesOf(table: string): Promise<Privileges> {
  const [row] = await db.execute<{ s: boolean; i: boolean; u: boolean; d: boolean }>(sql`
    select has_table_privilege(${RLS_APP_ROLE}, ${table}, 'SELECT') as s,
           has_table_privilege(${RLS_APP_ROLE}, ${table}, 'INSERT') as i,
           has_table_privilege(${RLS_APP_ROLE}, ${table}, 'UPDATE') as u,
           has_table_privilege(${RLS_APP_ROLE}, ${table}, 'DELETE') as d`);
  return { select: row?.s === true, insert: row?.i === true, update: row?.u === true, delete: row?.d === true };
}

/** Rows of a tenant table that belong to one coproperty, read through the owner with that scope. */
export async function ownerRowCount(copropertyId: string, table: string): Promise<number> {
  return ownerTx(copropertyId, (tx) => countWhere(tx, table, sql`true`));
}

/**
 * Creates the two coproperties and the second management company the probes need. Idempotent, so every suite can call
 * it in its own beforeAll.
 */
export async function ensureTenantFixtures(): Promise<void> {
  // Written through the owner helpers: the owner must set app.management_company_id / app.coproperty_id first, as
  // the RLS write policies on these tables require (see owner-write.ts).
  await ownerInsertManagementCompanies([
    { id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." },
    { id: MC_OTHER, legalName: "Administradora Otra (test)" },
  ]);
  await ownerInsertCoproperties([
    { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
    { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
  ]);
}

// ---------------------------------------------------------------------------------------------------------------------
// Probes
// ---------------------------------------------------------------------------------------------------------------------

/** Per-suite fixture state. Created by defineProbeSuite for each call, so two suites never see each other's ids. */
export type ProbeScope = {
  /** Parent and link ids, keyed by `${kind}|${copropertyId}`. */
  parents: Map<string, string>;
  /** Predicate of the seeded row, keyed by `${table}|${copropertyId}`. */
  seeded: Map<string, SQL>;
};

export function createProbeScope(): ProbeScope {
  return { parents: new Map(), seeded: new Map() };
}

export function setParent(scope: ProbeScope, kind: string, copropertyId: string, id: string): void {
  scope.parents.set(`${kind}|${copropertyId}`, id);
}

/** The id stored for a kind, or undefined when the owner seed did not create one (used by cleanup). */
export function findParent(scope: ProbeScope, kind: string, copropertyId: string): string | undefined {
  return scope.parents.get(`${kind}|${copropertyId}`);
}

export function parentOf(scope: ProbeScope, kind: string, copropertyId: string): string {
  const id = findParent(scope, kind, copropertyId);
  if (!id) throw new Error(`fixture parent ${kind} missing for coproperty ${copropertyId}`);
  return id;
}

export type InsertContext = {
  /** True for the attack: tenant A inserting with B's coproperty_id. */
  attack: boolean;
  managementCompanyId: string;
  /** The fixture state of the suite that runs the probe. Read parent ids from here. */
  scope: ProbeScope;
};

export type Probe = {
  table: string;
  /** Owner-side parent rows for one coproperty. Runs in the same owner transaction as the seed insert. */
  parents: (tx: DbTx, copropertyId: string, scope: ProbeScope) => Promise<void>;
  /** Management company the owner seed runs as. Only coproperty_management keys its write policy on it. */
  seedManagementCompany: (copropertyId: string) => string;
  /** Inserts one row for copropertyId and returns the predicate that selects exactly that row. */
  insert: (tx: DbTx, copropertyId: string, ctx: InsertContext) => Promise<SQL>;
  /** SET list for the UPDATE probe. */
  mutate: SQL;
  /** Removes the rows this probe created for one coproperty, through the owner with that coproperty's scope. */
  cleanup?: (tx: DbTx, copropertyId: string, scope: ProbeScope) => Promise<void>;
  /**
   * For tables whose policies key on app.user_id (platform_support_session): the user the owner-side seed, reads and
   * cleanup run as for one coproperty. Without it those owner operations set no app.user_id, and the policy hides the row.
   */
  ownerUserId?: (copropertyId: string) => string;
};

/** Owner transaction for one probe's seed, reads and cleanup: sets app.user_id when the probe declares one. */
export async function ownerTxFor<T>(probe: Probe, copropertyId: string, fn: (tx: DbTx) => Promise<T>): Promise<T> {
  const userId = probe.ownerUserId?.(copropertyId);
  return ownerTx(copropertyId, async (tx) => {
    if (userId) await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    return fn(tx);
  });
}

/** The id of the single row an INSERT ... RETURNING produced. */
export function firstId(rows: { id: string }[]): string {
  const id = rows[0]?.id;
  if (!id) throw new Error("insert returned no row");
  return id;
}

async function seedProbe(probe: Probe, copropertyId: string, scope: ProbeScope): Promise<void> {
  const managementCompanyId = probe.seedManagementCompany(copropertyId);
  const predicate = await ownerTxFor(probe, copropertyId, async (tx) => {
    // coproperty_management's owner write policy keys on app.management_company_id. The other probes ignore it.
    await tx.execute(sql`select set_config('app.management_company_id', ${managementCompanyId}, true)`);
    await probe.parents(tx, copropertyId, scope);
    return probe.insert(tx, copropertyId, { attack: false, managementCompanyId, scope });
  });
  scope.seeded.set(`${probe.table}|${copropertyId}`, predicate);
}

function seededPredicate(scope: ProbeScope, table: string, copropertyId: string): SQL {
  const predicate = scope.seeded.get(`${table}|${copropertyId}`);
  if (!predicate) throw new Error(`no seeded row for ${table} in ${copropertyId}`);
  return predicate;
}

function assertTablesMatch(probes: readonly Probe[], tables: readonly string[]): void {
  const declared = [...tables].sort().join(",");
  const probed = probes.map((p) => p.table).sort().join(",");
  if (declared !== probed) {
    throw new Error(`defineProbeSuite: declared tables [${declared}] differ from the probes [${probed}]`);
  }
  for (const table of tables) {
    if (!PROBED_TABLES.includes(table)) {
      throw new Error(`defineProbeSuite: ${table} is not in PROBED_TABLES (cross-tenant-probe-tables.ts)`);
    }
  }
}

export type ProbeSuiteOptions = {
  /** The tables this file's probes cover. Must equal the probes' tables and each must be in PROBED_TABLES. */
  tables: readonly string[];
};

/**
 * Registers the seed, the cleanup and the four A→B tests for each probe. Call it inside a describe block that is gated
 * with describe.skipIf(!DB_TESTS): this function does not open a describe of its own, so its beforeAll and afterAll
 * belong to the caller's block.
 */
export function defineProbeSuite(probes: readonly Probe[], opts: ProbeSuiteOptions): void {
  assertTablesMatch(probes, opts.tables);
  const scope = createProbeScope();

  beforeAll(async () => {
    await ensureTenantFixtures();
    for (const probe of probes) {
      for (const co of [A, B]) await seedProbe(probe, co, scope);
    }
  });

  afterAll(async () => {
    for (const co of [A, B]) {
      for (const probe of probes) {
        await ownerTxFor(probe, co, (tx) => probe.cleanup?.(tx, co, scope) ?? Promise.resolve());
      }
    }
  });

  for (const probe of probes) {
    describe(probe.table, () => {
      test("tenant A reads none of B's rows and sees its own", async () => {
        const privileges = await privilegesOf(probe.table);
        const predB = seededPredicate(scope, probe.table, B);
        if (!privileges.select) {
          const denied = await attempt((tx) => countWhere(tx, probe.table, predB));
          expect(denied.ok).toBe(false);
          if (!denied.ok) expect(isPermissionDenied(denied.error)).toBe(true);
          return;
        }
        expect(await asTenantA((tx) => countWhere(tx, probe.table, predB))).toBe(0);
        expect(await asTenantA((tx) => countWhere(tx, probe.table, sql`coproperty_id = ${B}::uuid`))).toBe(0);
        expect(await asTenantA((tx) => countWhere(tx, probe.table, seededPredicate(scope, probe.table, A)))).toBe(1);
      });

      test("an INSERT carrying B's coproperty_id is refused under tenant A", async () => {
        const privileges = await privilegesOf(probe.table);
        const result = await attempt((tx) =>
          probe.insert(tx, B, { attack: true, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, scope }),
        );
        if (!privileges.insert) {
          expect(result.ok).toBe(false);
          if (!result.ok) expect(isPermissionDenied(result.error)).toBe(true);
          return;
        }
        if (result.ok) {
          throw new Error(`${probe.table}: an INSERT carrying B's coproperty_id was accepted under tenant A`);
        }
        expect(isRlsRefusal(result.error)).toBe(true);
      });

      test("an UPDATE of B's row changes 0 rows under tenant A, and B's row is intact", async () => {
        const privileges = await privilegesOf(probe.table);
        const predB = seededPredicate(scope, probe.table, B);
        const update = await attempt((tx) =>
          tx.execute(sql`update ${sql.identifier(probe.table)} set ${probe.mutate} where ${predB}`),
        );
        // Table-level UPDATE may be missing while a column-level grant (has_table_privilege is false, but the SET list
        // is allowed) lets the statement run. Then RLS must still filter B's row: the statement succeeds with 0 rows.
        if (!update.ok) {
          expect(privileges.update).toBe(false);
          expect(isPermissionDenied(update.error)).toBe(true);
        } else {
          expect(affected(update.value)).toBe(0);
        }
        expect(await ownerTxFor(probe, B, (tx) => countWhere(tx, probe.table, predB))).toBe(1);
      });

      test("a DELETE of B's row removes 0 rows under tenant A, and B's row is intact", async () => {
        const privileges = await privilegesOf(probe.table);
        const predB = seededPredicate(scope, probe.table, B);
        const del = await attempt((tx) => tx.execute(sql`delete from ${sql.identifier(probe.table)} where ${predB}`));
        if (!privileges.delete) {
          expect(del.ok).toBe(false);
          if (!del.ok) expect(isPermissionDenied(del.error)).toBe(true);
        } else {
          expect(del.ok).toBe(true);
          if (del.ok) expect(affected(del.value)).toBe(0);
        }
        expect(await ownerTxFor(probe, B, (tx) => countWhere(tx, probe.table, predB))).toBe(1);
      });
    });
  }
}
