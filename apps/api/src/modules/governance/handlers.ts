import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import {
  hasCouncilShellAccess,
  Role,
} from "../../auth/roles.ts";
import {
  DEV_FIXTURES_ENABLED,
  getRendicionOpenPeriod,
  persistenceNotImplementedResponse,
} from "../domain/dev-fixtures.ts";
import {
  ApprovalAlreadyVotedError,
  type ApprovalRecord,
  castApprovalVote,
  listApprovals,
} from "./store.ts";

/**
 * M36 spec, matriz de papéis: quem vota como consejo. O secretario_consejo não vota (✖); ele redige e
 * convoca. A leitura do shell do consejo continua aceitando o secretario (hasCouncilShellAccess).
 */
export const VOTING_ROLES: readonly string[] = [
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
];

export function canVoteOnApproval(roles: readonly string[]): boolean {
  return roles.some((r) => VOTING_ROLES.includes(r));
}

export async function handleListApprovals(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const canRead =
    hasCouncilShellAccess(ctxOrErr.roles) ||
    ctxOrErr.roles.includes(Role.ADMIN_PH) ||
    ctxOrErr.roles.includes(Role.REVISOR_FISCAL) ||
    // CEO decision 2026-12-10 (revocable by Julio): the accountant prepares the accounts, so it reads
    // approvals and rendición status. It never votes (canVoteOnApproval stays council-only).
    ctxOrErr.roles.includes(Role.ACCOUNTANT);

  if (!canRead) return errorResponse("forbiddenRole");

  return Response.json({ items: await listApprovals(ctxOrErr) });
}

export async function handleVoteApproval(
  request: Request,
  approvalId: string,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canVoteOnApproval(ctxOrErr.roles)) {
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
    ctxOrErr.roles.includes(Role.REVISOR_FISCAL) ||
    // CEO decision 2026-12-10 (revocable by Julio): the accountant prepares the accounts, so it reads
    // approvals and rendición status. It never votes (canVoteOnApproval stays council-only).
    ctxOrErr.roles.includes(Role.ACCOUNTANT);

  if (!canRead) return errorResponse("forbiddenRole");

  const open = getRendicionOpenPeriod(ctxOrErr.copropertyId);
  return Response.json({
    open_period: open?.period ?? null,
    status: open?.status ?? null,
    prestacion_administradora_required:
      open?.prestacion_administradora_required ?? false,
  });
}