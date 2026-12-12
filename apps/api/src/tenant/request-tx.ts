import { db } from "../db/client.ts";
import { errorResponse } from "./errors.ts";
import { resolveSessionCaller, selectMembership } from "./guard.ts";
import { enterTenantContext, enterUserContext, type DbTx } from "./rls.ts";
import type { CopropertyRole, TenantContext } from "./types.ts";

/**
 * One database transaction per tenant request (production path).
 *
 * Inside the transaction: switch to the RLS role, resolve the caller's membership under
 * RLS, then set the tenant variables with set_config(..., true) (SET LOCAL semantics).
 * `handler` runs on the same `tx`: commit when it resolves, rollback and rethrow when it
 * throws. Transaction-local settings end at commit or rollback, so a pooled connection
 * never carries one request's tenant into the next.
 *
 * Session and header failures return 401/400 before any transaction opens. An unknown
 * membership returns 403 from inside the transaction (no writes, commits empty).
 */
export async function withTenantRequest<T>(
  request: Request,
  handler: (tx: DbTx, ctx: TenantContext) => Promise<T>,
): Promise<T | Response> {
  const caller = await resolveSessionCaller(request);
  if (caller instanceof Response) return caller;

  return db.transaction(async (tx) => {
    await enterUserContext(tx, caller.userId);
    const rows = await selectMembership(tx, caller.userId, caller.copropertyId);
    const m = rows[0];
    if (!m) return errorResponse("forbiddenCoproperty");

    await enterTenantContext(tx, {
      userId: caller.userId,
      copropertyId: m.copropertyId,
      managementCompanyId: m.managementCompanyId,
    });
    return handler(tx, {
      userId: caller.userId,
      copropertyId: m.copropertyId,
      managementCompanyId: m.managementCompanyId,
      roles: m.roles as CopropertyRole[],
      principalKind: "human",
    });
  });
}
