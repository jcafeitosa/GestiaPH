// G-TENANT security gate: tenant isolation checks for the whole schema.
//
// Sections 1-3 query a real Postgres (migrations applied) and are skipped without TEST_DATABASE_URL, like the other
// RLS suites. Section 4 reads source files only and runs everywhere.
//
// 1. Inventory: every public table with a coproperty_id column has RLS enabled and at least one policy. The table
//    list comes from information_schema, so a new tenant table is checked without editing this file.
// 2. Role: RLS_APP_ROLE is neither superuser nor BYPASSRLS. Either flag would make every policy a no-op.
// 3. Fail closed: as RLS_APP_ROLE, with no app.coproperty_id set, every tenant table returns 0 rows, even where the
//    owner connection sees rows, scoped to one coproperty. Unscoped, the owner sees none (FORCE, migration 0020).
// 4. Static guard (heuristic, see its section for the limits): source files that call the raw `db` client and also
//    import a tenant table must be in ALLOWLIST (justified) or KNOWN_GAPS (open findings, warned, not silenced).
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { resetApprovalFixtures } from "../modules/governance/store.ts";
import { resetOperationsFixtures } from "../modules/operations/store.ts";
import { DEV_COPROPERTY_A, DEV_USER_ALPHA } from "./dev-store.ts";
import { NO_RLS_TENANT_TABLES } from "./no-rls-tables.ts";
import { RLS_APP_ROLE, enterOwnerTenantScope, enterUserContext, type DbTx } from "./rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

// Tables that must hold rows in the fixtures, so the fail-closed check cannot pass vacuously.
const FIXTURE_TABLES = ["pqrs", "reservation", "approval"] as const;


type InventoryRow = { table_name: string; rls_enabled: boolean; policy_count: number };

describe.skipIf(!DB_TESTS)("G-TENANT 1: every table with coproperty_id has RLS and a policy", () => {
  test("inventory is non-empty and includes the fixture tables", async () => {
    const rows = await tenantTableInventory();
    const names = rows.map((r) => r.table_name);
    expect(names.length).toBeGreaterThan(0);
    for (const table of FIXTURE_TABLES) expect(names).toContain(table);
  });

  test("each tenant table has FORCE ROW LEVEL SECURITY (the owner is subject to the policies)", async () => {
    const rows = await db.execute<{ table_name: string; forced: boolean }>(sql`
      select c.relname as table_name, c.relforcerowsecurity as forced
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
         and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped)`);
    const unforced = rows
      .filter((r) => r.forced !== true && !(r.table_name in NO_RLS_TENANT_TABLES))
      .map((r) => r.table_name);
    if (unforced.length > 0) throw new Error(`tenant tables without FORCE ROW LEVEL SECURITY: ${unforced.join(", ")}`);
    expect(rows.length).toBeGreaterThan(0);
  });

  test("each tenant table has relrowsecurity = true and at least one policy", async () => {
    const rows = await tenantTableInventory();
    const offenders = rows
      .filter((r) => r.rls_enabled !== true || r.policy_count < 1)
      .map((r) => `${r.table_name} (rls_enabled=${r.rls_enabled}, policies=${r.policy_count})`);
    if (offenders.length > 0) {
      throw new Error(`tenant tables without RLS or without a policy: ${offenders.join("; ")}`);
    }
  });

  test("tables exempt from RLS (NO_RLS_TENANT_TABLES) exist, have RLS off and no policy", async () => {
    for (const table of Object.keys(NO_RLS_TENANT_TABLES)) {
      const [row] = await db.execute<{ rls: boolean; policies: number }>(sql`
        select c.relrowsecurity as rls,
               (select count(*)::int from pg_policies p
                 where p.schemaname = 'public' and p.tablename = c.relname) as policies
          from pg_class c
          join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind = 'r' and c.relname = ${table}`);
      expect(row, `${table} is listed in NO_RLS_TENANT_TABLES but does not exist`).toBeDefined();
      expect(row?.rls, `${table} has RLS enabled; remove it from NO_RLS_TENANT_TABLES`).toBe(false);
      expect(row?.policies, `${table} has a policy; remove it from NO_RLS_TENANT_TABLES`).toBe(0);
    }
  });
});

