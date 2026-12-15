import { errorResponse } from "./errors.ts";
import { isDevAuthEnabled, isUuidV4, resolveUserIdFromRequest } from "./auth-dev.ts";
import {
  isTenantScopeDenied,
  withDerivedTenantScope,
  withTenantContext,
  withUserContext,
  type DbTx,
} from "./rls.ts";
import { copropertyManagements, memberships } from "../db/schema.ts";
import { eq, and, isNull, sql } from "drizzle-orm";
import type { CopropertyRole, TenantContext } from "./types.ts";
import { getSessionForRequest } from "../auth/session.ts";

/**
 * Production caller from the Better Auth session and X-Coproperty-Id. No database access. The opaque session token
 * travels to the database function that derives the tenant identity (ADR-036 B', migration 0137).
 */
export type SessionCaller = { userId: string; copropertyId: string; sessionToken: string };

/** Resolves the Better Auth session once per request and returns { userId, copropertyId, sessionToken }.
 *  Caller MUST invoke this BEFORE opening the tenant transaction (runTenantRequestTx / withTenantRequest),
 *  so the session lookup does NOT hold a tenant-pool connection. The result is cached per-request in
 *  auth/session.ts via WeakMap, so repeated calls within the same request reuse the cached promise.
 */
export async function resolveSessionCaller(
  request: Request,
): Promise<SessionCaller | Response> {
  // Use per-request memoized session lookup (#288/#353). The WeakMap in auth/session.ts
  // caches the promise per Request object, so concurrent handlers share the same lookup.
  // disableCookieCache: a revoked session must be rejected at once, not after the cookie cache's 5 min maxAge.
  const session = await getSessionForRequest(request);
  if (!session?.user) return errorResponse("unauthenticated");

  const copropertyId = request.headers.get("x-coproperty-id")?.trim();
  if (!copropertyId || !isUuidV4(copropertyId)) {
    return errorResponse("missingCopropertyHeader");
  }
  return { userId: session.user.id, copropertyId, sessionToken: session.session.token };
}

/**
 * Per-request session memo (#288/#353): the Better Auth session is resolved once per HTTP request
 * and shared by the route auth, the tenant guard and any handler that asks again. Keyed by the Request
 * object itself (WeakMap), so it dies with the request and never serves a later one. A rejected lookup
 * is evicted, so the next caller retries instead of reusing the failure. Tenant routes resolve it BEFORE
 * opening their transaction (runTenantRequestTx in tenant/request-tx.ts), so no tenant-pool connection
 * is held while the auth pool answers.
 *
 * If a preResolvedCaller is supplied, it must come from resolveSessionCaller called BEFORE the tenant tx.
 * The returned TenantContext uses the pre-resolved userId/copropertyId, and membership lookup runs under
 * that user context (RLS applies because app.user_id was set inside the same tx).
 */
export async function requireTenantContext(
  request: Request,
  preResolvedCaller?: SessionCaller,
): Promise<TenantContext | Response> {
  if (isDevAuthEnabled()) {
    const userOrErr = resolveUserIdFromRequest(request);
    if (userOrErr instanceof Response) return userOrErr;

    const copropertyRaw = request.headers.get("x-coproperty-id")?.trim();
    if (!copropertyRaw) return errorResponse("missingCopropertyHeader");
    if (!isUuidV4(copropertyRaw)) return errorResponse("invalidCopropertyId");

    // Dev store is loaded lazily: production never bundles or reads the E0 fixtures (RF-169, #441).
    const { findMembership } = await import("./dev-store.ts");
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

  // Production path: if a caller was already resolved outside the tenant tx, reuse it;
  // otherwise resolve it now (still before the tx, but inside the same function).
  let caller: SessionCaller;
  if (preResolvedCaller) {
    caller = preResolvedCaller;
  } else {
    const resolved = await resolveSessionCaller(request);
    if (resolved instanceof Response) return resolved;
    caller = resolved;
  }

  // ADR-036 B' (slice): the database derives the user, the membership and the ACTIVE management link from the
  // opaque session token. The caller names only the coproperty header; no identity comes from JavaScript.
  try {
    return await withDerivedTenantScope(caller.sessionToken, caller.copropertyId, async (_tx, scope) => ({
      userId: scope.userId,
      managementCompanyId: scope.managementCompanyId,
      copropertyId: scope.copropertyId,
      roles: scope.roles as CopropertyRole[],
      principalKind: "human" as const,
    }));
  } catch (err) {
    if (isTenantScopeDenied(err)) return errorResponse("forbiddenCoproperty");
    throw err;
  }
}

/** Membership row of `userId` in `copropertyId`. Runs on `tx`, so RLS applies to it. */
export function selectMembership(tx: DbTx, userId: string, copropertyId: string) {
  return tx
    .select()
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.copropertyId, copropertyId)))
    .limit(1);
}

