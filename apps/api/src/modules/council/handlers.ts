import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import {
  hasCouncilShellAccess,
  hasAnyRole,
  Role,
  FISCAL_OVERSIGHT_ROLES,
} from "../../auth/roles.ts";
import {
  DEV_FIXTURES_ENABLED,
  getRendicionOpenPeriod,
  portalTransparenciaNivel,
  prestacionAdministradoraPending,
  persistenceNotImplementedResponse,
} from "../domain/dev-fixtures.ts";
import { countPendingApprovals } from "../governance/store.ts";

/**
 * GET /v1/council/dashboard-summary — DB-D shell (M14); widgets M32/M36 dev fixtures E1.
 */
export async function handleCouncilDashboardSummary(
  request: Request,
): Promise<Response> {
  if (!DEV_FIXTURES_ENABLED) return persistenceNotImplementedResponse();
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const canCouncil = hasCouncilShellAccess(ctxOrErr.roles);
  const canFiscalRead = hasAnyRole(ctxOrErr.roles, FISCAL_OVERSIGHT_ROLES);
  const isAdminPh = ctxOrErr.roles.includes(Role.ADMIN_PH);

  if (!canCouncil && !canFiscalRead && !isAdminPh) {
    return errorResponse("forbiddenRole");
  }

  const openRendicion = getRendicionOpenPeriod(ctxOrErr.copropertyId);

  return Response.json({
    shell: "DB-D",
    coproperty_id: ctxOrErr.copropertyId,
    roles: ctxOrErr.roles,
    widgets: {
      pending_approvals_m36: await countPendingApprovals(ctxOrErr),
      rendicion_period_open_m32: openRendicion?.period ?? null,
      prestacion_administradora_pending: prestacionAdministradoraPending(
        ctxOrErr.copropertyId,
      ),
      portal_transparencia_nivel: portalTransparenciaNivel(
        ctxOrErr.copropertyId,
      ),
    },
  });
}