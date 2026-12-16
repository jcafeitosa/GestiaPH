// G-TENANT security gate: tenant isolation checks for the whole schema.
//
// Sections 1-3 query a real Postgres (migrations applied) and are skipped without TEST_DATABASE_URL, like the other
// RLS suites. Section 4 reads source files only and runs everywhere.
//
// 1. Inventory: every public table with a coproperty_id column (or a renamed tenant key, TENANT_KEY_COLUMNS) has RLS
//    enabled and at least one policy. The table list comes from information_schema, so a new tenant table is checked
//    without editing this file.
// 1b. Policy shape: every tenant table has a write policy with WITH CHECK; no policy is USING (true) or WITH CHECK (true)
//     unless allow-listed with a reason (TRUE_POLICY_ALLOW). Root tenant tables (coproperties, management_companies)
//     have FORCE too, since migration 0084.
// 2. Role: RLS_APP_ROLE is neither superuser nor BYPASSRLS. Either flag would make every policy a no-op.
// 3. Fail closed: as RLS_APP_ROLE, with no app.coproperty_id set, every tenant table returns 0 rows, even where the
//    owner connection sees rows, scoped to one coproperty. Unscoped, the owner sees none (FORCE, migration 0020).
// 4. Static guard (AST-based, see its section for the limits): source files that call the raw `db` client and also
//    reference a tenant table must be in ALLOWLIST (justified) or KNOWN_GAPS (open findings, warned, not silenced).
//    The same scan enforces that owner-scope helpers (ownerTx, enterOwnerTenantScope) stay in test/seed infra.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { sql } from "drizzle-orm";
import { scanSource } from "../../test/source-scan.ts";
import { db } from "../db/client.ts";
import { resetApprovalFixtures } from "../modules/governance/fixture-store.ts";
import { resetOperationsFixtures } from "../modules/operations/fixture-store.ts";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_MANAGEMENT_COMPANY_ID,
	DEV_USER_ALPHA,
	DEV_USER_BETA,
} from "./dev-store.ts";
import { NO_RLS_TENANT_TABLES } from "./no-rls-tables.ts";
import { ensureDevMemberships } from "./owner-write.ts";
import {
	type DbTx,
	enterOwnerTenantScope,
	enterUserContext,
	RLS_APP_ROLE,
} from "./rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

// Tables that must hold rows in the fixtures, so the fail-closed check cannot pass vacuously.
const FIXTURE_TABLES = ["pqrs", "reservation", "approval"] as const;

// Tables whose policy deliberately exposes some rows without a tenant context. Only those rows are excluded from the
// fail-closed counts; the rest of the table must still read as empty. kill_switch: global rows (coproperty_id null,
// M42 migration 0117) are visible to every tenant by design, and only the
// platform operator writes them. The exclusion applies to the app role without context only; the owner's
// unscoped check counts every row.
const GLOBAL_ROW_PREDICATES: Record<string, string> = {
	gaos_kill_switch: "scope = 'global'",
	// memberships_self_select (schema.ts) admits the caller's own rows with no coproperty scope by design
	// (pre-tenant resolution); only the fixture user's own row is excluded from the fail-closed count.
	memberships: `user_id = '${DEV_USER_ALPHA}'`,
};

// Tables whose tenant key column is not named coproperty_id. The inventory treats them as tenant tables: RLS
// enabled, a policy, a write policy with WITH CHECK and fail closed. Each entry needs a reason.
const TENANT_KEY_COLUMNS: Record<string, { column: string; reason: string }> = {
	edge_announce: {
		column: "bound_coproperty_id",
		reason:
			"edge pairing (ADR-031, M71): the appliance announces before any tenant exists, so the tenant link is filled only when an admin claims the code (migration 0129). Access is by code/poll-token hash capability or by the bound tenant, never by listing.",
	},
};

/** True when `column` of `table` is the column that carries the tenant id. */
function isTenantKeyColumn(table: string, column: string): boolean {
	return (
		column === "coproperty_id" || TENANT_KEY_COLUMNS[table]?.column === column
	);
}

type InventoryRow = {
	table_name: string;
	rls_enabled: boolean;
	policy_count: number;
};

describe.skipIf(!DB_TESTS)(
	"G-TENANT 1: every table with coproperty_id has RLS and a policy",
	() => {
		test("inventory is non-empty and includes the fixture tables", async () => {
			const rows = await tenantTableInventory();
			const names = rows.map((r) => r.table_name);
			expect(names.length).toBeGreaterThan(0);
			for (const table of FIXTURE_TABLES) expect(names).toContain(table);
		});

		test("each tenant table has FORCE ROW LEVEL SECURITY (the owner is subject to the policies)", async () => {
			const rows = await db.execute<{
				table_name: string;
				forced: boolean;
			}>(sql`
      select c.relname as table_name, c.relforcerowsecurity as forced
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
         and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped)`);
			const unforced = rows
				.filter(
					(r) => r.forced !== true && !(r.table_name in NO_RLS_TENANT_TABLES),
				)
				.map((r) => r.table_name);
			if (unforced.length > 0)
				throw new Error(
					`tenant tables without FORCE ROW LEVEL SECURITY: ${unforced.join(", ")}`,
				);
			expect(rows.length).toBeGreaterThan(0);
		});

		test("tables with a renamed tenant key exist and have FORCE ROW LEVEL SECURITY", async () => {
			for (const [table, { column, reason }] of Object.entries(
				TENANT_KEY_COLUMNS,
			)) {
				expect(
					reason.trim().length,
					`${table}: reason is required`,
				).toBeGreaterThan(0);
				const [row] = await db.execute<{ forced: boolean }>(sql`
        select c.relforcerowsecurity as forced
          from pg_class c
          join pg_namespace n on n.oid = c.relnamespace
          join pg_attribute a on a.attrelid = c.oid and a.attname = ${column} and not a.attisdropped
         where n.nspname = 'public' and c.relkind = 'r' and c.relname = ${table}`);
				expect(
					row,
					`${table} is listed in TENANT_KEY_COLUMNS but has no ${column} column`,
				).toBeDefined();
				expect(row?.forced, `${table} must have FORCE ROW LEVEL SECURITY`).toBe(
					true,
				);
			}
		});

		test("each tenant table has relrowsecurity = true and at least one policy", async () => {
			const rows = await tenantTableInventory();
			const offenders = rows
				.filter((r) => r.rls_enabled !== true || r.policy_count < 1)
				.map(
					(r) =>
						`${r.table_name} (rls_enabled=${r.rls_enabled}, policies=${r.policy_count})`,
				);
			if (offenders.length > 0) {
				throw new Error(
					`tenant tables without RLS or without a policy: ${offenders.join("; ")}`,
				);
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
				expect(
					row,
					`${table} is listed in NO_RLS_TENANT_TABLES but does not exist`,
				).toBeDefined();
				expect(
					row?.rls,
					`${table} has RLS enabled; remove it from NO_RLS_TENANT_TABLES`,
				).toBe(false);
				expect(
					row?.policies,
					`${table} has a policy; remove it from NO_RLS_TENANT_TABLES`,
				).toBe(0);
			}
		});
	},
);

