import { and, eq, isNull, sql } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { copropertyManagements, coproperties, memberships, platformRoleGrants, user } from "../db/schema.ts";
import { authDb } from "../db/client.ts";
import { withTenantContext, withUserContext } from "./rls.ts";
import { findDbMembership, platformAccountStatus, requireTenantContext, resolveSessionCaller } from "./guard.ts";
import { getSessionForRequest } from "../auth/session.ts";
import { withTenantRequest } from "./request-tx.ts";
import { errorResponse } from "./errors.ts";
import { activeCopropertyBodySchema } from "@gestiaph/contracts/tenant";
import { isDevAuthEnabled, resolveUserIdFromRequest } from "./auth-dev.ts";
import type { ActiveCopropertySession, CopropertyRole, TenantContext } from "./types.ts";
import { clientIp, recordAccessAudit } from "./audit.ts";
import type { MEMBERSHIP_STATUS_IDS } from "@gestiaph/contracts/session";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

// better-auth does not export its package.json, so resolve its entry and walk up to the package root.
const betterAuthVersion: string = (() => {
  let dir = dirname(Bun.resolveSync("better-auth", import.meta.dir));
  for (;;) {
    const manifest = join(dir, "package.json");
    if (existsSync(manifest)) {
      const pkg = JSON.parse(readFileSync(manifest, "utf8")) as { name?: string; version?: string };
      if (pkg.name === "better-auth" && pkg.version) return pkg.version;
    }
    const parent = dirname(dir);
    if (parent === dir) throw new Error("better-auth package.json not found");
    dir = parent;
  }
})();

type MembershipStatus = (typeof MEMBERSHIP_STATUS_IDS)[number];

/**
 * Platform roles and the second factor for the web shell (CEO decision 2026-12-10). The web reads
 * `platform_roles` instead of probing /v1/platform, so non-operators never hit a 403 on it. The API
 * still enforces the grant and MFA on every /v1/platform route (modules/platform/guard.ts).
 */
async function readPlatformSession(
  userId: string,
  twoFactorEnabled: boolean,
): Promise<{ platform_roles: string[]; two_factor_enabled: boolean }> {
  const grants = await withUserContext(userId, (tx) =>
    tx
      .select({ role: platformRoleGrants.role })
      .from(platformRoleGrants)
      .where(eq(platformRoleGrants.userId, userId)),
  );
  return {
    platform_roles: grants.map((g) => g.role),
    two_factor_enabled: twoFactorEnabled,
  };
}

/** Dev auth only: the header id has no session, so the flag is read from the `user` row on `authDb` (gestiaph_auth). */
async function devTwoFactorEnabled(userId: string): Promise<boolean> {
  const [account] = await authDb
    .select({ twoFactorEnabled: user.twoFactorEnabled })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return account?.twoFactorEnabled === true;
}

/**
 * GET /v1/session/memberships. Dev auth reads the in-memory store. Production requires a Better Auth session and
 * returns only that user's memberships. Membership rows are read under the user context (memberships_self_select).
 * Each coproperty name + management-link status is read inside ONE per-membership withTenantContext (not two),
 * using the memoized session from auth/session.ts.
 */
