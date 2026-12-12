// Fixtures, dev seed and tests only. A write on the owner connection to a tenant table runs under FORCE RLS (migration
// 0020), so it needs one coproperty's scope. Production writes never run here: they go through withTenantContext as gestiaph_app.
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { isBunTestRuntime } from "../db/runtime.ts";
import { copropertyManagements, coproperties, managementCompanies } from "../db/schema.ts";
import { enterOwnerTenantScope, type DbTx } from "./rls.ts";

// CISO condition (2026-12-11): the owner connection writes only from tests and the dev seed. Production refuses always.
// The seed opts in with markDevSeedProcess(), a module flag in this process. An environment variable is not used:
// the API process inherits the environment, so an env flag could reach it.
let devSeedProcess = false;

export function markDevSeedProcess(): void {
  devSeedProcess = true;
}

export function assertOwnerHelperAllowed(): void {
  if (process.env.NODE_ENV === "production") throw new Error("owner helpers are disabled in production");
  if (isBunTestRuntime() || devSeedProcess) return;
  throw new Error("owner helpers run only in tests and the dev seed");
}

export function ownerTx<T>(copropertyId: string, fn: (tx: DbTx) => Promise<T> | T): Promise<T> {
  assertOwnerHelperAllowed();
  return db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, copropertyId);
    return fn(tx);
  });
}

/**
 * ACTIVE link between a coproperty and its management company, written on the owner connection (the platform operator's
 * path, migration 0084). Memberships may name the company only while this link exists (migration 0085). Idempotent.
 */
export function ownerLinkActive(copropertyId: string, managementCompanyId: string): Promise<void> {
  return ownerTx(copropertyId, async (tx) => {
    await tx
      .insert(copropertyManagements)
      .values({ managementCompanyId, copropertyId, status: "ACTIVE" })
      .onConflictDoNothing();
  });
}

/**
 * Coproperties and their active management link, in that order. Memberships that name a management company need an
 * ACTIVE coproperty_management link (migration 0085, memberships_active_link_insert), so test fixtures use this helper.
 */
export async function ownerInsertCopropertiesLinked(rows: CopropertyRow | CopropertyRow[]): Promise<void> {
  const list = Array.isArray(rows) ? rows : [rows];
  await ownerInsertCoproperties(list);
  for (const row of list) {
    if (row.managementCompanyId) await ownerLinkActive(row.id as string, row.managementCompanyId as string);
  }
}

type ManagementCompanyRow = typeof managementCompanies.$inferInsert;
type CopropertyRow = typeof coproperties.$inferInsert;

/**
 * Root rows of the tenant tree carry their tenant key as their own id. Under FORCE RLS (migration 0084) the owner may
 * insert a management company only with app.management_company_id set to its id, and a coproperty only with
 * app.coproperty_id set to its id. One transaction per row. Existing rows are left as they are.
 */
export async function ownerInsertManagementCompanies(rows: ManagementCompanyRow | ManagementCompanyRow[]): Promise<void> {
  assertOwnerHelperAllowed();
  for (const row of Array.isArray(rows) ? rows : [rows]) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.management_company_id', ${row.id ?? ""}, true)`);
      await tx.insert(managementCompanies).values(row).onConflictDoNothing();
    });
  }
}

export async function ownerInsertCoproperties(rows: CopropertyRow | CopropertyRow[]): Promise<void> {
  assertOwnerHelperAllowed();
  for (const row of Array.isArray(rows) ? rows : [rows]) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${row.id ?? ""}, true)`);
      await tx.insert(coproperties).values(row).onConflictDoNothing();
    });
  }
}