// Public tables whose policy is USING (true) or WITH CHECK (true) on purpose. Each entry needs a reason. An entry whose
// table no longer has such a policy fails (stale), so the list cannot rot.
const TRUE_POLICY_ALLOW: { [key: string]: string } = {
	// gaos_kill_switch_audit had a USING (true) entry here until the Rule C conversion (migration 0117): its
	// policies are now TO gestiaph_app AND the platform-operator predicate, so no TRUE_POLICY_ALLOW entry remains.

	jurisdiction_rule:
		"global reference data (jurisdiction rules), no coproperty_id and no tenant rows. gestiaph_app has SELECT only (grant in 0003), and the policy jurisdiction_rule_app_read (0015) is USING (true). No write grant.",
	retention_policy:
		"global reference data (0152, #314), no coproperty_id and no tenant rows: one retention policy row per (country_code, category) that every tenant reads. gestiaph_app has SELECT only (grant in 0152), and the policy retention_policy_app_read is USING (true) TO gestiaph_app. No write grant.",
	// Auth-domain tables (migration 0116): RLS policies TO gestiaph_auth only, USING (true) / WITH CHECK (true).
	// Isolation comes from the role (only gestiaph_auth holds grants here, column-level) plus the foreign keys,
	// not from a tenant predicate; gestiaph_api and gestiaph_app get 42501 (see identity-e2e.test.ts).
	account:
		"auth lookups TO gestiaph_auth only (migration 0116); column grants to gestiaph_auth, no other role has a grant.",
	session:
		"auth lookups TO gestiaph_auth only (migration 0116); session.user_id is enforced by the FK to user(id).",
	user: "auth lookups TO gestiaph_auth only (migration 0116); UPDATE limited to email_verified, two_factor_enabled, updated_at.",
	verification:
		"auth lookups TO gestiaph_auth only (migration 0116); DELETE kept for consumed tokens, no UPDATE grant.",
	// Migration 0127 (#289): the platform outbox relay runs on the relay login (gestiaph_relay) with no tenant
	// and no platform user, so it cannot match the operator policy. Both policies are TO gestiaph_relay only;
	// the app role keeps its insert-only grants and never matches them.
	platform_outbox_event:
		"relay policies (0127): SELECT USING (true) and UPDATE USING (published_at is null) TO gestiaph_relay for the platform relay; no other role matches them.",
	// Migration 0144 (RF-161): FORCE on the two tables that lacked it needs an owner writer policy. Both are
	// TO gestiaph_owner only; gestiaph_app has no INSERT grant on either (SELECT-self on grants, none on wompi).
	platform_role_grant:
		"owner-insert policy (0144): WITH CHECK (true) TO gestiaph_owner for the seed/ops writer; the app role holds SELECT only and the self-select policy still scopes its reads.",
	wompi_webhook_events:
		"owner policies (0144): INSERT/SELECT TO gestiaph_owner so the SECURITY DEFINER wompi_record_event can persist under FORCE (the SELECT policy is what makes ON CONFLICT DO NOTHING see the arbiter row); gestiaph_app has no grant and no policy (deny-all preserved).",
};

// Tenant root tables: they carry the tenant key as their own id (no coproperty_id column), so the inventory above does
// not see them. Migration 0001_tenant_rls.sql enabled RLS on them without FORCE; migration
// 0084_coproperty_management_link_birth.sql forces them, so the owner is subject to their policies too.
const ROOT_TENANT_TABLES = ["coproperties", "management_companies"] as const;

// Tenant tables the owner reads without a coproperty scope on purpose. Each entry needs a reason.
// bid_opening_index: the integrity job's enumeration (CISO review 3, migration 0092). Ids only (coproperty_id, id,
// created_at); the policy admits the owner by current_user, never by a setting, and the app role has no grant.
const OWNER_ENUMERATION_ALLOW: Record<string, string> = {
	bid_opening_index:
		"owner-readable by design: coproperty ids of openings, nothing else. See migration 0092 and the M43 spec §9.",
};

describe.skipIf(!DB_TESTS)("G-TENANT 1b: policy shape", () => {
	test("every tenant table has a write policy (ALL, INSERT or UPDATE) with a WITH CHECK clause", async () => {
		const rows = await db.execute<{
			table_name: string;
			write_checks: number;
		}>(sql`
      select c.relname as table_name,
             (select count(*)::int from pg_policies p
               where p.schemaname = 'public' and p.tablename = c.relname
                 and p.cmd in ('ALL', 'INSERT', 'UPDATE') and p.with_check is not null) as write_checks
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
         and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped)
       order by 1`);
		expect(rows.length).toBeGreaterThan(0);
		const offenders = rows
			.filter(
				(r) =>
					Number(r.write_checks) < 1 && !(r.table_name in NO_RLS_TENANT_TABLES),
			)
			.map((r) => r.table_name);
		if (offenders.length > 0) {
			throw new Error(
				`tenant tables without a write policy that has WITH CHECK: ${offenders.join(", ")}`,
			);
		}
		// Renamed tenant keys are not in that query: same requirement, one table at a time.
		for (const table of Object.keys(TENANT_KEY_COLUMNS)) {
			const [row] = await db.execute<{ n: number }>(sql`
        select count(*)::int as n from pg_policies
         where schemaname = 'public' and tablename = ${table}
           and cmd in ('ALL', 'INSERT', 'UPDATE') and with_check is not null`);
			expect(
				Number(row?.n ?? 0),
				`${table} needs a write policy with WITH CHECK`,
			).toBeGreaterThan(0);
		}
	});

	test("no public policy has qual or with_check exactly 'true', except the allow-list", async () => {
		const rows = await db.execute<{
			tablename: string;
			policyname: string;
			cmd: string;
			qual: string | null;
			with_check: string | null;
		}>(sql`
      select tablename, policyname, cmd, qual, with_check
        from pg_policies
       where schemaname = 'public' and (qual = 'true' or with_check = 'true')
       order by tablename, policyname`);
		const offenders = rows
			.filter((r) => !Object.hasOwn(TRUE_POLICY_ALLOW, r.tablename))
			.map(
				(r) =>
					`${r.tablename}.${r.policyname} (${r.cmd}, qual=${r.qual}, with_check=${r.with_check})`,
			);
		const tablesWithTruePolicy = new Set(rows.map((r) => r.tablename));
		const stale = Object.keys(TRUE_POLICY_ALLOW).filter(
			(t) => !tablesWithTruePolicy.has(t),
		);
		expect({ offenders, stale }).toEqual({ offenders: [], stale: [] });
	});

	test("each root tenant table has RLS enabled and FORCE ROW LEVEL SECURITY (migration 0084)", async () => {
		const rows = await db.execute<{
			relname: string;
			enabled: boolean;
			forced: boolean;
		}>(sql`
      select c.relname, c.relrowsecurity as enabled, c.relforcerowsecurity as forced
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
         and c.relname in ('coproperties', 'management_companies')
       order by 1`);
		expect(rows.map((r) => r.relname)).toEqual([...ROOT_TENANT_TABLES].sort());
		expect(
			rows.filter((r) => !r.enabled || !r.forced).map((r) => r.relname),
		).toEqual([]);
	});
});

describe.skipIf(!DB_TESTS)(
	"G-TENANT 2: the RLS application role cannot bypass policies",
	() => {
		test(`${RLS_APP_ROLE} has rolsuper = false and rolbypassrls = false`, async () => {
			const [role] = await db.execute<{
				rolsuper: boolean;
				rolbypassrls: boolean;
			}>(
				sql`select rolsuper, rolbypassrls from pg_roles where rolname = ${RLS_APP_ROLE}`,
			);
			expect(role).toBeDefined();
			expect(role?.rolsuper).toBe(false);
			expect(role?.rolbypassrls).toBe(false);
		});
	},
);

describe.skipIf(!DB_TESTS)(
	"G-TENANT 3: without tenant context, the RLS role reads zero rows",
	() => {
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
				console.warn(
					"[G-TENANT] connection role is a superuser: FORCE RLS does not apply to it, unscoped check skipped",
				);
			} else {
				// No global-row exclusion here: the owner (no role switch, no context) must see zero rows in every table.
				const unscopedOwner = new Map<string, number>();
				for (const table of tables)
					unscopedOwner.set(table, await countRows(db, table));
				const ownerLeaks = tables.filter(
					(table) =>
						(unscopedOwner.get(table) ?? 0) !== 0 &&
						!Object.hasOwn(OWNER_ENUMERATION_ALLOW, table),
				);
				if (ownerLeaks.length > 0) {
					throw new Error(
						`rows visible to the owner without tenant scope (FORCE RLS missing): ${ownerLeaks.join(", ")}`,
					);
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
							return countRows(tx, table, true);
						}),
					);
				} catch (err) {
					if (!isPermissionDenied(err)) throw err;
					appCounts.set(table, 0);
					deniedTables.push(table);
				}
			}
			if (deniedTables.length > 0) {
				console.info(
					`[G-TENANT] ${RLS_APP_ROLE} has no SELECT grant on: ${deniedTables.join(", ")}`,
				);
			}

			for (const table of FIXTURE_TABLES) {
				expect(ownerCounts.get(table) ?? 0).toBeGreaterThan(0);
			}

			const leaks = tables
				.filter((table) => (appCounts.get(table) ?? 0) !== 0)
				.map(
					(table) =>
						`${table} (app=${appCounts.get(table)}, owner=${ownerCounts.get(table)})`,
				);
			if (leaks.length > 0) {
				throw new Error(
					`rows visible to ${RLS_APP_ROLE} without tenant context: ${leaks.join("; ")}`,
				);
			}
		});
	},
);

