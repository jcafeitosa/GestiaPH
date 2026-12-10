// Test fixtures only. A write on the owner connection to a tenant table runs under FORCE RLS (migration 0020), so it
// needs one coproperty's scope. Production writes never run here: they go through withTenantContext as gestiaph_app.
import { db } from "../db/client.ts";
import { enterOwnerTenantScope, type DbTx } from "./rls.ts";

export function ownerTx<T>(copropertyId: string, fn: (tx: DbTx) => Promise<T> | T): Promise<T> {
  return db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, copropertyId);
    return fn(tx);
  });
}