export async function handleListMemberships(req: Request): Promise<Response> {
  if (isDevAuthEnabled()) {
    const userOrErr = resolveUserIdFromRequest(req);
    if (userOrErr instanceof Response) return userOrErr;
    const { listMembershipsForUser } = await import("./dev-store.ts");
    const rows = listMembershipsForUser(userOrErr);
    return Response.json({
      // The dev store has no coproperty_management rows, so every dev membership reports ACTIVE.
      memberships: rows.map((m) => ({
        management_company_id: m.managementCompanyId,
        coproperty_id: m.copropertyId,
        status: "ACTIVE",
        roles: m.roles,
      })),
      ...(await readPlatformSession(userOrErr, await devTwoFactorEnabled(userOrErr))),
    });
  }

  // Use per-request memoized session lookup (#288/#353) — no X-Coproperty-Id required for this endpoint.
  const session = await getSessionForRequest(req);
  if (!session?.user) return errorResponse("unauthenticated");
  const userId = session.user.id;
  const twoFactorEnabled = session.user.twoFactorEnabled === true;

  // Read all memberships for this user under user context (RLS self-select).
  const rows = await withUserContext(userId, (tx) =>
    tx
      .select({
        managementCompanyId: memberships.managementCompanyId,
        copropertyId: memberships.copropertyId,
        roles: memberships.roles,
      })
      .from(memberships)
      .where(eq(memberships.userId, userId)),
  );

  const result: {
    management_company_id: string;
    coproperty_id: string;
    coproperty_name: string;
    status: MembershipStatus;
    account_status?: string;
    roles: CopropertyRole[];
  }[] = [];

  // Per membership: ONE withTenantContext that reads BOTH coproperty name and management link status.
  // This avoids N transactions and respects RLS — each call sets app.coproperty_id for that membership's coproperty.
  for (const m of rows) {
    const tenant = { userId, copropertyId: m.copropertyId, managementCompanyId: m.managementCompanyId };
    const [copropertyAndLink] = await withTenantContext(tenant, async (tx) => {
      const found = await tx
        .select({
          displayName: coproperties.displayName,
          linkStatus: copropertyManagements.status,
        })
        .from(coproperties)
        .leftJoin(
          copropertyManagements,
          and(
            eq(copropertyManagements.copropertyId, coproperties.id),
            eq(copropertyManagements.managementCompanyId, m.managementCompanyId),
            isNull(copropertyManagements.endedAt),
          ),
        )
        .where(eq(coproperties.id, m.copropertyId))
        .limit(1);
      // RF-114 (#386): the platform account status rides along so the picker can show a suspended/closing/
      // closed coproperty as blocked instead of offering a choice the tenant guard will refuse.
      const accountStatus = await platformAccountStatus(tx, m.copropertyId, m.managementCompanyId);
      return found.map((row) => ({ ...row, accountStatus }));
    });

    const copropertyName = copropertyAndLink?.displayName ?? "Unknown";
    const linkStatus = copropertyAndLink?.linkStatus ?? null;
    // Deleted coproperty after the membership read: the FK cascade removes its membership too.
    if (!copropertyAndLink) continue;

    // The open link between this management company and the coproperty decides the status.
    // No open link means the membership is still listed but reported as UNLINKED.
    const status: MembershipStatus = (linkStatus as MembershipStatus | undefined) ?? "UNLINKED";

    result.push({
      management_company_id: m.managementCompanyId,
      coproperty_id: m.copropertyId,
      coproperty_name: copropertyName,
      status,
      ...(copropertyAndLink.accountStatus ? { account_status: copropertyAndLink.accountStatus } : {}),
      roles: m.roles as CopropertyRole[],
    });
  }

  return Response.json({
    memberships: result,
    ...(await readPlatformSession(userId, twoFactorEnabled)),
  });
}

export async function handleSetActiveCoproperty(req: Request): Promise<Response> {
  if (!isDevAuthEnabled()) return handleSetActiveCopropertyFromSession(req);

  const userOrErr = resolveUserIdFromRequest(req);
  if (userOrErr instanceof Response) return userOrErr;

  const json: unknown = await req.json().catch(() => undefined);

  const parsed = activeCopropertyBodySchema.safeParse(json);
  if (!parsed.success) return errorResponse("invalidCopropertyId");
  const copropertyId = parsed.data.coproperty_id;

  const { setActiveCoproperty } = await import("./dev-store.ts");
  const session = setActiveCoproperty(userOrErr, copropertyId);
  if (!session) return errorResponse("forbiddenCoproperty");

  return Response.json({
    active_coproperty_id: session.copropertyId,
    management_company_id: session.managementCompanyId,
    updated_at: session.updatedAt,
  });
}

