import { createHash } from "node:crypto";
import {
  approvalCreateRequestSchema,
  approvalRequestCreateRequestSchema,
  approvalVoteRequestSchema,
} from "@gestiaph/contracts/governance";
import {
  PERMISSIONS,
  hasPermission,
  rolesForPermission,
} from "../../auth/permission-matrix.ts";
import { clientIp } from "../../tenant/audit.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { assertSubjectRef } from "../approvals-signature/consumption.ts";
import { assertM36Completed, DomainError, VOTE_CHOICES } from "../approvals-signature/domain.ts";
import {
  ApprovalAlreadyExistsError,
  ApprovalAlreadyVotedError,
  type ApprovalQuorum,
  type ApprovalRecord,
  type ApprovalPage,
  castApprovalVote,
  createApproval,
  createApprovalRequest,
  hasApprovedRendicionApproval,
  listApprovals,
} from "./store.ts";

/**
 * M36 spec, matriz de papéis (RF-170 #442): quem vota como consejo vem da matriz central
 * (auth/permission-matrix.ts), fonte única também consumida pelo catálogo OpenAPI. O
 * secretario_consejo não vota (✖); ele redige e convoca, e lê o shell do consejo.
 */
export const VOTING_ROLES: readonly string[] = rolesForPermission(PERMISSIONS.GOVERNANCE_APPROVALS_VOTE);

export function canVoteOnApproval(roles: readonly string[]): boolean {
  return hasPermission(roles, PERMISSIONS.GOVERNANCE_APPROVALS_VOTE);
}

export function approvalsListResponse(
  page: ApprovalPage,
  roles: readonly string[],
): Response {
  return Response.json({ items: page.items, next_cursor: page.next_cursor, can_vote: canVoteOnApproval(roles) });
}

export async function handleListApprovals(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!hasPermission(ctxOrErr.roles, PERMISSIONS.GOVERNANCE_APPROVALS_READ)) {
    return errorResponse("forbiddenRole");
  }

  // RF-174 (#446): the approvals of one anchored object. subject_type and subject_id come as a
  // pair; a half filter or an invalid subject_type is 422 invalid_subject, never a silent
  // unfiltered list that would let a consumer act on the wrong approval.
  const params = new URL(request.url).searchParams;
  const subjectType = params.get("subject_type") ?? undefined;
  const subjectId = params.get("subject_id") ?? undefined;
  if ((subjectType === undefined) !== (subjectId === undefined)) {
    return Response.json(
      { error: "invalid_subject", message: "subject_type and subject_id are set together." },
      { status: 422 },
    );
  }
  if (subjectType !== undefined && subjectId !== undefined) {
    try {
      assertSubjectRef({ subjectType, subjectId });
    } catch {
      return Response.json(
        { error: "invalid_subject", message: "Invalid subject reference." },
        { status: 422 },
      );
    }
  }

  const limitRaw = params.get("limit");
  const limit = limitRaw === null ? 50 : /^(?:[1-9]\d?|100)$/.test(limitRaw) ? Number(limitRaw) : Number.NaN;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return errorResponse("validationFailed");
  }
  try {
    return approvalsListResponse(
      await listApprovals(ctxOrErr, {
        subjectType,
        subjectId,
        limit,
        cursor: params.get("cursor") ?? undefined,
      }),
      ctxOrErr.roles,
    );
  } catch (err) {
    if (err instanceof DomainError && err.code === "invalid_cursor") return errorResponse("validationFailed");
    throw err;
  }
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

type ValidationIssue = { path: PropertyKey[]; message: string };

/** Keeps the documented domain codes for mode/order and uses validation_failed for the rest. */
function validationResponse(issues: readonly ValidationIssue[]): Response {
  const first = issues[0];
  const field = String(first?.path[0] ?? "");
  if (field === "mode") {
    return Response.json({ error: "invalid_mode", message: "Modo de aprobación inválido." }, { status: 422 });
  }
  if (field === "order") {
    return Response.json({ error: "invalid_order", message: "Orden de firma inválido." }, { status: 422 });
  }
  return Response.json(
    { error: "validation_failed", message: first?.message ?? "Revisa los datos enviados." },
    { status: 422 },
  );
}

