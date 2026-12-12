import {
  FISCAL_OVERSIGHT_ROLES,
  hasAnyRole,
  hasCouncilShellAccess,
  Role,
} from "../../auth/roles.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { countPendingApprovals } from "../governance/store.ts";

/**
 * GET /v1/council/dashboard-summary — DB-D shell (M14). M36 pending approvals come from Postgres. M32 widgets are
 * null (pending) until rendicion persistence lands, so no fixture data is served.
 */
export async function handleCouncilDashboardSummary(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const canCouncil = hasCouncilShellAccess(ctxOrErr.roles);
  const canFiscalRead = hasAnyRole(ctxOrErr.roles, FISCAL_OVERSIGHT_ROLES);
  const isAdminPh = ctxOrErr.roles.includes(Role.ADMIN_PH);

  if (!canCouncil && !canFiscalRead && !isAdminPh) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({
    shell: "DB-D",
    coproperty_id: ctxOrErr.copropertyId,
    roles: ctxOrErr.roles,
    widgets: {
      // M36: real data from Postgres.
      pending_approvals_m36: await countPendingApprovals(ctxOrErr),
      // M32: pending until rendicion persistence lands. Null, never a fixture value.
      rendicion_period_open_m32: null,
      prestacion_administradora_pending: null,
      portal_transparencia_nivel: null,
    },
  });
}