describe.skipIf(!DB_TESTS)("G-TENANT 2: the RLS application role cannot bypass policies", () => {
  test(`${RLS_APP_ROLE} has rolsuper = false and rolbypassrls = false`, async () => {
    const [role] = await db.execute<{ rolsuper: boolean; rolbypassrls: boolean }>(
      sql`select rolsuper, rolbypassrls from pg_roles where rolname = ${RLS_APP_ROLE}`,
    );
    expect(role).toBeDefined();
    expect(role?.rolsuper).toBe(false);
    expect(role?.rolbypassrls).toBe(false);
  });
});

describe.skipIf(!DB_TESTS)("G-TENANT 3: without tenant context, the RLS role reads zero rows", () => {
  beforeAll(async () => {
    await resetOperationsFixtures();
    await resetApprovalFixtures();
  });

  afterAll(async () => {
    await resetOperationsFixtures();
    await resetApprovalFixtures();
  });

  test("owner sees fixture rows; RLS role without app.coproperty_id sees none, in every tenant table", async () => {
    const tables = (await tenantTableInventory()).map((r) => r.table_name);

    // Owner connection, scoped to DEV_COPROPERTY_A (no SET ROLE). Tables are FORCE RLS (migration 0020), so the owner
    // sees only that coproperty, through the same policies as the app role.
    const ownerCounts = new Map<string, number>();
    for (const table of tables) {
      ownerCounts.set(
        table,
        await db.transaction(async (tx) => {
          await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
          return countRows(tx, table);
        }),
      );
    }

    // FORCE fail closed for the owner too: an unscoped owner statement sees no rows in any tenant table. A superuser
    // bypasses RLS even when FORCE is set, and dev and CI connect as the superuser (compose.yaml, ci.yml), so there the
    // check cannot hold. It runs wherever the connection role is not a superuser, and the forced flag is checked above.
    const [conn] = await db.execute<{ rolsuper: boolean }>(
      sql`select rolsuper from pg_roles where rolname = current_user`,
    );
    if (conn?.rolsuper === true) {
      console.warn("[G-TENANT] connection role is a superuser: FORCE RLS does not apply to it, unscoped check skipped");
    } else {
      const unscopedOwner = new Map<string, number>();
      for (const table of tables) unscopedOwner.set(table, await countRows(db, table));
      const ownerLeaks = tables.filter((table) => (unscopedOwner.get(table) ?? 0) !== 0);
      if (ownerLeaks.length > 0) {
        throw new Error(`rows visible to the owner without tenant scope (FORCE RLS missing): ${ownerLeaks.join(", ")}`);
      }
    }

    // RLS role: user id set, app.coproperty_id left unset (both transaction-local). One transaction per table,
    // so a permission error on one table does not abort the next count.
    const [state] = await db.transaction(async (tx) => {
      await enterUserContext(tx, DEV_USER_ALPHA);
      return tx.execute<{ current_role: string; coproperty: string | null }>(
        sql`select current_user as current_role, nullif(current_setting('app.coproperty_id', true), '') as coproperty`,
      );
    });
    expect(state?.current_role).toBe(RLS_APP_ROLE);
    expect(state?.coproperty).toBeNull();

    // A table the app role cannot SELECT at all also returns no rows to it. That is fail closed too, so it is
    // counted as 0 and listed in the output, not failed.
    const appCounts = new Map<string, number>();
    const deniedTables: string[] = [];
    for (const table of tables) {
      try {
        appCounts.set(
          table,
          await db.transaction(async (tx) => {
            await enterUserContext(tx, DEV_USER_ALPHA);
            return countRows(tx, table);
          }),
        );
      } catch (err) {
        if (!isPermissionDenied(err)) throw err;
        appCounts.set(table, 0);
        deniedTables.push(table);
      }
    }
    if (deniedTables.length > 0) {
      console.info(`[G-TENANT] ${RLS_APP_ROLE} has no SELECT grant on: ${deniedTables.join(", ")}`);
    }

    for (const table of FIXTURE_TABLES) {
      expect(ownerCounts.get(table) ?? 0).toBeGreaterThan(0);
    }

    const leaks = tables
      .filter((table) => (appCounts.get(table) ?? 0) !== 0)
      .map((table) => `${table} (app=${appCounts.get(table)}, owner=${ownerCounts.get(table)})`);
    if (leaks.length > 0) {
      throw new Error(`rows visible to ${RLS_APP_ROLE} without tenant context: ${leaks.join("; ")}`);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// 4. Static guard.
//
// Heuristic, file-level, regex based. It does NOT parse TypeScript, so it can miss:
//   - access through another name for the client (`import { db as x }`, a re-export, a wrapper module);
//   - access through a client variable created elsewhere (`client.unsafe`, the raw postgres handle);
//   - a tenant table referenced without importing it from ../db/schema.ts (string SQL, sql.identifier);
//   - a violation in a file that imports no tenant table, even if the query touches one by name.
// It does flag a file that uses `db.<method>` and imports a tenant table, even when that file also uses a tenant
// wrapper. Such a file has to be allowlisted with a reason or listed in KNOWN_GAPS.
// Its job is to stop new raw-db access to tenant tables from landing unnoticed. It is not proof of isolation;
// section 1 to 3 prove the database side.
// ---------------------------------------------------------------------------------------------------------------------

const API_SRC = resolve(import.meta.dir, "..");

// Files the guard skips: the migration runner, the dev seed and the client itself.
const EXCLUDED_FILES = new Set(["db/seed.ts", "db/migrate.ts", "db/client.ts"]);

// Raw client methods. A `db.<method>` call bypasses withTenantContext / withTenantRequest unless it runs on a tx.
const RAW_DB_CALL = /\bdb\.(select|insert|update|delete|execute|transaction|query)\b/;

// Tables that are tenant roots but carry no coproperty_id column (coproperties.id is the tenant key itself).
const EXTRA_TENANT_TABLES = ["coproperties"];

// Legitimate raw access. Every entry needs a reason; a stale entry (no longer flagged) fails the test.
const ALLOWLIST: Record<string, string> = {
  "events/event-store-outbox.ts":
    "listTenantsWithPending: runs as gestiaph_app through db.transaction with SET LOCAL ROLE and no tenant context. Its only statement calls outbox_list_tenants_with_pending (migration 0072), which returns coproperty ids only. Per-tenant fetch and mark go through withTenantContext.",
  "tenant/invitations.ts":
    "Invitation accept looks up the token through the SECURITY DEFINER function membership_invitation_by_token before any tenant context exists (M2 accept flow, documented in the handler). The tenant write runs in withTenantContext.",
  "modules/operations/store.ts":
    "resetOperationsFixtures: dev and test reset on the owner connection (the app role has no DELETE grant). Not imported by any request handler; the only callers are tests.",
  "modules/governance/store.ts":
    "resetApprovalFixtures: dev and test reset on the owner connection (approval_vote has no DELETE grant for the app role). Not imported by any request handler; the only callers are tests.",
};

// Open findings: real raw access to tenant tables outside withTenantContext / withTenantRequest. Not fixed here.
// The test passes but warns. Each entry needs `file` (relative to apps/api/src) and a note with the line.
const KNOWN_GAPS: Record<string, string> = {
  // Empty on purpose: the static scan found no raw db access to tenant tables outside the allowlist.
  // Add entries only for real findings, with file:line in the note.
};

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listSourceFiles(full));
    } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".d.ts")) {
      out.push(full);
    }
  }
  return out;
}

