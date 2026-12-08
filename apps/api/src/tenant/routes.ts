import { sql } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { coproperties } from "../db/schema.ts";
import { withTenantContext } from "./rls.ts";
import { requireTenantContext } from "./guard.ts";
import {
  getActiveCoproperty,
  listMembershipsForUser,
  setActiveCoproperty,
} from "./dev-store.ts";
import { errorResponse } from "./errors.ts";
import {
  isDevAuthEnabled,
  isUuidV4,
  resolveUserIdFromRequest,
} from "./auth-dev.ts";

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

  let body: { coproperty_id?: string };
  try {
    body = (await req.json()) as { coproperty_id?: string };
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }

  const copropertyId = body.coproperty_id?.trim();
  if (!copropertyId || !isUuidV4(copropertyId)) {
    return errorResponse("invalidCopropertyId");
  }

  const session = setActiveCoproperty(userOrErr, copropertyId);
  if (!session) return errorResponse("forbiddenCoproperty");

  return Response.json({
    active_coproperty_id: session.copropertyId,
    management_company_id: session.managementCompanyId,
    updated_at: session.updatedAt,
  });
}

export async function handleTenantPing(req: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(req);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const active = getActiveCoproperty(ctxOrErr.userId);
  const base = {
    coproperty_id: ctxOrErr.copropertyId,
    management_company_id: ctxOrErr.managementCompanyId,
    roles: ctxOrErr.roles,
    active_coproperty_matches_header: active?.copropertyId === ctxOrErr.copropertyId,
  };

  // Dev auth uses the in-memory store: no tenant rows in Postgres to verify.
  if (isDevAuthEnabled()) {
    return Response.json({
      ...base,
      rls_session: { app_coproperty_id: null, app_management_company_id: null, visible_coproperties: null },
    });
  }

  // Production: read the RLS session back from inside the tenant transaction, and count
  // the coproperties RLS exposes. Expected: exactly 1 (the active one).
  const rls = await withTenantContext(
    {
      userId: ctxOrErr.userId,
      copropertyId: ctxOrErr.copropertyId,
      managementCompanyId: ctxOrErr.managementCompanyId,
    },
    async (tx) => {
      const [vars] = await tx.execute<{ coproperty_id: string | null; management_company_id: string | null }>(
        sql`select current_setting('app.coproperty_id', true) as coproperty_id,
                   current_setting('app.management_company_id', true) as management_company_id`,
      );
      const visible = await tx.select({ id: coproperties.id }).from(coproperties);
      return { vars, visibleCount: visible.length };
    },
  );

  return Response.json({
    ...base,
    rls_session: {
      app_coproperty_id: rls.vars?.coproperty_id ?? null,
      app_management_company_id: rls.vars?.management_company_id ?? null,
      visible_coproperties: rls.visibleCount,
    },
  });
}

export function handleDevAuthStatus(): Response {
  return Response.json({
    dev_auth: isDevAuthEnabled(),
    better_auth: "e0_2_scaffold",
  });
}

// Better Auth handler, mounted under /api/auth/* (basePath in auth/auth.ts).
export const authHandler = auth.handler;
