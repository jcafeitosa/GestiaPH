import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import {
  hasCouncilShellAccess,
  Role,
  FISCAL_OVERSIGHT_ROLES,
  hasAnyRole,
} from "../../auth/roles.ts";
import { buildMonthClose, MONTH_CLOSE_PERIOD, periodBounds } from "./month-close.ts";
import { monthClosePayments } from "./store.ts";

/**
 * GET /v1/finance/month-close?period=YYYY-MM.
 *
 * Returns the real month-close checklist for the period: Wompi matching is computed from the persisted
 * payment intents (no pending payment left), while bank reconciliation and the ledger close stay false
 * because those sources are not persisted yet. Never a fabricated close (issue #402).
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

  const period = new URL(request.url).searchParams.get("period") ?? "";
  if (!MONTH_CLOSE_PERIOD.test(period)) {
    return Response.json(
      { error: "invalid_period", message: "period debe tener formato YYYY-MM." },
      { status: 422 },
    );
  }

  const { start, end } = periodBounds(period);
  const payments = await monthClosePayments(ctxOrErr, start, end);
  return Response.json(
    buildMonthClose({
      period,
      copropertyId: ctxOrErr.copropertyId,
      payments,
      // No bank statement and no M8 ledger are persisted yet: a check without evidence stays false.
      bankReconciled: false,
      ledgerClosed: false,
    }),
  );
}
