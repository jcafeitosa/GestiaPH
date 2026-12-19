import { eq, sql } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { coproperties, platformRoleGrants, user } from "../db/schema.ts";
import { authDb } from "../db/client.ts";
import { enterTenantContext, withTenantContext, withUserContext } from "./rls.ts";
import { findDbMembership, requireTenantContext } from "./guard.ts";
import { getSessionForRequest } from "../auth/session.ts";
import { withTenantRequest } from "./request-tx.ts";
import { errorResponse } from "./errors.ts";
import { activeCopropertyBodySchema } from "@gestiaph/contracts/tenant";
import { isDevAuthEnabled, resolveUserIdFromRequest } from "./auth-dev.ts";
import type { ActiveCopropertySession, CopropertyRole, TenantContext } from "./types.ts";
import { clientIp, recordAccessAudit } from "./audit.ts";
import { MEMBERSHIP_STATUS_IDS } from "@gestiaph/contracts/session";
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
 * Production reads everything inside ONE user-context transaction (#352), using the memoized session from
 * auth/session.ts.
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

  // One user-context transaction for the whole response (#352): the old code opened a tenant transaction
  // per membership, plus a separate account-status statement per membership and a separate transaction
  // for platform roles. Statement 1 reads memberships + platform roles (both self-select under the user
  // context; driving FROM the roles aggregate keeps one row for a user with no memberships, as before).
  // Each coproperty read then sets that membership's tenant GUCs inside the SAME transaction — sequential
  // statements, so coproperties_tenant_isolation and coproperty_management_tenant_read still admit only
  // that row's coproperty at a time, exactly as the per-membership withTenantContext did — and folds
  // app_platform_account_status into the same statement. Statements still grow by 3 per membership
  // (2 set_config + 1 detail select) inside that one transaction. One statement total would need those
  // policies (keyed on the single app.coproperty_id GUC) to change or a SECURITY DEFINER memberships
  // function; see the migration proposal reported with this change.
  type MembershipRow = {
    management_company_id: string | null;
    coproperty_id: string | null;
    roles: string[] | null;
    platform_roles: string[] | null;
  };
  type CopropertyRow = {
    display_name: string | null;
    link_status: string | null;
    account_status: string | null;
  };
  type MembershipResult = {
    management_company_id: string;
    coproperty_id: string;
    coproperty_name: string;
    status: MembershipStatus;
    account_status?: string;
    roles: CopropertyRole[];
  };

  const { membershipRows, result } = await withUserContext(userId, async (tx) => {
    const membershipRows = (await tx.execute(sql`
      select
        m.management_company_id as management_company_id,
        m.coproperty_id as coproperty_id,
        m.roles as roles,
        pr.platform_roles as platform_roles
      from (
        select coalesce(array_agg(g.role), '{}'::text[]) as platform_roles
        from platform_role_grant g
        where g.user_id = ${userId}
      ) pr
      left join memberships m on m.user_id = ${userId}
    `)) as unknown as MembershipRow[];

    const result: MembershipResult[] = [];
    for (const m of membershipRows) {
      if (!m.management_company_id || !m.coproperty_id) continue;
      await enterTenantContext(tx, {
        userId,
        copropertyId: m.coproperty_id,
        managementCompanyId: m.management_company_id,
      });
      const detail = (await tx.execute(sql`
        select
          c.display_name as display_name,
          cm.status as link_status,
          app_platform_account_status(${m.coproperty_id}, ${m.management_company_id}) as account_status
        from coproperties c
        left join coproperty_management cm
          on cm.coproperty_id = c.id
         and cm.management_company_id = ${m.management_company_id}
         and cm.ended_at is null
        where c.id = ${m.coproperty_id}
        limit 1
      `)) as unknown as CopropertyRow[];
      const coproperty = detail[0];
      // No coproperty row admitted for this membership: skipped, as the per-membership read skipped it
      // when the coproperty row was gone.
      if (!coproperty?.display_name) continue;

      // The open link between this management company and the coproperty decides the status.
      // No open link means the membership is still listed but reported as UNLINKED.
      const status: MembershipStatus = (coproperty.link_status as MembershipStatus | null) ?? "UNLINKED";

      result.push({
        management_company_id: m.management_company_id,
        coproperty_id: m.coproperty_id,
        coproperty_name: coproperty.display_name,
        status,
        // RF-114 (#386): the platform account status rides along so the picker can show a suspended/closing/
        // closed coproperty as blocked instead of offering a choice the tenant guard will refuse.
        ...(coproperty.account_status ? { account_status: coproperty.account_status } : {}),
        roles: (m.roles ?? []) as CopropertyRole[],
      });
    }
    return { membershipRows, result };
  });
  const platformRoles = membershipRows[0]?.platform_roles ?? [];

  return Response.json({
    memberships: result,
    platform_roles: platformRoles,
    two_factor_enabled: twoFactorEnabled,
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
 * The server keeps no active-coproperty state here: clients send X-Coproperty-Id on each request, except on this
 * switch route, which takes the target from the body and needs only the session (#1043).
 * Spec: docs/specs/modulos/M2-acceso-roles.md, US-3 (switch the active coproperty), RN-3 (403 without membership), T-6 (membership and coproperty.switch audit row).
 */
async function handleSetActiveCopropertyFromSession(req: Request): Promise<Response> {
  // The target coproperty comes from the body, so this route must not require X-Coproperty-Id: at selection
  // time the client has no active coproperty yet. Only the Better Auth session is needed here; the membership
  // check below scopes the switch to the target.
  const session = await getSessionForRequest(req);
  if (!session?.user) return errorResponse("unauthenticated");
  const userId = session.user.id;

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