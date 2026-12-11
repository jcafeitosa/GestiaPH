// Catalog guards for the M43 integrity enumeration (CISO review 3, 3b) and the role boundary it depends on.
//
// 1. Static (runs everywhere): the migration and the source never use a setting (app.integrity*) as authorization, and the
//    removed enumeration policy is not referenced anywhere.
// 2. Catalog (needs TEST_DATABASE_URL, the owner connection): gestiaph_app is not a member of gestiaph_owner, the enumeration
//    function and the trigger function are not executable by gestiaph_app or PUBLIC, and the index and alert tables grant
//    nothing to gestiaph_app.
// 3. Escalation (needs TEST_SUPERUSER_DATABASE_URL, a superuser connection that impersonates gestiaph_app with SET SESSION
//    AUTHORIZATION): SET ROLE gestiaph_owner is refused with permission denied. Gated, because the API's owner connection
//    cannot make its session user gestiaph_app. Limit, not tested here: from the owner session, SET LOCAL ROLE gestiaph_app
//    followed by RESET ROLE or SET ROLE gestiaph_owner returns to the owner (see M43 spec §8).
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { SQL } from "bun";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const SUPERUSER_TESTS = Boolean(process.env.TEST_SUPERUSER_DATABASE_URL);
const REPO_ROOT = resolve(import.meta.dir, "../../../..");
const MIGRATION = join(REPO_ROOT, "apps/api/db/migrations/0092_vendor_portal.sql");
const SPEC = join(REPO_ROOT, "docs/specs/modulos/M43-portal-proveedor.md");
const THIS_FILE = resolve(import.meta.path);

/** Every file under a directory whose text matches the pattern, excluding this test (it names the pattern on purpose). */
function filesMatching(dir: string, pattern: RegExp): string[] {
  const hits: string[] = [];
  const walk = (d: string) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules") walk(p);
        continue;
      }
      if (!/\.(ts|tsx|sql|md|json)$/.test(entry.name) || resolve(p) === THIS_FILE) continue;
      if (pattern.test(readFileSync(p, "utf8"))) hits.push(relative(REPO_ROOT, p).split(sep).join("/"));
    }
  };
  walk(dir);
  return hits;
}

describe("M43 integrity enumeration: static guards (CISO review 3, 3b)", () => {
  test("the migration never reads an app.integrity* setting as authorization", () => {
    const sqlText = readFileSync(MIGRATION, "utf8");
    expect(sqlText.match(/current_setting\(\s*'app\.integrity/g) ?? []).toEqual([]);
    expect(sqlText).not.toMatch(/app\.integrity_enumeration/);
  });

  test("no source, migration or spec references the removed enumeration GUC or policy", () => {
    const pattern = /app\.integrity|bid_openings_integrity_enumeration/;
    const hits = [
      ...filesMatching(join(REPO_ROOT, "apps/api/src"), pattern),
      ...filesMatching(join(REPO_ROOT, "apps/api/db/migrations"), pattern),
      ...(pattern.test(readFileSync(SPEC, "utf8")) ? [relative(REPO_ROOT, SPEC)] : []),
    ];
    expect(hits).toEqual([]);
  });
});

describe.skipIf(!DB_TESTS)("M43 integrity enumeration: catalog (owner connection)", () => {
  test("gestiaph_app is not a member of gestiaph_owner, directly or through a chain", async () => {
    const [row] = (await db.execute(
      sql`select pg_has_role('gestiaph_app', 'gestiaph_owner', 'MEMBER') as member`,
    )) as unknown as Array<{ member: boolean }>;
    expect(row!.member).toBe(false);
  });

  test("the enumeration function and the trigger function are not executable by gestiaph_app, and not by PUBLIC", async () => {
    const rows = (await db.execute(sql`
      select p.proname as name,
             has_function_privilege('gestiaph_app', p.oid, 'EXECUTE') as app_can_execute,
             (select count(*)::int from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0) as public_grants,
             p.prosecdef as definer,
             coalesce(array_to_string(p.proconfig, ','), '') as config
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname in ('vendor_bid_integrity_coproperties', 'bid_opening_index_maintain')
       order by 1`)) as unknown as Array<{
      name: string;
      app_can_execute: boolean;
      public_grants: number;
      definer: boolean;
      config: string;
    }>;
    expect(rows.map((row) => row.name)).toEqual(["bid_opening_index_maintain", "vendor_bid_integrity_coproperties"]);
    for (const row of rows) {
      expect(row.app_can_execute).toBe(false);
      expect(Number(row.public_grants)).toBe(0);
      expect(row.definer).toBe(true);
      expect(row.config).toContain("search_path=");
      expect(row.config).toContain("lock_timeout=2s");
      expect(row.config).toContain("idle_in_transaction_session_timeout=10s");
    }
  });

  test("the index and the alert tables grant nothing to gestiaph_app; the index holds ids only", async () => {
    for (const table of ["bid_opening_index", "vendor_bid_integrity_alerts"]) {
      const [row] = (await db.execute(
        sql`select bool_or(has_table_privilege('gestiaph_app', ${table}, p)) as any_privilege
              from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as p`,
      )) as unknown as Array<{ any_privilege: boolean }>;
      expect(row!.any_privilege).toBe(false);
    }
    const columns = (await db.execute(sql`
      select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'bid_opening_index' order by column_name`)) as unknown as Array<{ column_name: string }>;
    expect(columns.map((c) => c.column_name)).toEqual(["coproperty_id", "created_at", "id"]);
  });
});

// With REQUIRE_SUPERUSER_DB (set only in the RLS CI job) a missing superuser URL fails this block instead of skipping it: the escalation
// test is the only proof of the SET ROLE refusal. Elsewhere it skips when the URL is absent.
const REQUIRE_SUPERUSER = process.env.REQUIRE_SUPERUSER_DB === "1";
describe.skipIf(!SUPERUSER_TESTS && !REQUIRE_SUPERUSER)("M43 integrity enumeration: gestiaph_app cannot SET ROLE gestiaph_owner (superuser impersonation)", () => {
  test("TEST_SUPERUSER_DATABASE_URL is set where REQUIRE_DB is set", () => {
    if (!SUPERUSER_TESTS) throw new Error("TEST_SUPERUSER_DATABASE_URL is required with REQUIRE_DB: refusing to skip the escalation test");
  });
  test("as session user gestiaph_app, SET ROLE gestiaph_owner is refused with permission denied", async () => {
    const superuser = new SQL({ url: process.env.TEST_SUPERUSER_DATABASE_URL!, max: 1 });
    try {
      const error = await superuser
        .begin(async (tx) => {
          await tx.unsafe("SET LOCAL SESSION AUTHORIZATION gestiaph_app");
          await tx.unsafe("SET ROLE gestiaph_owner");
        })
        .then(
          () => "switched",
          (err) => String(err instanceof Error ? err.message : err),
        );
      expect(error).toMatch(/permission denied/i);
    } finally {
      await superuser.close();
    }
  });
});