// ---------------------------------------------------------------------------------------------------------------------
// 4. Static guard (RF-101, #373).
//
// Token-level scan over the TypeScript scanner stream, file-level. Within one file it resolves:
//   - the raw `db` client under any import alias (`import { db as client }`), through a namespace
//     client import (`c.db.select(...)`), and through a local `const c = db` alias;
//   - tenant tables imported under any alias, or reached as `schema.<table>` via a namespace schema
//     import (the regex guard stored those as `ns:<alias>` and never matched them);
//   - tenant DB table names (snake_case, derived from the pgTable declarations) in SQL text —
//     template literals and string arguments of sql.raw / sql.identifier / execute-like calls —
//     so `db.execute(sql`delete from work_task ...`)` is seen even with no schema import at all.
//     (The regex guard searched templates for camelCase export names, which snake_case SQL rarely
//     contains, so SQL-string access passed silently.)
// It still cannot see, and sections 1-3 remain the proof against:
//   - a client or table re-exported through another module (aliases resolve only within the file);
//   - dynamic import() destructuring, or a table name assembled by concatenating string pieces;
//   - a wrapper in another module that runs raw queries on the caller's behalf.
// It does flag a file that uses the raw client and references a tenant table, even when that file also
// uses a tenant wrapper. Such a file has to be allowlisted with a reason or listed in KNOWN_GAPS.
// The owner-scope half (describe 4b below) enforces the other half of #373 statically: ownerTx and
// enterOwnerTenantScope were "tests/seed only" by convention, with nothing imposing it in code.
// ---------------------------------------------------------------------------------------------------------------------

const API_SRC = resolve(import.meta.dir, "..");

// Files the guard skips: the migration runner, the dev seed and the client itself.
const EXCLUDED_FILES = new Set(["db/seed.ts", "db/migrate.ts", "db/client.ts"]);

// Tables that are tenant roots but carry no coproperty_id column (coproperties.id is the tenant key itself).
const EXTRA_TENANT_TABLES = ["coproperties"];

// Legitimate raw access. Every entry needs a reason; a stale entry (no longer flagged) fails the test.
const ALLOWLIST: Record<string, string> = {
	"modules/procurement/vendor-bid-integrity.ts":
		"M43 integrity audit (CEO condition 2). Reads bid_openings with vendor_bids.bid_commitment, which gestiaph_app cannot select, so it runs on the owner connection in a transaction that sets the coproperty scope (verifyCoproperty). Run as a CLI or a scheduled job, never from a request handler.",
	"modules/procurement/vendor-bid-integrity-job.ts":
		"M43 daily integrity job (CISO review 2 and 3). The owner connection enumerates the coproperties through vendor_bid_integrity_coproperties() (ids only) and persists the divergences into vendor_bid_integrity_alerts inside enterOwnerTenantScope. Never run from a request handler; the job is not started yet (spec M43 §9).",
	"tenant/owner-write.ts":
		"Owner-connection fixture and dev seed helpers (ownerTx, ownerInsertCoproperties, ownerInsertManagementCompanies). Every write sets its own tenant scope first. Imported by tests and db/seed.ts only, never by a request handler.",
	"tenant/invitations.ts":
		"Invitation accept looks up the token through the SECURITY DEFINER function membership_invitation_by_token before any tenant context exists (M2 accept flow, documented in the handler). The tenant write runs in withTenantContext.",
	"modules/operations/fixture-store.ts":
		"Operations demo seed, test reset and assignee fixtures use the owner connection; resetOperationsFixtures is guarded by assertOwnerHelperAllowed and its TRUNCATE is global. Imported only by the seed registry and tests, never by request handlers.",
	"modules/governance/fixture-store.ts":
		"resetApprovalFixtures: dev and test reset on the owner connection (approval_vote has no DELETE grant for the app role), guarded by assertOwnerHelperAllowed. Moved out of store.ts (RF-169, #441): imported only by the seed registry and tests, never by a request handler.",
	"modules/signatures/fixture-store.ts":
		"resetSignFixtures: dev and test reset on the owner connection (sign_evidence is append-only for the app role: no DELETE grant), guarded by assertOwnerHelperAllowed. Moved out of store.ts (RF-169, #441); every request path runs in withTenantContext and the reset is imported only by tests and the demo seed.",
	"modules/workforce/catalog.ts":
		"M52 catalog provisioning/backfill. provisionWorkforceCatalog runs on the owner connection in a transaction that sets the coproperty scope (enterOwnerTenantScope), for the operator backfill CLI only; the request path uses provisionWorkforceCatalogTx inside withTenantContext. Inserts only the closed spec catalog rows for the scoped coproperty.",
	"edge/pairing-service.ts":
		"Pre-tenant edge pairing (ADR-031, M71): the appliance has no tenant when it announces or polls, so announce/status run as the app role in transactions that present the code/poll-token hash the edge_announce policy admits (migration 0129); claim runs in withTenantContext. Every statement is bounded by that capability or by the caller's tenant.",
	"modules/agent-os/test-fixtures.ts":
		"Test-only fixture seeder (found by the AST scan, RF-101 #373): inserts the dev users and GAOS rows on the owner connection with onConflictDoNothing. Imported only by agent-os test suites, never by a request handler.",
	"modules/operations/convivencia-fixtures.ts":
		"Test-only M25 fixtures (found by the AST scan, RF-101 #373): ensureTenants seeds the dev users with onConflictDoNothing and createUnit inserts units through ownerTx. Imported only by convivencia test suites, never by a request handler.",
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
		} else if (
			entry.name.endsWith(".ts") &&
			!entry.name.endsWith(".test.ts") &&
			!entry.name.endsWith(".d.ts")
		) {
			out.push(full);
		}
	}
	return out;
}

/** Names of the schema.ts exports whose pgTable block declares a tenant key column (coproperty_id or a renamed one). */
function tenantTableExports(): Set<string> {
	const schemaSource = readFileSync(join(API_SRC, "db", "schema.ts"), "utf8");
	const names = new Set<string>(EXTRA_TENANT_TABLES);
	// Each chunk starts at an `export const` line and runs to the next one.
	for (const chunk of schemaSource.split(/^(?=export const )/m)) {
		const match = /^export const (\w+) = pgTable\(/.exec(chunk);
		if (!match?.[1]) continue;
		const renamedKey = Object.entries(TENANT_KEY_COLUMNS).some(
			([table, { column }]) =>
				chunk.includes(`"${table}"`) && chunk.includes(`"${column}"`),
		);
		if (/"coproperty_id"/.test(chunk) || renamedKey) names.add(match[1]);
	}
	return names;
}

/** DB table name (snake_case) per schema.ts export, from the pgTable("...", ...) declarations. */
function tenantTableDbNames(): Map<string, string> {
	const schemaSource = readFileSync(join(API_SRC, "db", "schema.ts"), "utf8");
	const names = new Map<string, string>();
	for (const chunk of schemaSource.split(/^(?=export const )/m)) {
		const match = /^export const (\w+) = pgTable\(\s*"([^"]+)"/.exec(chunk);
		if (match?.[1] && match?.[2]) names.set(match[1], match[2]);
	}
	return names;
}

