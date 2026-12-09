import { sql } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { coproperties } from "../db/schema.ts";
import { withTenantRequest } from "./request-tx.ts";
import { requireTenantContext } from "./guard.ts";
import {
  getActiveCoproperty,
  listMembershipsForUser,
  setActiveCoproperty,
} from "./dev-store.ts";
import { errorResponse } from "./errors.ts";
import type { ActiveCopropertySession, TenantContext } from "./types.ts";
import { activeCopropertyBodySchema } from "@gestiaph/contracts/tenant";
import { isDevAuthEnabled, resolveUserIdFromRequest } from "./auth-dev.ts";

export function handleListMemberships(req: Request): Response {
  const userOrErr = resolveUserIdFromRequest(req);
  if (userOrErr instanceof Response) return userOrErr;
  const rows = listMembershipsForUser(userOrErr);
  return Response.json({
    memberships: rows.map((m) => ({
      management_company_id: m.managementCompanyId,
      coproperty_id: m.copropertyId,
      roles: m.roles,
    })),
  });
}

export async function handleSetActiveCoproperty(req: Request): Promise<Response> {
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
  const res = await withTenantRequest(req, async (tx, ctx) => {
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
  return res;
}

function tenantBase(
  ctx: TenantContext,
  active: ActiveCopropertySession | null,
) {
  return {
    coproperty_id: ctx.copropertyId,
    management_company_id: ctx.managementCompanyId,
    roles: ctx.roles,
    active_coproperty_matches_header: active?.copropertyId === ctx.copropertyId,
  };
}

export function handleDevAuthStatus(): Response {
  return Response.json({
    dev_auth: isDevAuthEnabled(),
    better_auth: "e0_2_scaffold",
  });
}

// Better Auth handler, mounted under /api/auth/* (basePath in auth/auth.ts).
export const authHandler = auth.handler;
