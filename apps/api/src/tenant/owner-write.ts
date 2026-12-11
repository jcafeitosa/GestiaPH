// Fixtures, dev seed and tests only. A write on the owner connection to a tenant table runs under FORCE RLS (migration
// 0020), so it needs one coproperty's scope. Production writes never run here: they go through withTenantContext as gestiaph_app.
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { copropertyManagements, coproperties, managementCompanies } from "../db/schema.ts";
import { enterOwnerTenantScope, type DbTx } from "./rls.ts";

export function ownerTx<T>(copropertyId: string, fn: (tx: DbTx) => Promise<T> | T): Promise<T> {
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

type ManagementCompanyRow = typeof managementCompanies.$inferInsert;
type CopropertyRow = typeof coproperties.$inferInsert;

/**
 * Root rows of the tenant tree carry their tenant key as their own id. Under FORCE RLS (migration 0084) the owner may
 * insert a management company only with app.management_company_id set to its id, and a coproperty only with
 * app.coproperty_id set to its id. One transaction per row. Existing rows are left as they are.
 */
export async function ownerInsertManagementCompanies(rows: ManagementCompanyRow | ManagementCompanyRow[]): Promise<void> {
  for (const row of Array.isArray(rows) ? rows : [rows]) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.management_company_id', ${row.id ?? ""}, true)`);
      await tx.insert(managementCompanies).values(row).onConflictDoNothing();
    });
  }
}

export async function ownerInsertCoproperties(rows: CopropertyRow | CopropertyRow[]): Promise<void> {
  for (const row of Array.isArray(rows) ? rows : [rows]) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${row.id ?? ""}, true)`);
      await tx.insert(coproperties).values(row).onConflictDoNothing();
    });
  }
}
