// Row locks that replace the pg_advisory_xact_lock calls of tenant code (#286).
//
// Why not advisory locks: the key of an advisory lock is visible to every role in pg_locks and any session can take it, so a
// tenant holding the key of another tenant (pqrs:<id>, reservation:<id>:<area>) stalls that tenant's writes. A row lock does
// not have this problem. SELECT ... FOR NO KEY UPDATE / FOR KEY SHARE needs UPDATE on at least one column of the table, which
// gestiaph_app has on coproperties (column display_name, migration 0085), reservation, pqrs, work_task and unit. The row must
// also pass the table's FORCE ROW LEVEL SECURITY policies: a row of another tenant is filtered out before it is locked, so the
// query returns no row and never waits on that tenant. The only policy of coproperties that allows writes is
// coproperties_tenant_isolation (id = app.coproperty_id); the platform read policies are SELECT-only.
//
// Mode choice (PostgreSQL lock matrix):
// - "no key update" is the default. It conflicts with itself and with "update"/"share", but NOT with "key share", which is
//   the lock every INSERT into a table with a foreign key to the row takes. A FOR UPDATE here would stall all inserts of the
//   tenant while the transaction is open, and two requests that each inserted a child row before locking would deadlock.
// - "key share" is the cheap shared side of a guard (many holders, no conflict with "no key update").
// - "update" is the exclusive side that must wait for every "key share" holder.
import { and, eq, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { coproperties } from "../db/schema.ts";
import type { DbTx } from "./rls.ts";

export type RowLockMode = "key share" | "no key update" | "update";

/** The row to lock was not visible to the tenant (wrong scope, unknown id). Serialization would silently vanish, so fail. */
export class RowLockError extends Error {
  constructor(readonly what: string) {
    super(`row_lock_target_not_found: ${what}`);
    this.name = "RowLockError";
  }
}

/**
 * Locks exactly one row until the end of the transaction. Throws unless exactly one row came back: a lock on zero rows
 * succeeds without locking anything, which would turn a serialization point into a silent no-op.
 */
export async function lockRow(
  tx: DbTx,
  table: PgTable,
  idColumn: PgColumn,
  id: string,
  what: string,
  mode: RowLockMode = "no key update",
  scope?: SQL,
): Promise<void> {
  const rows = await tx
    .select({ id: idColumn })
    .from(table)
    .where(scope ? and(eq(idColumn, id), scope) : eq(idColumn, id))
    .for(mode);
  if (rows.length !== 1) throw new RowLockError(what);
}

/**
 * Locks the tenant's own coproperties row, the anchor for locks that have no finer owner row. RLS shows the caller only the
 * row of its own coproperty, so no other tenant can take or wait on this lock.
 */
export function lockCopropertyRow(tx: DbTx, copropertyId: string, mode: RowLockMode = "no key update"): Promise<void> {
  return lockRow(tx, coproperties, coproperties.id, copropertyId, "coproperty", mode);
}