/** Names of the schema.ts exports whose pgTable block declares a coproperty_id column. */
function tenantTableExports(): Set<string> {
  const schemaSource = readFileSync(join(API_SRC, "db", "schema.ts"), "utf8");
  const names = new Set<string>(EXTRA_TENANT_TABLES);
  // Each chunk starts at an `export const` line and runs to the next one.
  for (const chunk of schemaSource.split(/^(?=export const )/m)) {
    const match = /^export const (\w+) = pgTable\(/.exec(chunk);
    if (match && /"coproperty_id"/.test(chunk)) names.add(match[1]!);
  }
  return names;
}

/** Identifiers imported from db/schema.ts (handles multi-line braces and `as` aliases). */
function schemaImports(source: string): Set<string> {
  const names = new Set<string>();
  const importRe = /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["'][^"']*db\/schema(?:\.ts)?["']/g;
  for (const match of source.matchAll(importRe)) {
    for (const raw of match[1]!.split(",")) {
      const name = raw.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0]?.trim();
      if (name) names.add(name);
    }
  }
  return names;
}

type Finding = { file: string; firstLine: number; importedTenantTables: string[] };

function scanForRawTenantAccess(): Finding[] {
  const tenantTables = tenantTableExports();
  const findings: Finding[] = [];
  for (const full of listSourceFiles(API_SRC)) {
    const file = relative(API_SRC, full).split(sep).join("/");
    if (EXCLUDED_FILES.has(file)) continue;
    const source = readFileSync(full, "utf8");
    const importedTenantTables = [...schemaImports(source)].filter((n) => tenantTables.has(n));
    if (importedTenantTables.length === 0) continue;
    const lines = source.split("\n");
    const firstLine = lines.findIndex((line) => RAW_DB_CALL.test(line));
    if (firstLine < 0) continue;
    findings.push({ file, firstLine: firstLine + 1, importedTenantTables });
  }
  return findings;
}