type Finding = {
	file: string;
	firstLine: number;
	importedTenantTables: string[];
};

function scanForRawTenantAccess(): Finding[] {
	const tenantTables = tenantTableExports();
	const dbNameToExport = new Map(
		[...tenantTableDbNames()].map(([exp, dbName]) => [dbName, exp]),
	);
	// Root tenant tables carry the tenant key as their own id and may hold no snake_case surprise.
	dbNameToExport.set("coproperties", "coproperties");
	const findings: Finding[] = [];
	for (const full of listSourceFiles(API_SRC)) {
		const file = relative(API_SRC, full).split(sep).join("/");
		if (EXCLUDED_FILES.has(file)) continue;
		const scan = scanSource(
			readFileSync(full, "utf8"),
			tenantTables,
			dbNameToExport,
		);
		if (scan.rawDbLine === null || scan.referencedTables.size === 0) continue;
		findings.push({
			file,
			firstLine: scan.rawDbLine,
			importedTenantTables: [...scan.referencedTables],
		});
	}
	return findings;
}

describe.skipIf(!DB_TESTS)(
	"G-TENANT 1b: event_store_pending_tenant holds only ids and an identity sequence",
	() => {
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
	},
);

describe.skipIf(!DB_TESTS)(
	"G-TENANT 1c: event_store_tenant_lock is owner only",
	() => {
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
	},
);

// Tables whose coproperty_id has no direct FK to coproperties(id) on purpose. Each entry needs a reason, and
// an entry whose table gains the FK fails (stale), so the list cannot rot.
const NO_COPROPERTY_FK_ALLOW: Record<string, string> = {
	// Platform support sessions (0022) are append-only and target a coproperty by id. The table is not in
	// schema.ts and its test fixtures insert random coproperty ids, so the FK needs its own migration once
	// those fixtures use real tenants (#291 follow-up).
	platform_support_session:
		"not in schema.ts; append-only platform table whose fixtures use random coproperty ids. FK needs its own migration (#291 follow-up).",
};

describe.skipIf(!DB_TESTS)(
	"G-TENANT 1e: coproperty_id references coproperties",
	() => {
		// #291: a coproperty_id that no FK backs can hold an orphan tenant id and silently escape every RLS
		// policy (the GUC never matches it). The inventory is dynamic; only the documented exceptions are listed.
		test("every table with coproperty_id has a FK to coproperties, or a documented exception", async () => {
			const rows = await db.execute<{
				table_name: string;
				has_fk: boolean;
			}>(sql`
      select c.relname as table_name,
             exists (
               select 1
                 from pg_constraint con
                 join pg_attribute a on a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped
                where con.conrelid = c.oid and con.contype = 'f'
                  and a.attnum = any(con.conkey)
                  and con.confrelid = 'public.coproperties'::regclass
             ) as has_fk
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
         and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped)
       order by 1`);
			expect(rows.length).toBeGreaterThan(0);
			const missing = rows.filter((r) => !r.has_fk).map((r) => r.table_name);
			const undocumented = missing.filter(
				(t) => !Object.hasOwn(NO_COPROPERTY_FK_ALLOW, t),
			);
			const stale = Object.keys(NO_COPROPERTY_FK_ALLOW).filter(
				(t) => !missing.includes(t),
			);
			expect({ undocumented, stale }).toEqual({ undocumented: [], stale: [] });
		});
	},
);

// ---------------------------------------------------------------------------------------------------------------------
// RF-161..RF-167 (issues #433-#439, migration 0144): security/RLS batch. Each section pins one finding so a
// regression fails here instead of in a review. Behavioral probes run in one transaction that always rolls
// back (the platform-support-session-ab.test.ts pattern), because several tables are append-only.
// ---------------------------------------------------------------------------------------------------------------------

// Tables with RLS enabled but deliberately without FORCE (RF-161 exceptions). Each entry needs a reason; an
// entry whose table disappears or gains FORCE fails (stale), so the list cannot rot.
const NO_FORCE_EXCEPTIONS: Record<string, string> = {
	account:
		"auth domain (0015/0116): policies TO gestiaph_auth only; the auth pool is the writer, the owner is infra/migrations.",
	session:
		"auth domain (0015/0116): policies TO gestiaph_auth only; session.user_id is enforced by the FK to user(id).",
	user: "auth domain (0015/0116): policies TO gestiaph_auth only; gestiaph_api/gestiaph_app get 42501 (identity-e2e).",
	verification:
		"auth domain (0015/0116): policies TO gestiaph_auth only; DELETE kept for consumed tokens.",
	jurisdiction_rule:
		"global reference data (0015): owner writes seed rows directly; gestiaph_app has SELECT only and USING (true) is allow-listed above.",
	retention_policy:
		"global reference data (0152, #314): identical model to jurisdiction_rule — owner writes seed/ops policy rows directly (the API reads them inside tenant transactions, including the purge executor), gestiaph_app has SELECT only and USING (true) is allow-listed above.",
	jwks: "Better Auth JWKS cache (0122): RLS on with no policy and no grant to gestiaph_app, the 0015 auth model.",
};

// Tables with no RLS at all, beyond NO_RLS_TENANT_TABLES (relay ids). Each entry needs a reason.
const NO_RLS_EXCEPTIONS: Record<string, string> = {
	...NO_RLS_TENANT_TABLES,
	rate_limit_lock_bucket:
		"public quota lock buckets (0156, #286): 1024 fixed rows, no tenant data; no privilege for PUBLIC or the app roles, locked only by the SECURITY DEFINER lock_rate_limit_bucket.",
	ai_kill_global_lock:
		"global AI kill-switch lock (0156, #286): one fixed row, no tenant data; no privilege for PUBLIC or the app roles, read and locked only by the SECURITY DEFINER lock_ai_kill_global.",
	two_factor:
		"auth domain (0116): no RLS by design; column grants to gestiaph_auth only, no grant to gestiaph_app/api.",
	rate_limit:
		"auth domain (0116): no RLS by design; column grants to gestiaph_auth only.",
	unit_kind:
		"global catalog (0040): unit-kind labels, no tenant data; SELECT grant to gestiaph_app, writes by migration only.",
	analytics_metric_def:
		"global metric definitions (0103): no tenant rows; SELECT grant to gestiaph_app.",
	vendor_bid_seal_keys:
		"global key-version registry (0092): holds key check values (fingerprints), never key material or tenant rows; app grant is SELECT/INSERT for rotation by the vendor flow.",
};

describe.skipIf(!DB_TESTS)(
	"RF-161 (#433): every public table is FORCE RLS or a documented exception",
	() => {
		test("forced everywhere except NO_FORCE_EXCEPTIONS (RLS on) and NO_RLS_EXCEPTIONS (RLS off)", async () => {
			const rows = await db.execute<{
				table_name: string;
				rls: boolean;
				forced: boolean;
			}>(sql`
      select c.relname as table_name, c.relrowsecurity as rls, c.relforcerowsecurity as forced
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
       order by 1`);
			expect(rows.length).toBeGreaterThan(0);
			const names = new Set(rows.map((r) => r.table_name));
			const offenders: string[] = [];
			for (const row of rows) {
				if (Object.hasOwn(NO_RLS_EXCEPTIONS, row.table_name)) {
					if (row.rls)
						offenders.push(
							`${row.table_name}: listed in NO_RLS_EXCEPTIONS but RLS is on`,
						);
				} else if (Object.hasOwn(NO_FORCE_EXCEPTIONS, row.table_name)) {
					if (!row.rls || row.forced)
						offenders.push(
							`${row.table_name}: listed in NO_FORCE_EXCEPTIONS but rls=${row.rls} forced=${row.forced}`,
						);
				} else if (!row.rls || !row.forced) {
					offenders.push(
						`${row.table_name}: rls=${row.rls} forced=${row.forced} without a documented exception`,
					);
				}
			}
			const stale = [
				...Object.keys(NO_FORCE_EXCEPTIONS),
				...Object.keys(NO_RLS_EXCEPTIONS),
			].filter((t) => !names.has(t));
			expect({ offenders, stale }).toEqual({ offenders: [], stale: [] });
			// The four tables named by RF-161: coproperties/management_companies since 0084, the other two since 0144.
			const byName = new Map(rows.map((r) => [r.table_name, r]));
			for (const table of [
				"coproperties",
				"management_companies",
				"platform_role_grant",
				"wompi_webhook_events",
			]) {
				expect(
					byName.get(table)?.forced,
					`${table} must have FORCE ROW LEVEL SECURITY`,
				).toBe(true);
			}
		});
	},
);

