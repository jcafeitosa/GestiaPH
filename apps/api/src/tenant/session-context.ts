import { sql } from "drizzle-orm";
import type { DbTx, TenantScope } from "./rls.ts";

/**
 * B' slice of ADR-036 stage 2: the database derives the tenant scope from the opaque Better Auth session
 * token, validates the membership and the ACTIVE coproperty_management link, and sets the tenant GUCs
 * (app.user_id, app.coproperty_id, app.management_company_id) in one definer function. The caller supplies
 * no user id and no management company, and a refused derivation sets nothing.
 *
 * Returns the derived scope, or null when the token is invalid/expired or the user has no membership under
 * an ACTIVE link in that coproperty. Must run inside a transaction, after enterAppRole.
 */
export async function enterSessionContext(
  tx: DbTx,
  sessionToken: string,
  copropertyId: string,
): Promise<TenantScope | null> {
  let rows: Array<{ user_id: string; coproperty_id: string; management_company_id: string }> | undefined;
  try {
    rows = (await tx.execute(
      sql`select user_id, coproperty_id, management_company_id from app_enter_session_context(${sessionToken}, ${copropertyId}::uuid)`,
    )) as unknown as Array<{ user_id: string; coproperty_id: string; management_company_id: string }>;
  } catch (err) {
    // The driver error carries the statement parameters, and one of them is the session token: rethrow
    // with the SQLSTATE only, never the message or the parameters.
    const code = (err as { code?: string; cause?: { code?: string } }).cause?.code ?? (err as { code?: string }).code;
    throw new Error(`app_enter_session_context failed${code ? ` (${code})` : ""}`);
  }
  const row = rows[0];
  if (!row) return null;
  return {
    userId: row.user_id,
    copropertyId: row.coproperty_id,
    managementCompanyId: row.management_company_id,
  };
}