describe.skipIf(!DB_TESTS)("G-TENANT 1b: event_store_pending_tenant holds only ids and an identity sequence", () => {
  // The table has no RLS (NO_RLS_TENANT_TABLES) and so is the one place where a stray column could leak data unnoticed.
  // Any new column, a timestamp included, must be a deliberate change to this test.
  test("the columns are exactly coproperty_id and pending_seq (order irrelevant)", async () => {
    const rows = await db.execute<{ column_name: string }>(sql`
      select column_name
        from information_schema.columns
       where table_schema = 'public' and table_name = 'event_store_pending_tenant'`);
    const names = rows.map((r) => r.column_name).sort();
    expect(names).toEqual(["coproperty_id", "pending_seq"]);
  });
});

describe.skipIf(!DB_TESTS)("G-TENANT 1c: event_store_tenant_lock is owner only", () => {
  // The lock table has no RLS (NO_RLS_TENANT_TABLES). Its only content is the row lock key, so it must have exactly one
  // column, and no privilege at all for PUBLIC or the app role (not even SELECT). Otherwise a tenant session could lock
  // or observe another tenant's row.
  test("the columns are exactly coproperty_id (order irrelevant)", async () => {
    const rows = await db.execute<{ column_name: string }>(sql`
      select column_name
        from information_schema.columns
       where table_schema = 'public' and table_name = 'event_store_tenant_lock'`);
    const names = rows.map((r) => r.column_name).sort();
    expect(names).toEqual(["coproperty_id"]);
  });

  test(`${RLS_APP_ROLE} and PUBLIC have no privilege on the lock table, of any kind`, async () => {
    const rows = await db.execute<Record<string, boolean>>(sql`
      select has_table_privilege(${RLS_APP_ROLE}, 'event_store_tenant_lock', 'SELECT') as app_select,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_tenant_lock', 'INSERT') as app_insert,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_tenant_lock', 'UPDATE') as app_update,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_tenant_lock', 'DELETE') as app_delete,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_tenant_lock', 'TRUNCATE') as app_truncate,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_tenant_lock', 'REFERENCES') as app_references,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_tenant_lock', 'TRIGGER') as app_trigger,
             has_table_privilege('public', 'event_store_tenant_lock', 'SELECT') as pub_select,
             has_table_privilege('public', 'event_store_tenant_lock', 'UPDATE') as pub_update`);
    const row = rows[0];
    expect(row).toBeDefined();
    for (const [name, granted] of Object.entries(row ?? {})) {
      expect(granted, `${name} must be false`).toBe(false);
    }
  });
});