/** search_path of a function from its proconfig, as a list; empty when unset. */
function searchPathOf(proconfig: unknown): string[] {
	const text = Array.isArray(proconfig)
		? proconfig.join("\n")
		: String(proconfig ?? "");
	const entry = text.split("\n").find((e) => e.startsWith("search_path="));
	if (!entry) return [];
	return entry
		.slice("search_path=".length)
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
}

describe.skipIf(!DB_TESTS)(
	"RF-162 (#434): DEFINER functions pin search_path with pg_temp last",
	() => {
		test("every SECURITY DEFINER function in public ends its search_path with pg_temp", async () => {
			const rows = await db.execute<{
				proname: string;
				proconfig: unknown;
			}>(sql`
      select p.proname, p.proconfig
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef
       order by 1`);
			expect(rows.length).toBeGreaterThan(0);
			expect(rows.map((r) => r.proname)).toContain("wompi_record_event");
			const offenders = rows
				.filter((r) => searchPathOf(r.proconfig).at(-1) !== "pg_temp")
				.map(
					(r) =>
						`${r.proname} (search_path=${searchPathOf(r.proconfig).join(", ") || "unset"})`,
				);
			expect(offenders).toEqual([]);
		});

		test("platform_support_session_active (INVOKER, used inside RLS policies) pins its search_path too", async () => {
			const [row] = await db.execute<{ proconfig: unknown }>(sql`
      select p.proconfig
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'platform_support_session_active'`);
			expect(row, "platform_support_session_active must exist").toBeDefined();
			expect(searchPathOf(row?.proconfig).at(-1)).toBe("pg_temp");
		});
	},
);

// Tenant tables deliberately WITHOUT a *_support_session_read policy (RF-163). The coverage test below
// fails on any other uncovered table and on a stale entry, so a new tenant table forces a decision.
const SUPPORT_READ_EXCLUSIONS: Record<string, string> = {
	access_codes:
		"one-time access code hashes (0124): secret capability material, support never needs the rows.",
	bid_opening_index:
		"owner-only enumeration (0092): gestiaph_app has no grant by design; a policy would be dead data.",
	platform_support_session:
		"the support-session log itself: governed by its own operator/compliance policies (0022/0081).",
	push_subscription:
		"push endpoints and keys (0050): device secrets/PII; support reads stay closed (RF-163 review).",
	sign_evidence:
		"sealed signature evidence (0136): legal proof payloads, not support-debugging data.",
	sign_signer: "signer OTP hashes (0136): secret material.",
	vendor_invitations:
		"no SELECT grant to gestiaph_app (0092): access only through SECURITY DEFINER vendor functions.",
	visitor_doc_key: "visitor document encryption keys (0124): secret material.",
	wifi_credential: "Wi-Fi password hashes (0047): secret material.",
	wifi_event_credential:
		"event Wi-Fi credential hashes (0086): secret material.",
	wifi_nas_device:
		"NAS API key hash and encrypted RADIUS secret (0052): secret material.",
};
// Prefix families excluded as a whole, each with its reason.
const SUPPORT_READ_EXCLUSION_PREFIXES: Record<string, string> = {
	analytics_:
		"analytics aggregates (0103): portfolio_read policies govern cross-tenant reads; support sessions read tenant operations, not aggregates.",
	gaos_:
		"platform agent runtime (0117): operator policies govern; run/tool payloads can carry tenant PII.",
	ai_: "platform AI usage (0115): operator policies govern, same reason as gaos_*.",
	saas_:
		"platform SaaS metering and fiscal retention (0153): platform commercial terms and withholding audit; support sessions read tenant operations, not platform billing (same reason as analytics_/gaos_).",
};

function supportReadExclusion(
	table: string,
	isPartition: boolean,
): string | null {
	if (isPartition)
		return "partition of analytics_fact_daily: analytics family excluded above (0103 partitions carry their own tenant/portfolio policies).";
	if (Object.hasOwn(SUPPORT_READ_EXCLUSIONS, table))
		return SUPPORT_READ_EXCLUSIONS[table] ?? "";
	for (const prefix of Object.keys(SUPPORT_READ_EXCLUSION_PREFIXES)) {
		if (table.startsWith(prefix))
			return SUPPORT_READ_EXCLUSION_PREFIXES[prefix] ?? "";
	}
	return null;
}

describe.skipIf(!DB_TESTS)(
	"RF-163 (#435): support-session read coverage for every tenant table",
	() => {
		test("every coproperty_id table has a gestiaph_app support-read policy or a documented exclusion", async () => {
			const rows = await db.execute<{
				table_name: string;
				is_partition: boolean;
				support_policies: number;
			}>(sql`
      select c.relname as table_name, c.relispartition as is_partition,
             (select count(*)::int from pg_policies p
               where p.schemaname = 'public' and p.tablename = c.relname
                 and p.policyname = c.relname || '_support_session_read'
                 and 'gestiaph_app' = any(p.roles)
                 and p.qual like '%platform_support_session_active%') as support_policies
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
         and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped)
       order by 1`);
			expect(rows.length).toBeGreaterThan(0);
			const names = new Set(rows.map((r) => r.table_name));
			const offenders: string[] = [];
			let covered = 0;
			for (const row of rows) {
				if (row.table_name in NO_RLS_TENANT_TABLES) continue;
				const hasSupport = Number(row.support_policies) > 0;
				const exclusion = supportReadExclusion(
					row.table_name,
					row.is_partition === true,
				);
				if (hasSupport && exclusion !== null)
					offenders.push(
						`${row.table_name}: has a support-read policy but is also excluded (${exclusion})`,
					);
				else if (!hasSupport && exclusion === null)
					offenders.push(
						`${row.table_name}: no *_support_session_read policy and no documented exclusion`,
					);
				else if (hasSupport) covered += 1;
			}
			const staleNamed = Object.keys(SUPPORT_READ_EXCLUSIONS).filter(
				(t) => !names.has(t),
			);
			const stalePrefixes = Object.keys(SUPPORT_READ_EXCLUSION_PREFIXES).filter(
				(prefix) => ![...names].some((t) => t.startsWith(prefix)),
			);
			// 21 pre-0025 coproperty tables (0025 also covered coproperties, which has no coproperty_id column and
			// is outside this query) + 97 policies from migration 0144.
			expect(covered).toBeGreaterThanOrEqual(118);
			expect({ offenders, staleNamed, stalePrefixes }).toEqual({
				offenders: [],
				staleNamed: [],
				stalePrefixes: [],
			});
		});
	},
);

// The RF-164 indexes (migration 0144): name -> leading columns, in order.
const RF164_INDEXES: Record<string, string[]> = {
	push_subscription_coproperty_user_idx: ["coproperty_id", "user_id"],
	coefficient_value_coproperty_version_idx: ["coproperty_id", "version_id"],
	edge_event_device_coproperty_idx: ["device_id", "coproperty_id"],
	edge_event_camera_coproperty_idx: ["camera_id", "coproperty_id"],
	unit_membership_person_coproperty_idx: ["person_id", "coproperty_id"],
	unit_coproperty_node_idx: ["coproperty_id", "node_id"],
	reservation_area_idx: ["coproperty_id", "area_id"],
	wifi_credential_user_coproperty_idx: ["user_id", "coproperty_id"],
	recording_consent_user_coproperty_idx: ["user_id", "coproperty_id"],
	security_alert_raised_by_coproperty_idx: [
		"raised_by_user_id",
		"coproperty_id",
	],
	memberships_management_company_idx: ["management_company_id"],
	membership_invitation_management_company_idx: ["management_company_id"],
	coproperty_management_coproperty_company_idx: [
		"coproperty_id",
		"management_company_id",
	],
};

