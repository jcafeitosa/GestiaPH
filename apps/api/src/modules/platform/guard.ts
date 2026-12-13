import { eq, and, inArray, sql } from "drizzle-orm";
import { auth } from "../../auth/auth.ts";
import { Role } from "../../auth/roles.ts";
import { authDb, db } from "../../db/client.ts";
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

type CallerIdentity = { userId: string; name: string; email: string; twoFactorEnabled: boolean };

/**
 * Resolves the caller. Production takes name, email and the second-factor flag from the Better Auth session,
 * read on the auth connection (gestiaph_auth). Dev auth (E0) has only the header id, so it reads the same row on
 * `authDb` (gestiaph_auth holds SELECT on `user`), never on `db` (gestiaph_api has no grant on `user`).
 */
async function resolveCaller(request: Request): Promise<CallerIdentity | Response> {
  if (!isDevAuthEnabled()) {
    const session = await auth.api.getSession({ headers: request.headers, query: { disableCookieCache: true } });
    if (!session?.user) return errorResponse("unauthenticated");
    return {
      userId: session.user.id,
      name: session.user.name,
      email: session.user.email,
      twoFactorEnabled: session.user.twoFactorEnabled === true,
    };
  }
  const resolved = resolveUserIdFromRequest(request);
  if (resolved instanceof Response) return resolved;
  const [row] = await authDb
    .select({ name: user.name, email: user.email, twoFactorEnabled: user.twoFactorEnabled })
    .from(user)
    .where(eq(user.id, resolved))
    .limit(1);
  if (!row) return errorResponse("forbiddenRole");
  return { userId: resolved, name: row.name, email: row.email, twoFactorEnabled: row.twoFactorEnabled === true };
}

/**
 * Runs `fn` for a platform operator in one transaction.
 *
 * Returns 401 without a session, 403 `forbidden_role` when the caller has no
 * `platform_operator` grant, and 403 `mfa_required` when the operator has not enabled two-factor
 * authentication (M2 D-2: MFA is mandatory for platform roles; the check also applies under E0 dev auth).
 * The operator's identity comes from the Better Auth session (production), so the API connection never reads the
 * `user` table. The grant check runs as `gestiaph_app`, so `platform_role_grant` self-select RLS is the source of truth.
 * Everything `fn` writes commits or rolls back together with the grant check.
 */
export async function runAsPlatformOperator(
  request: Request,
  fn: (tx: DbTx, operator: PlatformOperator) => Promise<Response>,
): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_OPERATOR], fn);
}

/**
 * Like `runAsPlatformOperator`, for any of the L0 roles listed in `allowedRoles` (PLAT-15).
 * The grant check is the same: one row in `platform_role_grant` with one of those roles, plus MFA.
 * Roles outside `allowedRoles` get 403 `forbidden_role`; no role inherits another.
 */
export async function runAsPlatformRole(
  request: Request,
  allowedRoles: readonly string[],
  fn: (tx: DbTx, operator: PlatformOperator) => Promise<Response>,
): Promise<Response> {
  if (allowedRoles.length === 0) throw new Error("runAsPlatformRole needs at least one role");
  const resolved = await resolveCaller(request);
  if (resolved instanceof Response) return resolved;
  const caller = resolved;
  const userId = caller.userId;

  return db.transaction(async (tx) => {
    // No coproperty is in scope yet. The nil UUID matches no tenant row, and setting it explicitly
    // avoids the empty-string GUC a pooled connection keeps after an earlier tenant transaction.
    await setTenantScope(tx, { userId, copropertyId: NO_COPROPERTY, managementCompanyId: NO_COPROPERTY });

    await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
    const [grant] = await tx
      .select({ userId: platformRoleGrants.userId })
      .from(platformRoleGrants)
      .where(
        and(
          eq(platformRoleGrants.userId, userId),
          inArray(platformRoleGrants.role, [...allowedRoles]),
        ),
      )
      .limit(1);
    if (!grant) return errorResponse("forbiddenRole");
    // M2 D-2: platform roles must have a verified second factor (set by the Better Auth twoFactor plugin).
    if (caller.twoFactorEnabled !== true) return errorResponse("mfaRequired");

    return fn(tx, { userId, name: caller.name, email: caller.email });
  });
}
