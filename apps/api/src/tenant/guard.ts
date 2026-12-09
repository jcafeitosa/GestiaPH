import { auth } from "../auth/auth.ts";
import { findMembership } from "./dev-store.ts";
import { errorResponse } from "./errors.ts";
import { isDevAuthEnabled, isUuidV4, resolveUserIdFromRequest } from "./auth-dev.ts";
import { withUserContext } from "./rls.ts";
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
    };
  }

  // Production: Better Auth session + membership lookup. The lookup runs under the
  // user context: memberships_self_select lets the user read only their own rows.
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

  const userId = session.user.id;
  const rows = await withUserContext(userId, (tx) =>
    tx
      .select()
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.copropertyId, copropertyId)))
      .limit(1),
  );

  const m = rows[0];
  if (!m) return errorResponse("forbiddenCoproperty");
  return {
    userId,
    managementCompanyId: m.managementCompanyId,
    copropertyId: m.copropertyId,
    roles: m.roles as CopropertyRole[],
  };
}
