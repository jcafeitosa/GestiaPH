import { AsyncLocalStorage } from "node:async_hooks";
import { db } from "../db/client.ts";
import { sql } from "drizzle-orm";

/** Non-owner, non-superuser role created by db/migrations/0001_tenant_rls.sql. RLS applies to it. */
export const RLS_APP_ROLE = "gestiaph_app";

export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type TenantScope = {
  userId: string;
  copropertyId: string;
  managementCompanyId: string;
};

/**
 * Sets app.user_id (transaction-local) and switches to the RLS role for the rest of the
 * transaction. Must run first inside a transaction. The role switch makes policies apply
 * even when the connection itself is privileged.
 */
export async function enterUserContext(tx: DbTx, userId: string): Promise<void> {
  await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
  await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
}

/** Sets the tenant variables (transaction-local). Requires enterUserContext first. */
export async function enterTenantContext(tx: DbTx, scope: TenantScope): Promise<void> {
  await tx.execute(
    sql`select set_config('app.coproperty_id', ${scope.copropertyId}, true)`,
  );
  await tx.execute(
    sql`select set_config('app.management_company_id', ${scope.managementCompanyId}, true)`,
  );
}

/**
 * Runs `fn` in one transaction with the RLS session variables set (transaction-local),
 * and switches to the RLS role so policies are enforced even for privileged connections.
 * Without context (no set_config) policies evaluate to NULL and return no rows (fail closed).
 */
/**
 * The transaction of the tenant request in progress (criterion 2, G-TENANT: one transaction per request). Opened by
 * runInRequestTx around each tenant handler in app.ts. withTenantContext and withUserContext called inside it join that
 * transaction through a savepoint, so one request commits or rolls back as a whole and a caught error inside it does
 * not abort the rest of the request.
 */
const requestTx = new AsyncLocalStorage<DbTx>();

export function runInRequestTx<T>(fn: () => T | Promise<T>): Promise<T> {
  return db.transaction((tx) => requestTx.run(tx, async () => fn()));
}

/**
 * System tenant context for a verified machine event (Wompi webhook): app role
 * plus the coproperty GUC, with no user. Used only where the caller proved the
 * tenant from signed data (the reference embeds the coproperty id); policies
 * that need app.user_id stay closed.
 */
export function withSystemTenantContext<T>(
  copropertyId: string,
  fn: (tx: DbTx) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
    await tx.execute(sql`select set_config('app.coproperty_id', ${copropertyId}, true)`);
    return fn(tx);
  });
}

export function withUserContext<T>(
  userId: string,
  fn: (tx: DbTx) => Promise<T>,
): Promise<T> {
  const outer = requestTx.getStore();
  if (outer) {
    return outer.transaction((sub) =>
      requestTx.run(sub, async () => {
        await enterUserContext(sub, userId);
        return fn(sub);
      }),
    );
  }
  return db.transaction(async (tx) => {
    await enterUserContext(tx, userId);
    return fn(tx);
  });
}

/** Sets the transaction-local tenant session variables, without the role switch. Call inside a transaction only. */
export async function setTenantScope(tx: DbTx, scope: TenantScope): Promise<void> {
  await tx.execute(sql`select set_config('app.user_id', ${scope.userId}, true)`);
  await enterTenantContext(tx, scope);
}

export function withTenantContext<T>(
  scope: TenantScope,
  fn: (tx: DbTx) => Promise<T>,
): Promise<T> {
  const outer = requestTx.getStore();
  if (outer) {
    return outer.transaction((sub) =>
      requestTx.run(sub, async () => {
        await enterUserContext(sub, scope.userId);
        await enterTenantContext(sub, scope);
        return fn(sub);
      }),
    );
  }
  return db.transaction(async (tx) => {
    await enterUserContext(tx, scope.userId);
    await enterTenantContext(tx, scope);
    return fn(tx);
  });
}

/**
 * Tenant scope for owner-connection statements: seeds and dev/test resets only. It sets app.coproperty_id without the
 * role switch. Since migration 0020 (FORCE ROW LEVEL SECURITY) the table owner is subject to the tenant policies, so
 * an owner statement on a tenant table without this scope sees and writes no rows. Call inside a transaction.
 */
export async function enterOwnerTenantScope(tx: DbTx, copropertyId: string): Promise<void> {
  await tx.execute(sql`select set_config('app.coproperty_id', ${copropertyId}, true)`);
}