/**
 * Membership of `userId` in `copropertyId`, with the management-company scope derived from the coproperty's ACTIVE
 * coproperty_management link (P0, migration 0085). The membership's own management_company_id is only a claim to check:
 * it is returned only when that company holds an ACTIVE, not ended link to the coproperty. Null (fail closed) when the
 * membership is missing, when no ACTIVE link exists (PENDING_ONBOARDING, SUSPENDED, TRANSFERRING, TERMINATED or none),
 * or when the link names another management company.
 */
export async function findDbMembership(userId: string, copropertyId: string) {
  const rows = await withUserContext(userId, (tx) => selectMembership(tx, userId, copropertyId));
  const membership = rows[0];
  if (!membership) return null;

  // The scope is the link's management company, which equals the claim here: no ACTIVE link to the claim, no scope.
  const activeCompanies = await findActiveManagementCompanies(userId, copropertyId, membership.managementCompanyId);
  if (!activeCompanies.includes(membership.managementCompanyId)) return null

  // RF-114 (#386): a suspended/closing/closed platform client account ends tenant use even with an ACTIVE
  // link. The production request path refuses this in app_enter_tenant_scope (migration 0148); this check
  // covers the JS-set scope paths (active-coproperty switch) through the same status function.
  const accountStatus = await withUserContext(userId, (tx) =>
    platformAccountStatus(tx, copropertyId, membership.managementCompanyId),
  );
  if (isBlockedAccountStatus(accountStatus)) return null;
  return membership;
}

/** Platform client-account statuses that block tenant use (RF-114, migration 0148). `provisioning` does not. */
export const BLOCKED_ACCOUNT_STATUSES: readonly string[] = ["suspended", "closing", "closed"];

export function isBlockedAccountStatus(status: string | null): boolean {
  return status !== null && BLOCKED_ACCOUNT_STATUSES.includes(status);
}

/**
 * Status of the platform client account backing this coproperty or its management company, read through
 * app_platform_account_status (0148): platform_client_account is invisible to gestiaph_app without an L0
 * grant, so only the definer function can answer. Null when no account row exists (legacy/demo tenants).
 */
export async function platformAccountStatus(
  tx: DbTx,
  copropertyId: string,
  managementCompanyId: string,
): Promise<string | null> {
  const rows = (await tx.execute(
    sql`select app_platform_account_status(${copropertyId}, ${managementCompanyId}) as status`,
  )) as unknown as Array<{ status: string | null }>;
  return rows[0]?.status ?? null;
}

/**
 * Management companies with an ACTIVE, not ended link to `copropertyId`. Read under the coproperty's scope: the claimed
 * management company only fills app.management_company_id, and coproperty_management_tenant_read admits the rows of
 * app.coproperty_id. Tenant scope is set for this read only; the caller already proved the membership.
 */
async function findActiveManagementCompanies(
  userId: string,
  copropertyId: string,
  claimedManagementCompanyId: string,
): Promise<string[]> {
  const rows = await withTenantContext(
    { userId, copropertyId, managementCompanyId: claimedManagementCompanyId },
    (tx) =>
      tx
        .select({ managementCompanyId: copropertyManagements.managementCompanyId })
        .from(copropertyManagements)
        .where(
          and(
            eq(copropertyManagements.copropertyId, copropertyId),
            eq(copropertyManagements.status, "ACTIVE"),
            isNull(copropertyManagements.endedAt),
          ),
        ),
  );
  return rows.map((r) => r.managementCompanyId);
}