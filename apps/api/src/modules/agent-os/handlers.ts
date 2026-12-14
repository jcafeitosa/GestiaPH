// M42 /v1/ai routes. Two kinds of caller, never mixed:
// - agent routes take the agent token (header x-agent-token, verified HMAC); a session without token gets 401;
// - human routes take the normal session (requireTenantContext); a valid agent token there gets 403 (RN-7, RN-9).
// Ids are validated before any query, so a malformed id answers 404 without touching the database.
import {
  approvalDecisionBodySchema,
  completeRunBodySchema,
  createAiRunBodySchema,
  createMandateBodySchema,
  killSwitchReleaseRequestBodySchema,
  listApprovalsQuerySchema,
  gaosUsageQuerySchema,
  listTasksQuerySchema,
  engageKillSwitchBodySchema,
  releaseKillSwitchBodySchema,
  requestApprovalBodySchema,
  recordToolCallBodySchema,
  runBodyMatchesPrincipal,
} from "@gestiaph/contracts/agent-os";
import { Role } from "../../auth/roles.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { runAsPlatformOperator } from "../platform/guard.ts";
import { AGENT_TOKEN_HEADER, verifyAgentToken } from "./agent-token.ts";
import { aiErrorResponse, aiErrors } from "./errors.ts";
import {
  cancelRun,
  changeMandateStatus,
  completeRun,
  createMandate,
  decideApproval,
  confirmDraft,
  engageGlobalKillSwitch,
  getMandateByAgent,
  getPlatformUsage,
  engageKillSwitch,
  getAiRunDetail,
  issueAgentToken,
  listAiRuns,
  listApprovals,
  listKillSwitches,
  listMandates,
  openAiRun,
  pauseRun,
  recordToolCall,
  releaseKillSwitch,
  requestApproval,
  requestKillSwitchRelease,
  resumeRun,
  type AgentActor,
} from "./service.ts";
import { AiDomainError } from "./state-machine.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RUN_READ_ROLES = [Role.ADMIN_PH, Role.DIRECTOR] as const;
const KILL_SWITCH_ROLES = [Role.ADMIN_PH, Role.DIRECTOR] as const;
const DECISION_ROLES = [Role.ADMIN_PH, Role.DIRECTOR] as const;

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

/** Agent identity from the token only. No token: 401 agent_token_required, even with a valid session. */
async function agentActor(request: Request): Promise<AgentActor | Response> {
  const token = request.headers.get(AGENT_TOKEN_HEADER)?.trim();
  if (!token) return aiErrorResponse(aiErrors.agentTokenRequired());
  const verdict = verifyAgentToken(token);
  if (!verdict.ok) return aiErrorResponse(aiErrors.agentTokenInvalid());
  return { ...verdict.principal, managementCompanyId: verdict.managementCompanyId };
}

/**
 * Human identity for a tenant route. A request carrying an agent token is an agent: a valid one is refused with the
 * route's own refusal (human_only_action, or segregation_of_duties for a decision); an invalid one is 401.
 */
async function humanContext(
  request: Request,
  roles: readonly string[],
  refuseAgent: () => Response,
) {
  if (request.headers.has(AGENT_TOKEN_HEADER)) {
    const agent = await agentActor(request);
    if (agent instanceof Response) return agent;
    return refuseAgent();
  }
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => roles.includes(r))) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

// ---------- Agent routes ----------

