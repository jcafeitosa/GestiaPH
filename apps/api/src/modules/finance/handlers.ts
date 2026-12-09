import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import {
  hasCouncilShellAccess,
  Role,
  FISCAL_OVERSIGHT_ROLES,
  hasAnyRole,
} from "../../auth/roles.ts";

/**
 * Month close needs bank reconciliation, Wompi matching and ledger close (M8/M9).
 * None of them is persisted yet, so the endpoint answers 501 instead of fabricating a close status.
 */
export async function handleMonthClose(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const canRead =
    hasCouncilShellAccess(ctxOrErr.roles) ||
    hasAnyRole(ctxOrErr.roles, FISCAL_OVERSIGHT_ROLES) ||
    ctxOrErr.roles.includes(Role.ADMIN_PH) ||
    ctxOrErr.roles.includes(Role.DIRECTOR) ||
    ctxOrErr.roles.includes(Role.ACCOUNTANT);

  if (!canRead) return errorResponse("forbiddenRole");

  return Response.json(
    {
      error: "not_implemented",
      message: "Cierre mensual aún no está disponible.",
    },
    { status: 501 },
  );
}
