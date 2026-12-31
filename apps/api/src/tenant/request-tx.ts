import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { errorResponse } from "./errors.ts";
import { resolveSessionCaller } from "./guard.ts";
import {
  assertMembershipHeldInTx,
  enterDerivedTenantScope,
  isTenantScopeDenied,
  RLS_APP_ROLE,
  type DbTx,
} from "./rls.ts";
import type { CopropertyRole, TenantContext } from "./types.ts";

/**
 * One database transaction per tenant request (production path).
 *
 * Inside the transaction: derive the caller's identity in the database from the opaque session token
 * (app_enter_tenant_scope, ADR-036 B' slice, migration 0137), switch to the RLS role, then run `handler` on the same
 * `tx`: commit when it resolves, rollback and rethrow when it throws. Transaction-local settings end at commit or
 * rollback, so a pooled connection never carries one request's tenant into the next.
 *
 * Session and header failures return 401/400 before any transaction opens. A token or membership refusal returns 403
 * after the transaction rolls back (the function raises, so nothing it set survives).
 */
export async function withTenantRequest<T>(
  request: Request,
  handler: (tx: DbTx, ctx: TenantContext) => Promise<T>,
): Promise<T | Response> {
  const caller = await resolveSessionCaller(request);
  if (caller instanceof Response) return caller;

  try {
    return await db.transaction(async (tx) => {
      // The app role is the only caller: the API login reaches data only through it (app-login-role test).
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      const scope = await enterDerivedTenantScope(tx, caller.sessionToken, caller.copropertyId);
      const result = await handler(tx, {
        userId: scope.userId,
        copropertyId: scope.copropertyId,
        managementCompanyId: scope.managementCompanyId,
        roles: scope.roles as CopropertyRole[],
        principalKind: "human",
      });
      // GES-62 / #357: a membership revoked during the request refuses its writes (FOR SHARE until commit).
      await assertMembershipHeldInTx(tx, scope);
      return result;
    });
  } catch (err) {
    if (isTenantScopeDenied(err)) return errorResponse("forbiddenCoproperty");
    throw err;
  }
}
