import { auth } from "../auth/auth.ts";
import { findMembership } from "./dev-store.ts";
import { errorResponse } from "./errors.ts";
import { isDevAuthEnabled, isUuidV4, resolveUserIdFromRequest } from "./auth-dev.ts";
import { withUserContext, type DbTx } from "./rls.ts";
import { memberships } from "../db/schema.ts";
import { eq, and } from "drizzle-orm";
import type { CopropertyRole, TenantContext } from "./types.ts";

export async function requireTenantContext(
  request: Request,
): Promise<TenantContext | Response> {
  if (isDevAuthEnabled()) {
    const userOrErr = resolveUserIdFromRequest(request);
    if (userOrErr instanceof Response) return userOrErr;

    const copropertyRaw = request.headers.get("x-coproperty-id")?.trim();
    if (!copropertyRaw) return errorResponse("missingCopropertyHeader");
    if (!isUuidV4(copropertyRaw)) return errorResponse("invalidCopropertyId");

    const membership = findMembership(userOrErr, copropertyRaw);
    if (!membership) return errorResponse("forbiddenCoproperty");

    return {
      userId: membership.userId,
      managementCompanyId: membership.managementCompanyId,
      copropertyId: membership.copropertyId,
      roles: membership.roles,
      principalKind: "human",
    };
  }

  // Production: Better Auth session + membership lookup. The lookup runs under the
  // user context: memberships_self_select lets the user read only their own rows.
  const caller = await resolveSessionCaller(request);
  if (caller instanceof Response) return caller;

  const m = await findDbMembership(caller.userId, caller.copropertyId);
  if (!m) return errorResponse("forbiddenCoproperty");
  return {
    userId: caller.userId,
    managementCompanyId: m.managementCompanyId,
    copropertyId: m.copropertyId,
    roles: m.roles as CopropertyRole[],
    principalKind: "human",
  };
}

export type SessionCaller = { userId: string; copropertyId: string };

/** Production caller from the Better Auth session and X-Coproperty-Id. No database access. */
export async function resolveSessionCaller(
  request: Request,
): Promise<SessionCaller | Response> {
  // disableCookieCache: a revoked session must be rejected at once, not after the cookie cache's 5 min maxAge.
  const session = await auth.api.getSession({
    headers: request.headers,
    query: { disableCookieCache: true },
  });
  if (!session?.user) return errorResponse("unauthenticated");

  const copropertyId = request.headers.get("x-coproperty-id")?.trim();
  if (!copropertyId || !isUuidV4(copropertyId)) {
    return errorResponse("missingCopropertyHeader");
  }
  return { userId: session.user.id, copropertyId };
}

/** Membership row of `userId` in `copropertyId`. Runs on `tx`, so RLS applies to it. */
export function selectMembership(tx: DbTx, userId: string, copropertyId: string) {
  return tx
    .select()
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.copropertyId, copropertyId)))
    .limit(1);
}

/** Membership of `userId` in `copropertyId`, read under the user context (RLS). Null when none. */
export async function findDbMembership(userId: string, copropertyId: string) {
  const rows = await withUserContext(userId, (tx) => selectMembership(tx, userId, copropertyId));
  return rows[0] ?? null;
}
