import { hasCouncilShellAccess, Role } from "../../auth/roles.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { DomainError, VOTE_CHOICES } from "../approvals-signature/domain.ts";
import { persistenceNotImplementedResponse } from "../domain/persistence-pending.ts";
import {
  ApprovalAlreadyVotedError,
  type ApprovalQuorum,
  type ApprovalRecord,
  castApprovalVote,
  createApproval,
  createApprovalRequest,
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

export function approvalsListResponse(
  items: ApprovalRecord[],
  roles: readonly string[],
): Response {
  return Response.json({ items, can_vote: canVoteOnApproval(roles) });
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

  return approvalsListResponse(await listApprovals(ctxOrErr), ctxOrErr.roles);
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const text = await request.text();
    if (!text.trim()) return {};
    const parsed = JSON.parse(text) as unknown;
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function handleCreateApproval(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const canCreate =
    hasCouncilShellAccess(ctxOrErr.roles) || ctxOrErr.roles.includes(Role.ADMIN_PH);
  if (!canCreate) return errorResponse("forbiddenRole");

  const body = await readJsonBody(request);
  const id = typeof body.id === "string" ? body.id : "";
  const title = typeof body.title === "string" ? body.title : "";
  const amountMinor =
    typeof body.amount_minor === "number" && Number.isFinite(body.amount_minor)
      ? body.amount_minor
      : body.amount_minor === null
        ? null
        : 0;
  const quorumRaw = body.quorum === "double" || body.quorum === "triple" || body.quorum === "plenary"
    ? body.quorum
    : "double";
  const votesRequired =
    typeof body.votes_required === "number" && Number.isInteger(body.votes_required) && body.votes_required > 0
      ? body.votes_required
      : 2;
  const moduleRef =
    body.module_ref === "M36" || body.module_ref === "M32" || body.module_ref === "M10"
      ? body.module_ref
      : "M36";
  const mode = typeof body.mode === "string" ? body.mode : "DUAL";
  const order = typeof body.order === "string" ? body.order : "sequential";

  try {
    const record = await createApproval(ctxOrErr, {
      id,
      title,
      amountMinor,
      quorum: quorumRaw as ApprovalQuorum,
      votesRequired,
      moduleRef: moduleRef as "M36" | "M32" | "M10",
      mode,
      order,
    });
    return Response.json({ approval: record }, { status: 201 });
  } catch (err) {
    if (err instanceof DomainError) {
      const status = err.code === "invalid_mode" || err.code === "invalid_order" ? 422 : 400;
      return Response.json({ error: err.code, message: err.message }, { status });
    }
    throw err;
  }
}

export async function handleCreateApprovalRequest(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const canCreate =
    hasCouncilShellAccess(ctxOrErr.roles) || ctxOrErr.roles.includes(Role.ADMIN_PH);
  if (!canCreate) return errorResponse("forbiddenRole");

  const body = await readJsonBody(request);
  const ownerPersonId = typeof body.owner_person_id === "string" ? body.owner_person_id : "";
  const subjectType = typeof body.subject_type === "string" ? body.subject_type : "";
  const subjectId = typeof body.subject_id === "string" ? body.subject_id : "";
  const id = typeof body.id === "string" ? body.id : crypto.randomUUID();
  const mode = typeof body.mode === "string" ? body.mode : "DUAL";
  const order = typeof body.order === "string" ? body.order : "sequential";

  try {
    await createApprovalRequest(ctxOrErr, {
      id,
      ownerPersonId,
      subjectType,
      subjectId,
      mode,
      order,
    });
    return Response.json({ approval_request_id: id }, { status: 201 });
  } catch (err) {
    if (err instanceof DomainError) {
      const status =
        err.code === "owner_required" || err.code === "invalid_subject" ? 422 : 400;
      return Response.json({ error: err.code, message: err.message }, { status });
    }
    throw err;
  }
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

  const body = await readJsonBody(request);
  // Backward-compat: no body defaults to approve (legacy contracts/governance.ts vote).
  const voteRaw = typeof body.vote === "string" ? body.vote : "approve";
  if (!(VOTE_CHOICES as readonly string[]).includes(voteRaw)) {
    return Response.json(
      { error: "invalid_vote", message: "El voto debe ser approve, reject o abstain." },
      { status: 400 },
    );
  }
  const vote = voteRaw as "approve" | "reject" | "abstain";

  let updated: ApprovalRecord | null;
  try {
    updated = await castApprovalVote(ctxOrErr, approvalId, vote);
  } catch (err) {
    if (err instanceof ApprovalAlreadyVotedError)
      return errorResponse("approvalAlreadyVoted");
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

  // M32 has no completion act/persistence yet (council/handlers.ts:36-37 null widgets; tests pin 501).
  // Kept at 501: wiring assertM36Completed here would need a DB query and break prod-probe tests.
  // Gap: M32 completion act must call assertM36Completed (409 signature_not_completed) when it lands.
  return persistenceNotImplementedResponse();
}