describe.skipIf(!DB_TESTS)(
	"RF-164 (#436): the enumerated FK/coproperty indexes exist",
	() => {
		test("each RF-164 index exists with exactly the expected leading columns", async () => {
			const allRows = await db.execute<{
				indexname: string;
				indexdef: string;
			}>(sql`
      select indexname, indexdef from pg_indexes where schemaname = 'public'`);
			const rows = allRows.filter((r) =>
				Object.hasOwn(RF164_INDEXES, r.indexname),
			);
			const byName = new Map(rows.map((r) => [r.indexname, r.indexdef]));
			const offenders: string[] = [];
			for (const [name, columns] of Object.entries(RF164_INDEXES)) {
				const def = byName.get(name);
				if (!def) {
					offenders.push(`${name}: missing`);
					continue;
				}
				const cols = /\(([^)]*)\)\s*$/
					.exec(def)?.[1]
					?.split(",")
					.map((c) => c.trim().replaceAll('"', ""));
				if (JSON.stringify(cols) !== JSON.stringify(columns))
					offenders.push(
						`${name}: columns ${cols?.join(", ")} != ${columns.join(", ")}`,
					);
			}
			expect(offenders).toEqual([]);
		});
	},
);

// The RF-166 membership FKs (migration 0144).
const RF166_CONSTRAINTS = [
	"work_task_assignee_member_fk",
	"pqrs_assignee_member_fk",
	"sac_ticket_assignee_member_fk",
	"wifi_credential_user_member_fk",
	"push_subscription_user_member_fk",
	"recording_consent_user_member_fk",
	"security_alert_raised_by_member_fk",
] as const;

const RF_ROLLBACK = Symbol("rf161-167-rollback");

/** Runs fn in one owner transaction that always rolls back (append-only tables cannot be cleaned up). */
async function rfRolledBack<T>(fn: (tx: DbTx) => Promise<T>): Promise<T> {
	let out: T | undefined;
	try {
		await db.transaction(async (tx) => {
			out = await fn(tx);
			throw RF_ROLLBACK;
		});
	} catch (err) {
		if (err !== RF_ROLLBACK) throw err;
	}
	return out as T;
}

/** Runs fn as the app role with the given user/coproperty inside a savepoint that is always undone. */
async function rfAsApp<T>(
	tx: DbTx,
	userId: string,
	copropertyId: string,
	fn: (tx: DbTx) => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; error: unknown }> {
	const sp = `rf_${randomUUID().replaceAll("-", "")}`;
	await tx.execute(sql.raw(`savepoint ${sp}`));
	try {
		await tx.execute(sql`set local role ${sql.identifier(RLS_APP_ROLE)}`);
		await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
		await tx.execute(
			sql`select set_config('app.coproperty_id', ${copropertyId}, true)`,
		);
		const value = await fn(tx);
		return { ok: true, value };
	} catch (error) {
		return { ok: false, error };
	} finally {
		await tx.execute(sql.raw(`rollback to savepoint ${sp}`));
		await tx.execute(sql.raw(`release savepoint ${sp}`));
	}
}

function rfCount(rows: unknown): number {
	return Number((rows as { n: number }[])[0]?.n ?? 0);
}

function rfErrorText(err: unknown): string {
	let cur: unknown = err;
	const parts: string[] = [];
	for (let depth = 0; cur && depth < 6; depth++) {
		if (cur instanceof Error) parts.push(cur.message);
		cur = (cur as { cause?: unknown }).cause;
	}
	return parts.join(" | ");
}