export async function handleCreateApproval(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!hasPermission(ctxOrErr.roles, PERMISSIONS.GOVERNANCE_APPROVALS_CREATE)) {
    return errorResponse("forbiddenRole");
  }

  const parsed = approvalCreateRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return validationResponse(parsed.error.issues);
  const body = parsed.data;
  // F-01: a flow without an id was inserted with id "" and every later vote 404'd. The API names it instead.
  const id = body.id ?? `appr-${crypto.randomUUID()}`;

  try {
    const record = await createApproval(ctxOrErr, {
      id,
      title: body.title,
      amountMinor: body.amount_minor === undefined ? 0 : body.amount_minor,
      quorum: (body.quorum ?? "double") as ApprovalQuorum,
      votesRequired: body.votes_required ?? 2,
      moduleRef: body.module_ref ?? "M36",
      mode: body.mode ?? "DUAL",
      order: body.order ?? "sequential",
      subjectType: body.subject_type ?? null,
      subjectId: body.subject_id ?? null,
    });
    return Response.json({ approval: record }, { status: 201 });
  } catch (err) {
    if (err instanceof ApprovalAlreadyExistsError) return errorResponse("duplicateRecord");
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

  if (!hasPermission(ctxOrErr.roles, PERMISSIONS.GOVERNANCE_APPROVAL_REQUESTS_CREATE)) {
    return errorResponse("forbiddenRole");
  }

  const parsed = approvalRequestCreateRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return validationResponse(parsed.error.issues);
  const body = parsed.data;
  const id = body.id ?? crypto.randomUUID();

  try {
    await createApprovalRequest(ctxOrErr, {
      id,
      ownerPersonId: body.owner_person_id ?? "",
      subjectType: body.subject_type ?? "",
      subjectId: body.subject_id ?? "",
      mode: body.mode ?? "DUAL",
      order: body.order ?? "sequential",
      reason: body.reason ?? null,
      dueAt: body.due_at ? new Date(body.due_at) : null,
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

  const parsed = approvalVoteRequestSchema.safeParse(await readJsonBody(request));
  // Backward-compat: no body defaults to approve (legacy contracts/governance.ts vote).
  const vote = parsed.success ? (parsed.data.vote ?? "approve") : "approve";
  if (!parsed.success || !(VOTE_CHOICES as readonly string[]).includes(vote)) {
    return Response.json(
      { error: "invalid_vote", message: "El voto debe ser approve, reject o abstain." },
      { status: 400 },
    );
  }

  // PII: only the SHA-256 of the client IP is stored, never the address. clientIp reads X-Real-IP, which the
  // reverse proxy overwrites with $remote_addr; X-Forwarded-For is appended to, so its first entry is
  // client-controlled and is not evidence (apps/api/src/tenant/audit.ts).
  const ip = clientIp(request);
  const ipHash = ip ? createHash("sha256").update(ip).digest("hex") : null;

  let updated: ApprovalRecord | null;
  try {
    updated = await castApprovalVote(ctxOrErr, approvalId, vote, { ipHash });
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

  if (!hasPermission(ctxOrErr.roles, PERMISSIONS.GOVERNANCE_RENDICION_READ)) {
    return errorResponse("forbiddenRole");
  }

  // M32 RN-2 / M36 RN-9 (#543, T-8): the rendición is completed only with M36 completed. M32 has no
  // persistence of its own yet, so completion is derived from this coproperty's M32 approval flow:
  // without an approved one the gate answers 409 signature_not_completed; with one, the rendición
  // reports completed. The period fields stay null until the M32 periods table lands.
  try {
    assertM36Completed(await hasApprovedRendicionApproval(ctxOrErr));
  } catch (err) {
    if (err instanceof DomainError && err.code === "signature_not_completed") {
      return Response.json(
        {
          error: "signature_not_completed",
          message: "La rendición aún no cuenta con la aprobación del consejo registrada.",
        },
        { status: 409 },
      );
    }
    throw err;
  }
  return Response.json({
    open_period: null,
    status: "completada",
    prestacion_administradora_required: false,
  });
}
