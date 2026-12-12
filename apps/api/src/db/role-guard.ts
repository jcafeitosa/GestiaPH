// Boot guard for the database role the API connects as (G-TENANT). A superuser or a BYPASSRLS role skips RLS even
// under FORCE, so every tenant policy becomes a no-op. Production refuses to start in that case; dev and test only warn,
// so a local .env that still points at the superuser does not break the suite. See docs/ops/runbook-db-owner-role.md.
// Kept free of db/client.ts imports so the check is unit-testable with a fake query runner.

export const CURRENT_ROLE_UNSAFE_QUERY =
  "SELECT rolsuper OR rolbypassrls AS unsafe FROM pg_roles WHERE rolname = current_user";

export type RoleRow = { unsafe: boolean | null };

/** Runs one parameterless statement and returns its rows. The server passes a drizzle-backed runner. */
export type RunRoleQuery = (statement: string) => Promise<RoleRow[]>;

/** True when the current role is a superuser or BYPASSRLS, or when the answer is missing (fail closed). */
export async function isCurrentRoleUnsafe(run: RunRoleQuery): Promise<boolean> {
  const rows = await run(CURRENT_ROLE_UNSAFE_QUERY);
  return rows[0]?.unsafe !== false;
}

export const UNSAFE_ROLE_MESSAGE =
  "database role is a superuser or has BYPASSRLS, so RLS does not apply (G-TENANT). " +
  "Connect as the non-superuser owner gestiaph_owner (see docs/ops/runbook-db-owner-role.md)";

export interface AssertApiDatabaseRoleOptions {
  run: RunRoleQuery;
  /** Resolved NODE_ENV from env.ts: "production" aborts, anything else only warns. */
  nodeEnv: string;
  warn?: (message: string) => void;
}

export async function assertApiDatabaseRole({ run, nodeEnv, warn = console.warn }: AssertApiDatabaseRoleOptions): Promise<void> {
  if (!(await isCurrentRoleUnsafe(run))) return;
  if (nodeEnv === "production") throw new Error(`refusing to start: ${UNSAFE_ROLE_MESSAGE}`);
  warn(`warning: ${UNSAFE_ROLE_MESSAGE}`);
}
