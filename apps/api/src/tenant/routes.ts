import { and, eq, sql } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { coproperties, memberships, platformRoleGrants, user } from "../db/schema.ts";
import { db } from "../db/client.ts";
import { withTenantContext, withUserContext } from "./rls.ts";
import { requireTenantContext } from "./guard.ts";
import { withTenantRequest } from "./request-tx.ts";
import {
  getActiveCoproperty,
  listMembershipsForUser,
  setActiveCoproperty,
} from "./dev-store.ts";
import { errorResponse } from "./errors.ts";
import { activeCopropertyBodySchema } from "@gestiaph/contracts/tenant";
import { isDevAuthEnabled, resolveUserIdFromRequest } from "./auth-dev.ts";
import type { ActiveCopropertySession, CopropertyRole, TenantContext } from "./types.ts";
import { clientIp, recordAccessAudit } from "./audit.ts";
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

/**
 * Platform roles and the second factor for the web shell (CEO decision 2026-12-10). The web reads
 * `platform_roles` instead of probing /v1/platform, so non-operators never hit a 403 on it. The API
 * still enforces the grant and MFA on every /v1/platform route (modules/platform/guard.ts).
 */
async function readPlatformSession(userId: string): Promise<{ platform_roles: string[]; two_factor_enabled: boolean }> {
  const [account] = await db
    .select({ twoFactorEnabled: user.twoFactorEnabled })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const grants = await withUserContext(userId, (tx) =>
    tx
      .select({ role: platformRoleGrants.role })
      .from(platformRoleGrants)
      .where(eq(platformRoleGrants.userId, userId)),
  );
  return {
    platform_roles: grants.map((g) => g.role),
    two_factor_enabled: account?.twoFactorEnabled === true,
  };
}

/**
 * GET /v1/session/memberships. Dev auth reads the in-memory store. Production requires a Better Auth session and
 * returns only that user's memberships. Membership rows are read under the user context (memberships_self_select).
 * Each coproperty name is read inside its own tenant context, because coproperties_tenant_isolation hides the rest.
 */
export async function handleListMemberships(req: Request): Promise<Response> {
  if (isDevAuthEnabled()) {
    const userOrErr = resolveUserIdFromRequest(req);
    if (userOrErr instanceof Response) return userOrErr;
    const rows = listMembershipsForUser(userOrErr);
    return Response.json({
      memberships: rows.map((m) => ({
        management_company_id: m.managementCompanyId,
        coproperty_id: m.copropertyId,
        roles: m.roles,
      })),
      ...(await readPlatformSession(userOrErr)),
    });
  }

  const session = await auth.api.getSession({ headers: req.headers, query: { disableCookieCache: true } });
  if (!session?.user) return errorResponse("unauthenticated");
  const userId = session.user.id;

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
    roles: CopropertyRole[];
  }[] = [];
  for (const m of rows) {
    const [co] = await withTenantContext(
      { userId, copropertyId: m.copropertyId, managementCompanyId: m.managementCompanyId },
      (tx) =>
        tx
          .select({ displayName: coproperties.displayName })
          .from(coproperties)
          .where(eq(coproperties.id, m.copropertyId))
          .limit(1),
    );
    // Deleted after the membership read: the FK cascade removes its membership too.
    if (!co) continue;
    result.push({
      management_company_id: m.managementCompanyId,
      coproperty_id: m.copropertyId,
      coproperty_name: co.displayName,
      roles: m.roles as CopropertyRole[],
    });
  }
  return Response.json({ memberships: result, ...(await readPlatformSession(userId)) });
}

export async function handleSetActiveCoproperty(req: Request): Promise<Response> {
  if (!isDevAuthEnabled()) return handleSetActiveCopropertyFromSession(req);

  const userOrErr = resolveUserIdFromRequest(req);
  if (userOrErr instanceof Response) return userOrErr;

  const json: unknown = await req.json().catch(() => undefined);

  const parsed = activeCopropertyBodySchema.safeParse(json);
  if (!parsed.success) return errorResponse("invalidCopropertyId");
  const copropertyId = parsed.data.coproperty_id;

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
  const session = await auth.api.getSession({ headers: req.headers, query: { disableCookieCache: true } });
  if (!session?.user) return errorResponse("unauthenticated");
  const userId = session.user.id;

  const json: unknown = await req.json().catch(() => undefined);
  const parsed = activeCopropertyBodySchema.safeParse(json);
  if (!parsed.success) return errorResponse("invalidCopropertyId");
  const copropertyId = parsed.data.coproperty_id;

  const rows = await withUserContext(userId, (tx) =>
    tx
      .select({ managementCompanyId: memberships.managementCompanyId })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.copropertyId, copropertyId)))
      .limit(1),
  );
  const membership = rows[0];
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
      ...tenantBase(ctxOrErr, getActiveCoproperty(ctxOrErr.userId)),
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
      ...tenantBase(ctx, getActiveCoproperty(ctx.userId)),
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
