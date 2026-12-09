import { eq, and, sql } from "drizzle-orm";
import { auth } from "../../auth/auth.ts";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";
import { isDevAuthEnabled, resolveUserIdFromRequest } from "../../tenant/auth-dev.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { RLS_APP_ROLE, setTenantScope, type DbTx } from "../../tenant/rls.ts";

const NO_COPROPERTY = "00000000-0000-0000-0000-000000000000";

export type PlatformOperator = {
  userId: string;
  name: string;
  email: string;
};

/** Resolves the caller's user id: Better Auth session in production, dev header when E0 dev auth is on. */
async function resolveCallerUserId(request: Request): Promise<string | Response> {
  if (isDevAuthEnabled()) return resolveUserIdFromRequest(request);
  const session = await auth.api.getSession({ headers: request.headers, query: { disableCookieCache: true } });
  if (!session?.user) return errorResponse("unauthenticated");
  return session.user.id;
}

/**
 * Runs `fn` for a platform operator in one transaction.
 *
 * Returns 401 without a session and 403 `forbidden_role` when the caller has no
 * `platform_operator` grant. The operator's own identity is read before the role switch
 * (the `user` table is not granted to the RLS role); the grant check then runs as
 * `gestiaph_app`, so `platform_role_grant` self-select RLS is the source of truth.
 * Everything `fn` writes commits or rolls back together with the grant check.
 */
export async function runAsPlatformOperator(
  request: Request,
  fn: (tx: DbTx, operator: PlatformOperator) => Promise<Response>,
): Promise<Response> {
  const resolved = await resolveCallerUserId(request);
  if (resolved instanceof Response) return resolved;
  const userId = resolved;

  return db.transaction(async (tx) => {
    // No coproperty is in scope yet. The nil UUID matches no tenant row, and setting it explicitly
    // avoids the empty-string GUC a pooled connection keeps after an earlier tenant transaction.
    await setTenantScope(tx, { userId, copropertyId: NO_COPROPERTY, managementCompanyId: NO_COPROPERTY });

    const [account] = await tx
      .select({ id: user.id, name: user.name, email: user.email })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    if (!account) return errorResponse("forbiddenRole");

    await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
    const [grant] = await tx
      .select({ userId: platformRoleGrants.userId })
      .from(platformRoleGrants)
      .where(
        and(
          eq(platformRoleGrants.userId, userId),
          eq(platformRoleGrants.role, Role.PLATFORM_OPERATOR),
        ),
      )
      .limit(1);
    if (!grant) return errorResponse("forbiddenRole");

    return fn(tx, { userId, name: account.name, email: account.email });
  });
}