/**
 * Production switch (T-6): Better Auth session, membership check, then one access_audit_log row
 * (coproperty.switch) in the target coproperty's tenant transaction. A non-member gets 403 and no row.
 * The server keeps no active-coproperty state here: clients send X-Coproperty-Id on each request.
 */
async function handleSetActiveCopropertyFromSession(req: Request): Promise<Response> {
  const caller = await resolveSessionCaller(req);
  if (caller instanceof Response) return caller;
  const userId = caller.userId;

  const json: unknown = await req.json().catch(() => undefined);
  const parsed = activeCopropertyBodySchema.safeParse(json);
  if (!parsed.success) return errorResponse("invalidCopropertyId");
  const copropertyId = parsed.data.coproperty_id;

  // Same scope rule as the tenant guard (P0, 0085): no ACTIVE coproperty_management link, no switch.
  const membership = await findDbMembership(userId, copropertyId);
  if (!membership) return errorResponse("forbiddenCoproperty");

  const switchedAt = new Date();
  const countryCode = await withTenantContext(
    { userId, copropertyId, managementCompanyId: membership.managementCompanyId },
    async (tx) => {
      const [co] = await tx
        .select({ countryCode: coproperties.countryCode })
        .from(coproperties)
        .where(eq(coproperties.id, copropertyId))
        .limit(1);
      if (!co) return null;
      await recordAccessAudit(tx, {
        userId,
        copropertyId,
        countryCode: co.countryCode,
        action: "coproperty.switch",
        ip: clientIp(req),
      });
      return co.countryCode;
    },
  );
  if (!countryCode) return errorResponse("copropertyNotFound");

  return Response.json({
    active_coproperty_id: copropertyId,
    management_company_id: membership.managementCompanyId,
    updated_at: switchedAt.toISOString(),
  });
}

export async function handleTenantPing(req: Request): Promise<Response> {
  // Dev auth uses the in-memory store: no tenant rows in Postgres to verify.
  if (isDevAuthEnabled()) {
    const ctxOrErr = await requireTenantContext(req);
    if (ctxOrErr instanceof Response) return ctxOrErr;
    return Response.json({
      ...tenantBase(ctxOrErr, (await import("./dev-store.ts")).getActiveCoproperty(ctxOrErr.userId)),
      rls_session: { app_coproperty_id: null, app_management_company_id: null, visible_coproperties: null },
    });
  }

  // Production: the RLS session is read back from the same transaction that resolved the
  // membership. Expected visible_coproperties: exactly 1 (the active one).
  return withTenantRequest(req, async (tx, ctx) => {
    const [vars] = await tx.execute<{ coproperty_id: string | null; management_company_id: string | null }>(
      sql`select current_setting('app.coproperty_id', true) as coproperty_id,
                 current_setting('app.management_company_id', true) as management_company_id`,
    );
    const visible = await tx.select({ id: coproperties.id }).from(coproperties);
    return Response.json({
      // Production never reads the dev store (RF-169, #441): no dev active session exists here.
      ...tenantBase(ctx, null),
      rls_session: {
        app_coproperty_id: vars?.coproperty_id ?? null,
        app_management_company_id: vars?.management_company_id ?? null,
        visible_coproperties: visible.length,
      },
    });
  });
}

function tenantBase(ctx: TenantContext, active: ActiveCopropertySession | null) {
  return {
    coproperty_id: ctx.copropertyId,
    management_company_id: ctx.managementCompanyId,
    roles: ctx.roles,
    active_coproperty_matches_header: active?.copropertyId === ctx.copropertyId,
  };
}

// Registered only when GESTIAPH_E0_DEV_AUTH=1 (see createApp).
export function handleDevAuthStatus(): Response {
  return Response.json({
    dev_auth: true,
    better_auth: betterAuthVersion,
  });
}

// Better Auth handler, mounted under /api/auth/* (basePath in auth/auth.ts).
export const authHandler = auth.handler;