describe("G-TENANT 4: static guard against raw db access to tenant tables", () => {
  test("tenant table set is derived from schema.ts and includes the fixture tables", () => {
    const tenantTables = tenantTableExports();
    for (const table of ["pqrs", "reservation", "approval", "obligation"]) {
      expect(tenantTables.has(table)).toBe(true);
    }
  });

  test("every file with raw db access to a tenant table is allowlisted or a known gap", () => {
    const findings = scanForRawTenantAccess();
    const flagged = new Set(findings.map((f) => f.file));

    const unexplained = findings.filter((f) => !(f.file in ALLOWLIST) && !(f.file in KNOWN_GAPS));
    const described = unexplained.map(
      (f) => `${f.file}:${f.firstLine} (imports ${f.importedTenantTables.join(", ")})`,
    );
    if (described.length > 0) {
      throw new Error(
        `raw db access to tenant tables outside withTenantContext / withTenantRequest: ${described.join("; ")}. ` +
          "Use a tenant wrapper, or add the file to ALLOWLIST with a reason.",
      );
    }

    // Stale entries: an allowlisted or known-gap file that no longer matches is removed, not left to rot.
    const staleAllow = Object.keys(ALLOWLIST).filter((f) => !flagged.has(f));
    const staleGaps = Object.keys(KNOWN_GAPS).filter((f) => !flagged.has(f));
    expect({ staleAllow, staleGaps }).toEqual({ staleAllow: [], staleGaps: [] });

    // Open findings are not silenced: each one is printed on every run.
    for (const f of findings) {
      if (f.file in KNOWN_GAPS) {
        console.warn(`[G-TENANT] KNOWN_GAP ${f.file}:${f.firstLine} - ${KNOWN_GAPS[f.file]}`);
      }
    }
  });

});

// ---------------------------------------------------------------------------------------------------------------------

type Queryable = Pick<DbTx, "execute">;

async function tenantTableInventory(): Promise<InventoryRow[]> {
  const rows = await tenantTableRows();
  return rows.filter((r) => !(r.table_name in NO_RLS_TENANT_TABLES));
}

async function tenantTableRows(): Promise<InventoryRow[]> {
  const rows = await db.execute(sql`
    select c.relname as table_name,
           c.relrowsecurity as rls_enabled,
           (select count(*)::int from pg_policies p
             where p.schemaname = 'public' and p.tablename = c.relname) as policy_count
      from information_schema.columns col
      join pg_namespace n on n.nspname = col.table_schema
      join pg_class c on c.relnamespace = n.oid and c.relname = col.table_name and c.relkind = 'r'
     where col.table_schema = 'public'
       and col.column_name = 'coproperty_id'
     order by c.relname
  `);
  return rows as InventoryRow[];
}

async function countRows(q: Queryable, table: string): Promise<number> {
  const [row] = await q.execute<{ n: number }>(sql`select count(*)::int as n from ${sql.identifier(table)}`);
  return row?.n ?? 0;
}

/** SQLSTATE 42501 (insufficient_privilege), as surfaced by the driver. */
function isPermissionDenied(err: unknown): boolean {
  const text = err instanceof Error ? `${err.message} ${String(err.cause ?? "")} ${String(err)}` : String(err);
  return /permission denied/i.test(text) || /\b42501\b/.test(text);
}