describe.skipIf(!DB_TESTS)(
	"RF-162/163/166/167 (#434, #435, #438, #439): behavioral probes in a rolled-back transaction",
	() => {
		beforeAll(async () => {
			await resetOperationsFixtures();
			await resetApprovalFixtures();
			// The probes name ALPHA (member of A) and BETA (member of B only) as FK subjects (RF-166).
			await ensureDevMemberships();
		});

		test("RF-163: a support session on B reads B's space_node under an A scope, but not B's wifi_credential", async () => {
			const operator = `rf163-operator-${randomUUID()}`;
			const nodeId = randomUUID();
			const username = `rf163${randomUUID().slice(0, 8)}`;
			await rfRolledBack(async (tx) => {
				await tx.execute(sql`
        insert into "user" (id, name, email, email_verified, created_at, updated_at)
        values (${operator}, 'RF163 Op', ${operator + "@test.local"}, true, now(), now())
        on conflict (id) do nothing`);
				// Owner insert under FORCE (the RF-161 owner policy), then the session under its operator policy (0081).
				await tx.execute(
					sql`insert into platform_role_grant (user_id, role) values (${operator}, 'platform_support') on conflict do nothing`,
				);
				await tx.execute(
					sql`select set_config('app.user_id', ${operator}, true)`,
				);
				await enterOwnerTenantScope(tx, DEV_COPROPERTY_B);
				await tx.execute(sql`
        insert into platform_support_session (operator_user_id, coproperty_id, reason, started_at, expires_at)
        values (${operator}, ${DEV_COPROPERTY_B}::uuid, 'soporte de prueba rf163', now(), now() + interval '1 hour')`);
				await tx.execute(sql`
        insert into space_node (id, coproperty_id, kind, code, name, depth)
        values (${nodeId}::uuid, ${DEV_COPROPERTY_B}::uuid, 'piso', 'RF163B', 'Nodo de prueba', 1)`);
				await tx.execute(sql`
        insert into wifi_credential (coproperty_id, user_id, username, password_hash)
        values (${DEV_COPROPERTY_B}::uuid, ${DEV_USER_BETA}, ${username}, ${"x".repeat(60)})`);

				// As the operator scoped to A (the wrong tenant), the support policy admits B's space_node row...
				const seenNode = await rfAsApp(tx, operator, DEV_COPROPERTY_A, (t) =>
					t.execute(
						sql`select count(*)::int as n from space_node where id = ${nodeId}::uuid`,
					),
				);
				expect(seenNode.ok && rfCount(seenNode.value)).toBe(1);
				// ...but wifi_credential is excluded from support reads, so B's credential stays invisible.
				const seenWifi = await rfAsApp(tx, operator, DEV_COPROPERTY_A, (t) =>
					t.execute(
						sql`select count(*)::int as n from wifi_credential where username = ${username}`,
					),
				);
				expect(seenWifi.ok && rfCount(seenWifi.value)).toBe(0);
				// Control: a B member scoped to B reads its own credential.
				const ownWifi = await rfAsApp(
					tx,
					DEV_USER_BETA,
					DEV_COPROPERTY_B,
					(t) =>
						t.execute(
							sql`select count(*)::int as n from wifi_credential where username = ${username}`,
						),
				);
				expect(ownWifi.ok && rfCount(ownWifi.value)).toBe(1);
			});
		});

		test("RF-162: membership_invitation_by_token clears the token GUC before returning", async () => {
			const tokenHash = `rf162-${randomUUID()}`;
			await rfRolledBack(async (tx) => {
				await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
				await tx.execute(sql`
        insert into membership_invitation (coproperty_id, management_company_id, email, roles, token_hash, expires_at, created_by)
        values (${DEV_COPROPERTY_A}::uuid, ${DEV_MANAGEMENT_COMPANY_ID}::uuid, ${`rf162-${randomUUID()}@test.local`},
                array['residente'], ${tokenHash}, now() + interval '1 day', ${DEV_USER_ALPHA})`);
				const looked = await rfAsApp(tx, DEV_USER_ALPHA, "", (t) =>
					t.execute(
						sql`select count(*)::int as n from membership_invitation_by_token(${tokenHash})`,
					),
				);
				expect(looked.ok && rfCount(looked.value)).toBe(1);
				// Same app-role transaction, no tenant scope: the GUC is cleared, so the token policy admits nothing.
				const after = await rfAsApp(tx, DEV_USER_ALPHA, "", (t) =>
					t.execute(
						sql`select count(*)::int as n from membership_invitation where token_hash = ${tokenHash}`,
					),
				);
				expect(after.ok && rfCount(after.value)).toBe(0);
			});
		});

		test("RF-166: membership FKs exist and reject a user who is not a member of the row's coproperty", async () => {
			const rows = await db.execute<{ conname: string }>(sql`
      select con.conname from pg_constraint con
        join pg_namespace n on n.oid = con.connamespace
       where n.nspname = 'public' and con.contype = 'f'`);
			const present = new Set(rows.map((r) => r.conname));
			expect(RF166_CONSTRAINTS.filter((c) => !present.has(c))).toEqual([]);

			const wifiUser = `rf166${randomUUID().slice(0, 8)}`;
			// BETA belongs to coproperty B only: naming BETA inside A must fail the membership FK, not the user FK.
			let wifiError = "";
			try {
				await rfRolledBack(async (tx) => {
					await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
					await tx.execute(sql`
          insert into wifi_credential (coproperty_id, user_id, username, password_hash)
          values (${DEV_COPROPERTY_A}::uuid, ${DEV_USER_BETA}, ${wifiUser}, ${"x".repeat(60)})`);
				});
			} catch (err) {
				wifiError = rfErrorText(err);
			}
			expect(wifiError).toContain("wifi_credential_user_member_fk");

			let taskError = "";
			try {
				await rfRolledBack(async (tx) => {
					await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
					await tx.execute(sql`
          insert into work_task (id, coproperty_id, title, status, priority, source_type, assignee_user_id)
          values (${`rf166-task-${randomUUID()}`}, ${DEV_COPROPERTY_A}::uuid, 'rf166 probe', 'todo', 'routine', 'manual', ${DEV_USER_BETA})`);
				});
			} catch (err) {
				taskError = rfErrorText(err);
			}
			expect(taskError).toContain("work_task_assignee_member_fk");

			// Members (and a null assignee, MATCH SIMPLE) still insert.
			await rfRolledBack(async (tx) => {
				await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
				await tx.execute(sql`
        insert into wifi_credential (coproperty_id, user_id, username, password_hash)
        values (${DEV_COPROPERTY_A}::uuid, ${DEV_USER_ALPHA}, ${wifiUser}, ${"x".repeat(60)})`);
				await tx.execute(sql`
        insert into work_task (id, coproperty_id, title, status, priority, source_type, assignee_user_id)
        values (${`rf166-task-${randomUUID()}`}, ${DEV_COPROPERTY_A}::uuid, 'rf166 probe', 'todo', 'routine', 'manual', ${DEV_USER_ALPHA})`);
				await tx.execute(sql`
        insert into work_task (id, coproperty_id, title, status, priority, source_type)
        values (${`rf166-task-${randomUUID()}`}, ${DEV_COPROPERTY_A}::uuid, 'rf166 unassigned', 'todo', 'routine', 'manual')`);
			});
		});

		test("RF-167: generated ids are random (no global sequence) and the old sequences are gone", async () => {
			const seqs = await db.execute<{ sequencename: string }>(sql`
      select sequencename from pg_sequences where schemaname = 'public'`);
			const names = new Set(seqs.map((r) => r.sequencename));
			expect(
				[
					"pqrs_id_seq",
					"reservation_id_seq",
					"security_incident_id_seq",
				].filter((s) => names.has(s)),
			).toEqual([]);

			const ids = await rfRolledBack(async (tx) => {
				await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
				const [pqrsA] = await tx.execute<{ id: string }>(sql`
        insert into pqrs (coproperty_id, radicado_number, subject, type_code, routed_to, status, received_at, response_days_business)
        values (${DEV_COPROPERTY_A}::uuid, 990001, 'rf167 probe', 'PQRS-PET', 'M5', 'open', now(), 15) returning id`);
				await enterOwnerTenantScope(tx, DEV_COPROPERTY_B);
				const [pqrsB] = await tx.execute<{ id: string }>(sql`
        insert into pqrs (coproperty_id, radicado_number, subject, type_code, routed_to, status, received_at, response_days_business)
        values (${DEV_COPROPERTY_B}::uuid, 990002, 'rf167 probe', 'PQRS-PET', 'M5', 'open', now(), 15) returning id`);
				await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
				const [res] = await tx.execute<{ id: string }>(sql`
        insert into reservation (coproperty_id, area_id, starts_at, ends_at, guest_count, status)
        values (${DEV_COPROPERTY_A}::uuid, 'area-bbq', now() + interval '1 day', now() + interval '1 day 1 hour', 2, 'confirmed') returning id`);
				const [inc] = await tx.execute<{ id: string }>(sql`
        insert into security_incident (coproperty_id, kind, severity, summary, status)
        values (${DEV_COPROPERTY_A}::uuid, 'novedad', 'low', 'rf167 probe', 'radicado') returning id`);
				return {
					pqrsA: pqrsA?.id,
					pqrsB: pqrsB?.id,
					res: res?.id,
					inc: inc?.id,
				};
			});
			expect(ids.pqrsA).toMatch(/^pqrs-[0-9a-f]{12}$/);
			expect(ids.pqrsB).toMatch(/^pqrs-[0-9a-f]{12}$/);
			expect(ids.pqrsA).not.toBe(ids.pqrsB);
			expect(ids.res).toMatch(/^res-[0-9a-f]{12}$/);
			expect(ids.inc).toMatch(/^inc-[0-9a-f]{12}$/);
		});
	},
);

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

		const unexplained = findings.filter(
			(f) => !(f.file in ALLOWLIST) && !(f.file in KNOWN_GAPS),
		);
		const described = unexplained.map(
			(f) =>
				`${f.file}:${f.firstLine} (imports ${f.importedTenantTables.join(", ")})`,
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
		expect({ staleAllow, staleGaps }).toEqual({
			staleAllow: [],
			staleGaps: [],
		});

		// Open findings are not silenced: each one is printed on every run.
		for (const f of findings) {
			if (f.file in KNOWN_GAPS) {
				console.warn(
					`[G-TENANT] KNOWN_GAP ${f.file}:${f.firstLine} - ${KNOWN_GAPS[f.file]}`,
				);
			}
		}
	});

	// The guard's own coverage, on synthetic sources (RF-101, #373): the regex-era blind spots must stay
	// closed — db import alias, schema namespace, and snake_case table names in SQL strings.
	test("scanner sees an aliased raw client and aliased tenant import", () => {
		const exports = new Set(["pqrs"]);
		const scan = scanSource(
			`import { db as client } from "../db/client.ts";\nimport { pqrs as p } from "../db/schema.ts";\nexport const q = () => client.select().from(p);`,
			exports,
			new Map([["pqrs", "pqrs"]]),
		);
		expect(scan.rawDbLine).toBe(3);
		expect([...scan.referencedTables]).toEqual(["pqrs"]);
	});

	test("scanner sees a local client alias and a namespace schema import", () => {
		const source = [
			`import { db } from "../db/client.ts";`,
			`import * as schema from "../db/schema.ts";`,
			`const c = db;`,
			`export const q = () => c.select().from(schema.workTask);`,
		].join("\n");
		const scan = scanSource(
			source,
			new Set(["workTask"]),
			new Map([["work_task", "workTask"]]),
		);
		expect(scan.rawDbLine).toBe(4);
		expect([...scan.referencedTables]).toEqual(["workTask"]);
	});

	test("scanner sees snake_case tenant tables in SQL templates and sql.raw strings, with no schema import", () => {
		const source = [
			`import { db } from "../db/client.ts";`,
			"export const del = (id: string) => db.execute(sql`delete from work_task where id = ${id}`);",
			`export const upd = () => db.execute(sql.raw("update common_area set name = 'x'"));`,
		].join("\n");
		const scan = scanSource(
			source,
			new Set(["workTask", "commonArea"]),
			new Map([
				["work_task", "workTask"],
				["common_area", "commonArea"],
			]),
		);
		expect(scan.rawDbLine).toBe(2);
		expect([...scan.referencedTables].sort()).toEqual([
			"commonArea",
			"workTask",
		]);
	});

	test("scanner does not flag raw access that touches no tenant table", () => {
		const source = [
			`import { db } from "../db/client.ts";`,
			`import { user } from "../db/schema.ts";`,
			`export const q = () => db.select().from(user);`,
		].join("\n");
		const scan = scanSource(
			source,
			new Set(["pqrs"]),
			new Map([["pqrs", "pqrs"]]),
		);
		expect(scan.rawDbLine).toBe(3);
		expect(scan.referencedTables.size).toBe(0);
	});

	test("scanner reports owner-scope imports from import clauses, not from comments", () => {
		const handler = [
			`import { ownerTx } from "../../tenant/owner-write.ts";`,
			`import { enterOwnerTenantScope as scope } from "../../tenant/rls.ts";`,
			`// ownerTx mentioned in a comment must not count`,
			`export const run = ownerTx;`,
		].join("\n");
		const scan = scanSource(handler, new Set(), new Map());
		expect(scan.ownerWriteImports).toEqual(["ownerTx"]);
		expect(scan.enterOwnerScopeImports).toEqual(["enterOwnerTenantScope"]);
	});

	test("scanner reports namespace-accessed enterOwnerTenantScope (guard 4b bypass shape)", () => {
		const viaNamespace = [
			`import * as rls from "../../tenant/rls.ts";`,
			`export const run = (tx: unknown, id: string) => rls.enterOwnerTenantScope(tx as never, id);`,
		].join("\n");
		const scan = scanSource(viaNamespace, new Set(), new Map());
		expect(scan.enterOwnerScopeImports).toEqual(["enterOwnerTenantScope"]);
		// Same-directory form used inside tenant/ itself (`./rls.ts`, as in tenant/owner-write.ts).
		const sameDir = `import { enterOwnerTenantScope } from "./rls.ts";\nexport const run = enterOwnerTenantScope;`;
		expect(
			scanSource(sameDir, new Set(), new Map()).enterOwnerScopeImports,
		).toEqual(["enterOwnerTenantScope"]);
	});
});

