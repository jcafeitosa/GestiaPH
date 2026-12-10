import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import {
  hasCouncilShellAccess,
  Role,
} from "../../auth/roles.ts";
import {
  ApprovalAlreadyVotedError,
  type ApprovalRecord,
  castApprovalVote,
  DEV_FIXTURES_ENABLED,
  getRendicionOpenPeriod,
  listApprovals,
  persistenceNotImplementedResponse,
} from "../domain/dev-fixtures.ts";

export async function handleListApprovals(request: Request): Promise<Response> {
  if (!DEV_FIXTURES_ENABLED) return persistenceNotImplementedResponse();
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const canRead =
    hasCouncilShellAccess(ctxOrErr.roles) ||
    ctxOrErr.roles.includes(Role.ADMIN_PH) ||
    ctxOrErr.roles.includes(Role.REVISOR_FISCAL);

  if (!canRead) return errorResponse("forbiddenRole");

  return Response.json({
    items: listApprovals(ctxOrErr.copropertyId),
  });
}

export async function handleVoteApproval(
  request: Request,
  approvalId: string,
): Promise<Response> {
  if (!DEV_FIXTURES_ENABLED) return persistenceNotImplementedResponse();
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!hasCouncilShellAccess(ctxOrErr.roles)) {
    return errorResponse("forbiddenRole");
  }

  let updated: ApprovalRecord | null;
  try {
    updated = await castApprovalVote(ctxOrErr, approvalId);
  } catch (err) {
    if (err instanceof ApprovalAlreadyVotedError) return errorResponse("approvalAlreadyVoted");
    throw err;
  }
  if (!updated) {
    return Response.json(
      {
        error: "approval_not_found",
        message: "No encontramos la aprobación o ya está cerrada.",
      },
      { status: 404 },
    );
  }

  return Response.json({ approval: updated });
}

export async function handleRendicionStatus(
  request: Request,
): Promise<Response> {
  if (!DEV_FIXTURES_ENABLED) return persistenceNotImplementedResponse();
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const canRead =
    hasCouncilShellAccess(ctxOrErr.roles) ||
    ctxOrErr.roles.includes(Role.ADMIN_PH) ||
    ctxOrErr.roles.includes(Role.REVISOR_FISCAL);

  if (!canRead) return errorResponse("forbiddenRole");

  const open = getRendicionOpenPeriod(ctxOrErr.copropertyId);
  return Response.json({
    open_period: open?.period ?? null,
    status: open?.status ?? null,
    prestacion_administradora_required:
      open?.prestacion_administradora_required ?? false,
  });
}