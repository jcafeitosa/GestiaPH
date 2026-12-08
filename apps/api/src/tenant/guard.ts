import { auth } from "../auth/auth.ts";
import { findMembership } from "./dev-store.ts";
import { errorResponse } from "./errors.ts";
import { isDevAuthEnabled, isUuidV4, resolveUserIdFromRequest } from "./auth-dev.ts";
import { db } from "../db/client.ts";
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

  // Production: Better Auth session + membership check
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return errorResponse("unauthenticated");

  const copropertyId = request.headers.get("x-coproperty-id")?.trim();
  if (!copropertyId || !isUuidV4(copropertyId)) {
    return errorResponse("missingCopropertyHeader");
  }

  // Verify membership via DB
  const membership = await db
    .select()
    .from(memberships)
    .where(
      and(
        eq(memberships.userId, session.user.id),
        eq(memberships.copropertyId, copropertyId),
      ),
    )
    .limit(1);

  if (membership.length === 0) return errorResponse("forbiddenCoproperty");

  const m = membership[0];
  if (!m) return errorResponse("forbiddenCoproperty");
  return {
    userId: session.user.id,
    managementCompanyId: m.managementCompanyId,
    copropertyId: m.copropertyId,
    roles: m.roles as CopropertyRole[],
  };
}

/** Values for SET LOCAL once Drizzle pool is wired (ADR-001). */
export function tenantRlsSessionVars(
  ctx: TenantContext,
): { copropertyId: string; managementCompanyId: string } {
  return {
    copropertyId: ctx.copropertyId,
    managementCompanyId: ctx.managementCompanyId,
  };
}