export async function handleOpenAiRun(request: Request): Promise<Response> {
  const agent = await agentActor(request);
  if (agent instanceof Response) return agent;
  const body = await readJson(request);
  const parsed = body ? createAiRunBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  if (!runBodyMatchesPrincipal(agent, parsed.data)) return aiErrorResponse(new AiDomainError("mandateOutOfScope"));
  try {
    const { run, replayed } = await openAiRun(agent, parsed.data);
    return Response.json({ run }, { status: replayed ? 200 : 201 });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleRecordToolCall(request: Request, runId: string): Promise<Response> {
  const agent = await agentActor(request);
  if (agent instanceof Response) return agent;
  if (!UUID_RE.test(runId)) return aiErrorResponse(aiErrors.runNotFound());
  const body = await readJson(request);
  const parsed = body ? recordToolCallBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  try {
    const { toolCall, replayed } = await recordToolCall(agent, runId, parsed.data);
    return Response.json({ tool_call: toolCall }, { status: replayed ? 200 : 201 });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleRequestApproval(request: Request, runId: string): Promise<Response> {
  const agent = await agentActor(request);
  if (agent instanceof Response) return agent;
  if (!UUID_RE.test(runId)) return aiErrorResponse(aiErrors.runNotFound());
  const body = await readJson(request);
  const parsed = body ? requestApprovalBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  if (Date.parse(parsed.data.due_at) <= Date.now()) return errorResponse("validationFailed");
  try {
    const out = await requestApproval(agent, runId, parsed.data);
    return Response.json({ approval_request: out.approval, run: out.run }, { status: 201 });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleCompleteRun(request: Request, runId: string): Promise<Response> {
  const agent = await agentActor(request);
  if (agent instanceof Response) return agent;
  if (!UUID_RE.test(runId)) return aiErrorResponse(aiErrors.runNotFound());
  const body = await readJson(request);
  const parsed = body ? completeRunBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  try {
    return Response.json({ run: await completeRun(agent, runId, parsed.data) });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

// ---------- Human routes (tenant) ----------

export async function handleGetAiRun(request: Request, runId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, RUN_READ_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(runId)) return aiErrorResponse(aiErrors.runNotFound());
  try {
    return Response.json(await getAiRunDetail(ctxOrErr, runId));
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleCancelAiRun(request: Request, runId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, RUN_READ_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(runId)) return aiErrorResponse(aiErrors.runNotFound());
  try {
    return Response.json({ run: await cancelRun(ctxOrErr, runId) });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleDecideApproval(request: Request, approvalId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, DECISION_ROLES, () => errorResponse("segregationOfDuties"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(approvalId)) return aiErrorResponse(aiErrors.approvalNotFound());
  const body = await readJson(request);
  const parsed = body ? approvalDecisionBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  try {
    const out = await decideApproval(ctxOrErr, approvalId, parsed.data.decision);
    if (out.expired) return aiErrorResponse(aiErrors.approvalExpired());
    return Response.json({ approval_request: out.approval, run: out.run });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleEngageKillSwitch(request: Request): Promise<Response> {
  const ctxOrErr = await humanContext(request, KILL_SWITCH_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  const parsed = body ? engageKillSwitchBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  // A global switch is platform-only (platform route below): a tenant admin gets 403 here.
  if (parsed.data.scope === "global") return errorResponse("forbiddenRole");
  try {
    return Response.json({ kill_switch: await engageKillSwitch(ctxOrErr, parsed.data) }, { status: 201 });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleReleaseKillSwitch(request: Request, killSwitchId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, KILL_SWITCH_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(killSwitchId)) return aiErrorResponse(aiErrors.killSwitchNotFound());
  const body = await readJson(request);
  const parsed = body ? releaseKillSwitchBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  try {
    const released = await releaseKillSwitch(ctxOrErr, killSwitchId, parsed.data.approval_request_id);
    return Response.json({ kill_switch: released });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleListKillSwitches(request: Request): Promise<Response> {
  const ctxOrErr = await humanContext(request, KILL_SWITCH_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  return Response.json({ kill_switches: await listKillSwitches(ctxOrErr) });
}

// ---------- Platform route (global kill switch) ----------

export async function handleEngageGlobalKillSwitch(request: Request): Promise<Response> {
  // Errors are thrown out of the platform transaction (so it rolls back) and mapped here.
  try {
    return await runAsPlatformOperator(request, async (tx, operator) => {
      const body = await readJson(request);
      const parsed = body ? engageKillSwitchBodySchema.safeParse(body) : null;
      if (!parsed?.success) return errorResponse("validationFailed");
      if (parsed.data.scope !== "global" || parsed.data.target_id !== null) return errorResponse("validationFailed");
      const killSwitchRow = await engageGlobalKillSwitch(tx, operator.userId, parsed.data);
      return Response.json({ kill_switch: killSwitchRow }, { status: 201 });
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

// ---------- Human routes: run control, approvals, mandates, kill-switch release requests ----------

export async function handlePauseAiRun(request: Request, runId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, RUN_READ_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(runId)) return aiErrorResponse(aiErrors.runNotFound());
  try {
    return Response.json({ run: await pauseRun(ctxOrErr, runId) });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleResumeAiRun(request: Request, runId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, RUN_READ_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(runId)) return aiErrorResponse(aiErrors.runNotFound());
  try {
    return Response.json({ run: await resumeRun(ctxOrErr, runId) });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleListAiApprovals(request: Request): Promise<Response> {
  const ctxOrErr = await humanContext(request, DECISION_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const parsed = listApprovalsQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return errorResponse("validationFailed");
  return Response.json({ approval_requests: await listApprovals(ctxOrErr, parsed.data.status) });
}

export async function handleCreateMandate(request: Request): Promise<Response> {
  const ctxOrErr = await humanContext(request, KILL_SWITCH_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  const parsed = body ? createMandateBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  try {
    return Response.json({ mandate: await createMandate(ctxOrErr, parsed.data) }, { status: 201 });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleChangeMandateStatus(
  request: Request,
  mandateId: string,
  to: "suspended" | "revoked",
): Promise<Response> {
  const ctxOrErr = await humanContext(request, KILL_SWITCH_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(mandateId)) return aiErrorResponse(aiErrors.mandateNotFound());
  try {
    return Response.json({ mandate: await changeMandateStatus(ctxOrErr, mandateId, to) });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

/** Only an administrator issues an agent token: a supervisor cannot mint credentials for an agent. */
export async function handleIssueAgentToken(request: Request, mandateId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, [Role.ADMIN_PH], () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(mandateId)) return aiErrorResponse(aiErrors.mandateNotFound());
  try {
    return Response.json(await issueAgentToken(ctxOrErr, mandateId));
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleRequestKillSwitchRelease(request: Request, killSwitchId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, KILL_SWITCH_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(killSwitchId)) return aiErrorResponse(aiErrors.killSwitchNotFound());
  const body = await readJson(request);
  const parsed = body ? killSwitchReleaseRequestBodySchema.safeParse(body) : null;
  if (!parsed?.success) return errorResponse("validationFailed");
  try {
    return Response.json({ approval_request: await requestKillSwitchRelease(ctxOrErr, killSwitchId, parsed.data) }, { status: 201 });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

// ---------- Slice 2: tasks, draft confirm, platform usage ----------

export async function handleListAiTasks(request: Request) {
  const ctxOrErr = await humanContext(request, RUN_READ_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const parsed = listTasksQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return errorResponse("validationFailed");
  try {
    return Response.json({ runs: await listAiRuns(ctxOrErr, parsed.data.status) });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleConfirmDraft(request: Request, draftId: string) {
  const ctxOrErr = await humanContext(request, DECISION_ROLES, () => errorResponse("segregationOfDuties"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(draftId)) return aiErrorResponse(aiErrors.toolCallNotFound());
  const key = request.headers.get("idempotency-key")?.trim() ?? "";
  if (!/^.{8,128}$/.test(key)) return errorResponse("validationFailed");
  try {
    const out = await confirmDraft(ctxOrErr, draftId);
    if (out.expired) return aiErrorResponse(aiErrors.approvalExpired());
    return Response.json({ tool_call: out.toolCall, approval_request: out.approval, run: out.run });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleGaosAdminUsage(request: Request) {
  try {
    return await runAsPlatformOperator(request, async (tx) => {
      const parsed = gaosUsageQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      if (!parsed.success) return errorResponse("validationFailed");
      const parts = parsed.data.period.split("-").map(Number);
      const start = new Date(Date.UTC(parts[0] ?? 0, (parts[1] ?? 1) - 1, 1));
      const end = new Date(Date.UTC(parts[0] ?? 0, parts[1] ?? 1, 1));
      return Response.json(await getPlatformUsage(tx, start, end));
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

// ---------- Tenant catalog: mandates (read-only; persistence and versions stay out of this list) ----------

export async function handleListAgents(request: Request): Promise<Response> {
  const ctxOrErr = await humanContext(request, RUN_READ_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  try {
    return Response.json({ agents: await listMandates(ctxOrErr) });
  } catch (err) {
    return aiErrorResponse(err);
  }
}

export async function handleGetAgent(request: Request, agentId: string): Promise<Response> {
  const ctxOrErr = await humanContext(request, RUN_READ_ROLES, () => errorResponse("humanOnlyAction"));
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(agentId)) return aiErrorResponse(aiErrors.agentNotFound());
  try {
    return Response.json({ agent: await getMandateByAgent(ctxOrErr, agentId) });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
