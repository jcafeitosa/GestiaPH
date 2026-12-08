import { auth } from "../auth/auth.ts";
import { setTenantContext, clearTenantContext } from "./rls.ts";
import { requireTenantContext, tenantRlsSessionVars } from "./guard.ts";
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

  await setTenantContext(ctxOrErr.copropertyId, ctxOrErr.managementCompanyId);
  try {
    const active = getActiveCoproperty(ctxOrErr.userId);
    const rls = tenantRlsSessionVars(ctxOrErr);
    return Response.json({
      coproperty_id: ctxOrErr.copropertyId,
      management_company_id: ctxOrErr.managementCompanyId,
      roles: ctxOrErr.roles,
      rls_session: {
        app_coproperty_id: rls.copropertyId,
        app_management_company_id: rls.managementCompanyId,
      },
      active_coproperty_matches_header:
        active?.copropertyId === ctxOrErr.copropertyId,
    });
  } finally {
    await clearTenantContext();
  }
}

export function handleDevAuthStatus(): Response {
  return Response.json({
    dev_auth: isDevAuthEnabled(),
    better_auth: "e0_2_scaffold",
  });
}

// Better Auth routes (mounted under /auth/*)
export const authHandler = auth.handler;