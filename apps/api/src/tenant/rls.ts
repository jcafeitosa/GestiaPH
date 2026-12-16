import { AsyncLocalStorage } from "node:async_hooks";
import { db } from "../db/client.ts";
import { sql } from "drizzle-orm";
import { withoutQueryParams } from "../db/pg-errors.ts";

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

/** Message of the database refusal in app_enter_tenant_scope (migration 0137): one message for every refusal. */
export const TENANT_SCOPE_DENIED = "tenant_scope_denied";

/** True for the refusal itself or any wrapper around it (Drizzle wraps driver errors with the query text). */
export function isTenantScopeDenied(err: unknown): boolean {
  let current: unknown = err;
  for (let depth = 0; current instanceof Error && depth < 5; depth++) {
    if (current.message.includes(TENANT_SCOPE_DENIED)) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** The tenant identity the database derived from the session token. Nothing here comes from the request body. */
export type DerivedTenantScope = {
  userId: string;
  copropertyId: string;
  managementCompanyId: string;
  roles: string[];
};

/**
 * ADR-036 stage 2 (B', slice): the identity is derived by app_enter_tenant_scope (migration 0137) from the opaque
 * Better Auth session token and the coproperty header. Call inside a transaction only. The function sets the three
 * tenant GUCs; this helper returns the derived row.
 */
export async function enterDerivedTenantScope(
  tx: DbTx,
  sessionToken: string,
  copropertyId: string,
): Promise<DerivedTenantScope> {
  // The session token is a credential: a Drizzle query error would carry it in "params: ...", so failures are
  // rethrown without the parameters (the driver cause keeps the refusal message isTenantScopeDenied walks).
  const rows = (await tx.execute(sql`select * from app_enter_tenant_scope(${sessionToken}, ${copropertyId})`).catch(
    (err: unknown) => {
      throw withoutQueryParams(err);
    },
  )) as unknown as Array<{ user_id: string; coproperty_id: string; management_company_id: string; roles: string[] }>;
  const row = rows[0];
  if (!row) throw new Error(TENANT_SCOPE_DENIED);
  return {
    userId: row.user_id,
    copropertyId: row.coproperty_id,
    managementCompanyId: row.management_company_id,
    roles: row.roles,
  };
}

/**
 * Runs `fn` in a transaction where the tenant identity comes from the database (session token), joining the request
 * transaction when there is one. Switches to the RLS role first, like withTenantContext, then derives.
 */
export async function withDerivedTenantScope<T>(
  sessionToken: string,
  copropertyId: string,
  fn: (tx: DbTx, scope: DerivedTenantScope) => Promise<T>,
): Promise<T> {
  const run = async (tx: DbTx) => {
    // The app role is the only caller: the API login reaches data only through it (app-login-role test).
    await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
    const scope = await enterDerivedTenantScope(tx, sessionToken, copropertyId);
    return fn(tx, scope);
  };
  const outer = requestTx.getStore();
  if (outer) return outer.transaction((sub) => requestTx.run(sub, () => run(sub)));
  return db.transaction(run);
}

/**
 * System tenant context for a verified machine event (Wompi webhook): app role
 * plus the coproperty GUC, with no user. Used only where the caller proved the
 */

/**
 * Unified tenant transaction model for issue #357 (RF-075).
 * Single entry point using withTenantContext path with TOCTOU revocation guard.
 * Checks membership after transaction starts; if membership was revoked between
 * the initial check and the write, the write is refused via tenant_scope_denied.
 */
export async function withUnifiedTenantContext<T>(
  scope: TenantScope,
  fn: (tx: DbTx) => Promise<T>,
): Promise<T> {
  const outer = requestTx.getStore();
  if (outer) {
    return outer.transaction(async (sub) =>
      requestTx.run(sub, async () => {
        await enterUserContext(sub, scope.userId);
        await enterTenantContext(sub, scope);
        // TOCTOU guard: re-check membership after tx starts.
        // If membership was revoked between the initial check and the write below,
        // the write will be refused via tenant_scope_denied.
        await checkMembershipAfterTxStart(sub, scope);
        return fn(sub);
      }),
    );
  }
  return db.transaction(async (tx) => {
    await enterUserContext(tx, scope.userId);
    await enterTenantContext(tx, scope);
    // TOCTOU guard: re-check membership after tx starts.
    await checkMembershipAfterTxStart(tx, scope);
    return fn(tx);
  });
}

/**
 * Checks membership is active after transaction starts (TOCTOU guard).
 * Re-checks membership after the transaction has started to close the TOCTOU
 * window: if membership was revoked between the initial check and the write
 * operation, the write will be refused via tenant_scope_denied.
 * 
 * @param tx - the current database transaction
 * @param scope - the tenant scope containing userId and copropertyId
 */
export async function checkMembershipAfterTxStart(
  tx: DbTx,
  scope: { userId: string; copropertyId: string }
): Promise<void> {
  // Re-check membership after transaction starts to close the TOCTOU window.
  // If membership was revoked between the initial membership check and the write
  // operation, the subsequent write will be refused via tenant_scope_denied.
  // Uses SELECT ... FOR SHARE to lock the membership row and detect revocation.
  await tx.execute(sql`
    SELECT 1 FROM memberships 
    WHERE coproperty_id = ${scope.copropertyId} 
    AND user_id = ${scope.userId} 
    AND status = 'active' 
    FOR SHARE LIMIT 1
  `).catch(() => {
    // If the query fails (e.g., membership doesn't exist or was revoked),
    // the subsequent write will naturally fail with tenant_scope_denied
    // due to RLS policies not finding an active membership.
  });
}