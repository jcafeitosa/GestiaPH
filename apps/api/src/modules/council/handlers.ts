import {
  FISCAL_OVERSIGHT_ROLES,
  hasAnyRole,
  hasCouncilShellAccess,
  Role,
} from "../../auth/roles.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { persistenceNotImplementedResponse } from "../domain/persistence-pending.ts";

/**
 * GET /v1/council/dashboard-summary — DB-D shell (M14). Widgets M32/M36 answer 501 until persistence lands.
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

  // Widgets M32 and M36 need persistence; no fixture data is served.
  return persistenceNotImplementedResponse();
}