// enterOwnerTenantScope from tenant/rls.ts sets a coproperty scope with no role switch — the helper
// for owner-connection statements in seeds, fixture resets and documented owner jobs. Unlike ownerTx
// (runtime-enforced by assertOwnerHelperAllowed and statically by owner-helpers-scope.test.ts), it
// had no enforcement at all (RF-101, #373): this static half imposes that boundary. A request-path
// module importing it fails here unless listed with a reason.
const ENTER_OWNER_SCOPE_ALLOWLIST: Record<string, string> = {
	"modules/procurement/vendor-bid-integrity.ts":
		"M43 integrity audit CLI: owner connection, sets the coproperty scope per verification. Same justification as its ALLOWLIST entry in section 4.",
	"modules/procurement/vendor-bid-integrity-job.ts":
		"M43 daily integrity job: owner-connection enumeration, scoped writes inside enterOwnerTenantScope. Same justification as section 4.",
	"modules/workforce/catalog.ts":
		"M52 operator backfill: provisionWorkforceCatalog runs on the owner connection inside enterOwnerTenantScope; every request path uses provisionWorkforceCatalogTx inside withTenantContext.",
	"modules/agent-os/service.ts":
		"Platform kill-switch fan-out: the transaction sets `SET LOCAL ROLE gestiaph_app` first, then enterOwnerTenantScope per killed run only sets that run's coproperty GUC so its events land in its own stream. Operator-initiated, tenant never selects the scope.",
};

// Allowed by exact path instead of per-file entries: the fixture stores the seed/tests share and
// the owner-write module itself (every helper there scopes through it). Exact paths, not basenames
// (PR #895 review): a future production file merely named fixture-store.ts must not inherit the
// allowance. The dev seed modules stay allowed by path prefix.
const ENTER_OWNER_SCOPE_ALLOWED_PATHS = new Set([
	"tenant/owner-write.ts",
	"tenant/rls.ts",
	"modules/operations/fixture-store.ts",
	"modules/governance/fixture-store.ts",
	"modules/signatures/fixture-store.ts",
]);

function enterOwnerScopeAllowedByPath(file: string): boolean {
	if (file.startsWith("db/seed/")) return true;
	return ENTER_OWNER_SCOPE_ALLOWED_PATHS.has(file);
}

describe("G-TENANT 4b: enterOwnerTenantScope stays out of production handlers (RF-101)", () => {
	test("enterOwnerTenantScope is imported only by test infra, seed, fixtures or allowlisted owner paths", () => {
		const offenders: string[] = [];
		const flagged = new Set<string>();
		for (const full of listSourceFiles(API_SRC)) {
			const file = relative(API_SRC, full).split(sep).join("/");
			const scan = scanSource(readFileSync(full, "utf8"), new Set(), new Map());
			if (scan.enterOwnerScopeImports.length === 0) continue;
			flagged.add(file);
			if (
				enterOwnerScopeAllowedByPath(file) ||
				file in ENTER_OWNER_SCOPE_ALLOWLIST
			)
				continue;
			offenders.push(`${file} (imports enterOwnerTenantScope)`);
		}
		expect(offenders).toEqual([]);
		// Stale entries fail, so the allowance cannot rot.
		const stale = Object.keys(ENTER_OWNER_SCOPE_ALLOWLIST).filter(
			(f) => !flagged.has(f),
		);
		expect(stale).toEqual([]);
	});
});

// ---------------------------------------------------------------------------------------------------------------------

type Queryable = Pick<DbTx, "execute">;

async function tenantTableInventory(): Promise<InventoryRow[]> {
	const rows = await tenantTableRows();
	return rows.filter((r) => !(r.table_name in NO_RLS_TENANT_TABLES));
}

async function tenantTableRows(): Promise<InventoryRow[]> {
	const rows = await db.execute<{
		table_name: string;
		column_name: string;
		rls_enabled: boolean;
		policy_count: number;
	}>(sql`
    select c.relname as table_name,
           col.column_name,
           c.relrowsecurity as rls_enabled,
           (select count(*)::int from pg_policies p
             where p.schemaname = 'public' and p.tablename = c.relname) as policy_count
      from information_schema.columns col
      join pg_namespace n on n.nspname = col.table_schema
      join pg_class c on c.relnamespace = n.oid and c.relname = col.table_name and c.relkind = 'r'
     where col.table_schema = 'public'
     order by c.relname, col.column_name
  `);
	// One row per table: a table counts when any of its columns is the tenant key (renamed keys included).
	const byTable = new Map<string, InventoryRow>();
	for (const row of rows) {
		if (!isTenantKeyColumn(row.table_name, row.column_name)) continue;
		byTable.set(row.table_name, {
			table_name: row.table_name,
			rls_enabled: row.rls_enabled,
			policy_count: row.policy_count,
		});
	}
	return [...byTable.values()];
}

async function countRows(
	q: Queryable,
	table: string,
	excludeGlobal = false,
): Promise<number> {
	const predicate =
		excludeGlobal && GLOBAL_ROW_PREDICATES[table]
			? sql.raw(GLOBAL_ROW_PREDICATES[table])
			: null;
	const where = predicate ? sql` where not (${predicate})` : sql``;
	const [row] = await q.execute<{ n: number }>(
		sql`select count(*)::int as n from ${sql.identifier(table)}${where}`,
	);
	return row?.n ?? 0;
}

/** SQLSTATE 42501 (insufficient_privilege), as surfaced by the driver. */
function isPermissionDenied(err: unknown): boolean {
	const text =
		err instanceof Error
			? `${err.message} ${String(err.cause ?? "")} ${String(err)}`
			: String(err);
	return /permission denied/i.test(text) || /\b42501\b/.test(text);
}
