import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import {
  hasCouncilShellAccess,
  Role,
  FISCAL_OVERSIGHT_ROLES,
  hasAnyRole,
} from "../../auth/roles.ts";
import { getMonthClose } from "../domain/dev-fixtures.ts";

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

  const url = new URL(request.url);
  const period =
    url.searchParams.get("period")?.trim() ??
    new Date().toISOString().slice(0, 7);

  const snapshot = getMonthClose(ctxOrErr.copropertyId, period);
  if (snapshot) {
    return Response.json({
      period: snapshot.period,
      coproperty_id: snapshot.copropertyId,
      bank_reconciled: snapshot.bank_reconciled,
      wompi_matched: snapshot.wompi_matched,
      ledger_closed: snapshot.ledger_closed,
    });
  }

  return Response.json({
    period,
    coproperty_id: ctxOrErr.copropertyId,
    bank_reconciled: false,
    wompi_matched: false,
    ledger_closed: false,
  });
}