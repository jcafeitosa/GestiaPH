import { db } from "../db/client.ts";
import { getSessionForRequest } from "../auth/session.ts";
import { errorResponse } from "./errors.ts";
import { resolveSessionCaller, selectMembership } from "./guard.ts";
import { enterAppRole, type DbTx } from "./rls.ts";
import { enterSessionContext } from "./session-context.ts";
import type { CopropertyRole, TenantContext } from "./types.ts";

/**
 * One database transaction per tenant request (production path).
 *
 * Inside the transaction: switch to the RLS role, then let the database derive the tenant context
 * from the opaque session token (ADR-036 stage 2 / B' slice, migration 0135): app_enter_session_context
 * validates the session, the membership and the ACTIVE management link, and sets app.user_id,
 * app.coproperty_id and app.management_company_id. The caller's X-Coproperty-Id selects what is
 * validated; it is never trusted on its own. `handler` runs on the same `tx`: commit when it resolves,
 * rollback and rethrow when it throws. Transaction-local settings end at commit or rollback, so a pooled
 * connection never carries one request's tenant into the next.
 *
 * Session and header failures return 401/400 before any transaction opens. An unknown membership
 * returns 403 from inside the transaction (no writes, commits empty).
 */
export async function withTenantRequest<T>(
  request: Request,
  handler: (tx: DbTx, ctx: TenantContext) => Promise<T>,
): Promise<T | Response> {
  const caller = await resolveSessionCaller(request);
  if (caller instanceof Response) return caller;
  // The raw token is the credential the database checks; it never leaves this process.
  const session = await getSessionForRequest(request);
  const sessionToken = session?.session.token;
  if (!sessionToken) return errorResponse("unauthenticated");

  return db.transaction(async (tx) => {
    await enterAppRole(tx);
    const scope = await enterSessionContext(tx, sessionToken, caller.copropertyId);
    if (!scope) return errorResponse("forbiddenCoproperty");

    // The context is already derived and set; this read only fetches the roles for the handler.
    const rows = await selectMembership(tx, scope.userId, scope.copropertyId);
    const m = rows[0];
    if (!m) return errorResponse("forbiddenCoproperty");

    return handler(tx, {
      userId: scope.userId,
      copropertyId: scope.copropertyId,
      managementCompanyId: scope.managementCompanyId,
      roles: m.roles as CopropertyRole[],
      principalKind: "human",
    });
  });
}
