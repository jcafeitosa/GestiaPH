import { z } from "zod";

// M42 Agent OS core contracts (no database). Business rules: docs/specs/modulos/M42-agent-os.md §4.
// Event payloads carry only ids, enums, hashes, counts and codes (no free text, no PII).
//
// Vocabulary (same in migration 0093, schema.ts and state-machine.ts):
// - Kill switch state is 'active' | 'released'. M53 speaks of on/off: on = active (engaged), off = released.
//   Only active -> released exists; engaging again inserts a new row.
// - Money: value_limit_minor is the COP minor unit (bigint). cost_micro_usd is micro-USD (bigint).
// - Identity: user ids are text (auth user.id, max 128); agent, mandate, coproperty, run and tool call ids are uuid.
// - Agent principal: the API takes agent_id, mandate_id and coproperty_id from the agent token (ADR-019, ADR-021).
//   The OpenBot runtime never reads Postgres and never sends those ids in a body.

export const AI_API_PREFIX = "/v1/ai" as const;

const uuid = z.string().uuid({ version: "v4" });
const userId = z.string().min(1).max(128);
const sha256Hex = z.string().regex(/^[a-f0-9]{64}$/, "sha256 hex hash");
const reasonCode = z.string().regex(/^[a-z][a-z0-9_]{2,63}$/, "reason code must be snake_case");
const purposeCode = z.string().regex(/^[a-z][a-z_]{1,63}$/, "purpose code must be snake_case");
const moduleCode = z.string().regex(/^[a-z][a-z_]{1,39}$/, "module code must be snake_case");
const toolCode = z.string().min(1).max(80).regex(/^[a-z][a-z0-9_.]*$/, "tool code must match the tool id format");
const idempotencyKey = z.string().trim().min(8).max(128);
const isoDateTime = z.string().datetime({ offset: true });
const costMicroUsd = z.number().int().nonnegative().safe();
const valueLimitMinor = z.number().int().nonnegative().safe();

export const AI_RUN_STATUSES = [
  "queued",
  "running",
  "awaiting_approval",
  "paused",
  "completed",
  "failed",
  "cancelled",
  "killed",
] as const;
export const aiRunStatusSchema = z.enum(AI_RUN_STATUSES);
export type AiRunStatus = z.infer<typeof aiRunStatusSchema>;

export const AI_RISK_CLASSES = ["read", "draft", "write", "escalate"] as const;
export const aiRiskClassSchema = z.enum(AI_RISK_CLASSES);
export type AiRiskClass = z.infer<typeof aiRiskClassSchema>;

export const AI_KILL_SWITCH_SCOPES = ["global", "tenant", "module", "agent"] as const;
export const aiKillSwitchScopeSchema = z.enum(AI_KILL_SWITCH_SCOPES);
export type AiKillSwitchScope = z.infer<typeof aiKillSwitchScopeSchema>;

// 'active' = M53 on (engaged); 'released' = M53 off.
export const AI_KILL_SWITCH_STATES = ["active", "released"] as const;
export const aiKillSwitchStateSchema = z.enum(AI_KILL_SWITCH_STATES);
export type AiKillSwitchState = z.infer<typeof aiKillSwitchStateSchema>;

// Mandate status (agent_mandates.status): suspended and revoked block every tool call (M42 RN-11).
export const AI_MANDATE_STATUSES = ["active", "suspended", "revoked"] as const;
export const aiMandateStatusSchema = z.enum(AI_MANDATE_STATUSES);
export type AiMandateStatus = z.infer<typeof aiMandateStatusSchema>;

// Agent status in the registry (M52 RN-11): leave = suspended, offboarding = revoked.
export const AGENT_EMPLOYMENT_STATUSES = ["active", "suspended", "revoked"] as const;
export const agentEmploymentStatusSchema = z.enum(AGENT_EMPLOYMENT_STATUSES);
export type AgentEmploymentStatus = z.infer<typeof agentEmploymentStatusSchema>;

export const APPROVAL_STATUSES = ["pending", "approved", "rejected", "expired"] as const;
export const approvalStatusSchema = z.enum(APPROVAL_STATUSES);
export type ApprovalStatus = z.infer<typeof approvalStatusSchema>;

export const APPROVAL_DECISIONS = ["approved", "rejected", "expired"] as const;
export const approvalDecisionSchema = z.enum(APPROVAL_DECISIONS);
export type ApprovalDecision = z.infer<typeof approvalDecisionSchema>;

// ---------- Agent principal (from the agent token, never from the body) ----------

// The route takes these from the agent token. A body that carries agent_id or coproperty_id is refused (strict bodies).
export const agentPrincipalSchema = z
  .object({
    agent_id: uuid,
    mandate_id: uuid,
    coproperty_id: uuid,
  })
  .strict();
export type AgentPrincipal = z.infer<typeof agentPrincipalSchema>;

// ---------- Entities ----------

export const aiRunSchema = z
  .object({
    id: uuid,
    coproperty_id: uuid,
    mandate_id: uuid,
    agent_id: uuid,
    module_code: moduleCode,
    purpose_code: purposeCode,
    status: aiRunStatusSchema,
    cost_micro_usd: costMicroUsd,
    idempotency_key: idempotencyKey,
    started_at: isoDateTime.nullable(),
    ended_at: isoDateTime.nullable(),
    created_at: isoDateTime,
  })
  .strict();
export type AiRun = z.infer<typeof aiRunSchema>;

// The first link (seq 1) has prev_hash null; every later link has the previous hash (CHECK tool_calls_genesis_check).
export const toolCallSchema = z
  .object({
    id: uuid,
    ai_run_id: uuid,
    seq: z.number().int().positive(),
    tool_id: toolCode,
    risk_class: aiRiskClassSchema,
    input_hash: sha256Hex,
    output_hash: sha256Hex,
    prev_hash: sha256Hex.nullable(),
    hash: sha256Hex,
    idempotency_key: idempotencyKey,
    created_at: isoDateTime,
  })
  .strict()
  .superRefine((call, ctx) => {
    if ((call.seq === 1) !== (call.prev_hash === null)) {
      ctx.addIssue({ code: "custom", message: "prev_hash is null only on the first link (seq 1)", path: ["prev_hash"] });
    }
  });
export type ToolCall = z.infer<typeof toolCallSchema>;

// purpose 'tool_call': approves one recorded ToolCall of a run (content-bound: same tool_id and input_hash, single use).
// purpose 'kill_switch_release': releases one kill switch (kill_switch_id set; no run, no tool call, no agent).
export const APPROVAL_PURPOSES = ["tool_call", "kill_switch_release"] as const;
export const approvalPurposeSchema = z.enum(APPROVAL_PURPOSES);
export type ApprovalPurpose = z.infer<typeof approvalPurposeSchema>;

export const approvalRequestSchema = z
  .object({
    id: uuid,
    coproperty_id: uuid,
    purpose: approvalPurposeSchema,
    ai_run_id: uuid.nullable(),
    tool_call_id: uuid.nullable(),
    requested_by_agent_id: uuid.nullable(),
    kill_switch_id: uuid.nullable(),
    owner_user_id: userId,
    reason_code: reasonCode,
    status: approvalStatusSchema,
    due_at: isoDateTime,
    decided_by_user_id: userId.nullable(),
    decided_at: isoDateTime.nullable(),
    consumed_by_tool_call_id: uuid.nullable(),
    created_at: isoDateTime,
  })
  .strict()
  .superRefine((a, ctx) => {
    const decided = a.status === "approved" || a.status === "rejected";
    if (decided !== (a.decided_by_user_id !== null)) {
      ctx.addIssue({ code: "custom", message: "decided_by_user_id is set only when approved or rejected", path: ["decided_by_user_id"] });
    }
    if ((a.decided_at !== null) !== (a.decided_by_user_id !== null)) {
      ctx.addIssue({ code: "custom", message: "decided_at and decided_by_user_id go together", path: ["decided_at"] });
    }
    if (a.decided_by_user_id !== null && a.decided_by_user_id === a.owner_user_id) {
      ctx.addIssue({ code: "custom", message: "the decider is never the owner", path: ["decided_by_user_id"] });
    }
    const toolCallShape = a.purpose === "tool_call" && a.ai_run_id !== null && a.tool_call_id !== null && a.requested_by_agent_id !== null && a.kill_switch_id === null;
    const releaseShape =
      a.purpose === "kill_switch_release" &&
      a.ai_run_id === null &&
      a.tool_call_id === null &&
      a.requested_by_agent_id === null &&
      a.kill_switch_id !== null &&
      a.consumed_by_tool_call_id === null;
    if (!toolCallShape && !releaseShape) {
      ctx.addIssue({ code: "custom", message: "fields do not match the approval purpose", path: ["purpose"] });
    }
  });
export type ApprovalRequest = z.infer<typeof approvalRequestSchema>;

// Mandate as the API returns it (no registry fields). Status changes: active -> suspended | revoked, suspended -> active
// | revoked; revoked is final.
export const aiMandateSchema = z
  .object({
    id: uuid,
    coproperty_id: uuid,
    agent_id: uuid,
    modules: z.array(moduleCode).min(1),
    tools: z.array(toolCode).min(1),
    value_limit_minor: valueLimitMinor,
    approved_text_ref: z.string().min(1).max(128),
    status: aiMandateStatusSchema,
    created_at: isoDateTime,
  })
  .strict();
export type AiMandate = z.infer<typeof aiMandateSchema>;

export const agentMandateSchema = z.object({
  id: uuid,
  agent_id: uuid,
  coproperty_id: uuid,
  modules: z.array(moduleCode),
  tools: z.array(toolCode),
  value_limit_minor: valueLimitMinor,
  status: aiMandateStatusSchema,
  agent_employment_status: agentEmploymentStatusSchema,
  country_code: z.literal("CO"),
});
export type AgentMandate = z.infer<typeof agentMandateSchema>;

/** Tenant projection of mandates for the agents catalog: no approved_text_ref, no value limit. */
export const mandateListEntrySchema = z
  .object({
    agent_id: uuid,
    status: aiMandateStatusSchema,
    modules: z.array(moduleCode),
    tools: z.array(toolCode),
    created_at: isoDateTime,
  })
  .strict();
export type MandateListEntry = z.infer<typeof mandateListEntrySchema>;
export const agentMandateListResponseSchema = z.object({ agents: z.array(mandateListEntrySchema) }).strict();
export type AgentMandateListResponse = z.infer<typeof agentMandateListResponseSchema>;
export const agentMandateResponseSchema = z.object({ agent: mandateListEntrySchema }).strict();
export type AgentMandateResponse = z.infer<typeof agentMandateResponseSchema>;

// Target rule: global has no target; tenant and agent target a uuid; module targets a lowercase module code.
export function killSwitchTargetIssue(scope: AiKillSwitchScope, targetId: string | null): string | null {
  if (scope === "global") return targetId === null ? null : "global scope has no target_id";
  if (targetId === null) return `${scope} scope requires target_id`;
  if (scope === "module") return moduleCode.safeParse(targetId).success ? null : "module target_id must be a module code";
  return uuid.safeParse(targetId).success ? null : `${scope} target_id must be a uuid`;
}

export const killSwitchSchema = z
  .object({
    id: uuid,
    scope: aiKillSwitchScopeSchema,
    target_id: z.string().min(1).max(64).nullable(),
    reason_code: reasonCode,
    state: aiKillSwitchStateSchema,
    activated_by_user_id: userId,
    activated_at: isoDateTime,
    released_by_user_id: userId.nullable(),
    released_at: isoDateTime.nullable(),
    release_approval_request_id: uuid.nullable(),
  })
  .strict()
  .superRefine((ks, ctx) => {
    const issue = killSwitchTargetIssue(ks.scope, ks.target_id);
    if (issue) ctx.addIssue({ code: "custom", message: issue, path: ["target_id"] });
    const released = ks.state === "released";
    const releaseFields = [ks.released_by_user_id, ks.released_at, ks.release_approval_request_id];
    if (released !== releaseFields.every((f) => f !== null) || (!released && releaseFields.some((f) => f !== null))) {
      ctx.addIssue({
        code: "custom",
        message: "released_by_user_id, released_at and release_approval_request_id are set if and only if state is released",
        path: ["state"],
      });
    }
  });
export type KillSwitch = z.infer<typeof killSwitchSchema>;

// ---------- Route inputs (/v1/ai) ----------
// Every body is .strict(): a free-text field (prompt, note, text) is rejected with 400. agent_id and coproperty_id are
// never in a body: they come from AgentPrincipal.

// mandate_id must equal AgentPrincipal.mandate_id; the route checks it with runBodyMatchesPrincipal.
export const createAiRunBodySchema = z
  .object({
    mandate_id: uuid,
    purpose_code: purposeCode,
    module_code: moduleCode,
    idempotency_key: idempotencyKey,
  })
  .strict();
export type CreateAiRunBody = z.infer<typeof createAiRunBodySchema>;

export function runBodyMatchesPrincipal(principal: AgentPrincipal, body: CreateAiRunBody): boolean {
  return principal.mandate_id === body.mandate_id;
}

export const recordToolCallBodySchema = z
  .object({
    tool_id: toolCode,
    risk_class: aiRiskClassSchema,
    input_hash: sha256Hex,
    output_hash: sha256Hex,
    idempotency_key: idempotencyKey,
  })
  .strict();
export type RecordToolCallBody = z.infer<typeof recordToolCallBodySchema>;

export const requestApprovalBodySchema = z
  .object({
    tool_call_id: uuid,
    reason_code: reasonCode,
    owner_user_id: userId,
    due_at: isoDateTime,
  })
  .strict();
export type RequestApprovalBody = z.infer<typeof requestApprovalBodySchema>;

export const approvalDecisionBodySchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
  })
  .strict();
export type ApprovalDecisionBody = z.infer<typeof approvalDecisionBodySchema>;

export const completeRunBodySchema = z
  .object({
    status: z.enum(["completed", "failed"]),
    cost_micro_usd: costMicroUsd,
    output_hash: sha256Hex.nullable(),
  })
  .strict();
export type CompleteRunBody = z.infer<typeof completeRunBodySchema>;

export const engageKillSwitchBodySchema = z
  .object({
    scope: aiKillSwitchScopeSchema,
    target_id: z.string().min(1).max(64).nullable(),
    reason_code: reasonCode,
  })
  .strict()
  .superRefine((b, ctx) => {
    const issue = killSwitchTargetIssue(b.scope, b.target_id);
    if (issue) ctx.addIssue({ code: "custom", message: issue, path: ["target_id"] });
  });
export type EngageKillSwitchBody = z.infer<typeof engageKillSwitchBodySchema>;

// Releasing a kill switch requires an ApprovalRequest decided as approved (same id as killSwitch.release_approval_request_id).
export const releaseKillSwitchBodySchema = z
  .object({
    approval_request_id: uuid,
  })
  .strict();
export type ReleaseKillSwitchBody = z.infer<typeof releaseKillSwitchBodySchema>;

// A human asks to release a switch: the request is an ApprovalRequest of purpose kill_switch_release, owned by the asker.
// Another human decides it (segregation). Only an approved request releases the switch, once.
export const killSwitchReleaseRequestBodySchema = z
  .object({
    reason_code: reasonCode,
    due_at: isoDateTime,
  })
  .strict();
export type KillSwitchReleaseRequestBody = z.infer<typeof killSwitchReleaseRequestBodySchema>;

export const createMandateBodySchema = z
  .object({
    agent_id: uuid,
    modules: z.array(moduleCode).min(1).max(20),
    tools: z.array(toolCode).min(1).max(100),
    value_limit_minor: valueLimitMinor,
    approved_text_ref: z.string().trim().min(1).max(128),
  })
  .strict();
export type CreateMandateBody = z.infer<typeof createMandateBodySchema>;

// Query of GET /v1/ai/approvals. Default: pending requests of the coproperty.
export const listApprovalsQuerySchema = z
  .object({
    status: approvalStatusSchema.default("pending"),
  })
  .strict();

// Query of GET /v1/gaos/tasks: the runs of the coproperty, newest first. Status is optional.
export const listTasksQuerySchema = z
  .object({
    status: aiRunStatusSchema.optional(),
  })
  .strict();
export type ListTasksQuery = { status?: AiRunStatus };

// Query of GET /v1/gaos/admin/usage: platform metrics for one month (YYYY-MM).
export const gaosUsageQuerySchema = z
  .object({
    period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "period must be YYYY-MM"),
  })
  .strict();
export type GaosUsageQuery = { period: string };
export type ListApprovalsQuery = z.infer<typeof listApprovalsQuerySchema>;

// ---------- Events (ADR-020: <context>.<aggregate>.<fact>.v<n>) ----------

export const AI_EVENT_TYPES = {
  runCreated: "ai.run.created.v1",
  runStateChanged: "ai.run.state_changed.v1",
  toolCallRecorded: "ai.tool_call.recorded.v1",
  approvalRequested: "ai.approval.requested.v1",
  approvalDecided: "ai.approval.decided.v1",
  killSwitchChanged: "ai.kill_switch.changed.v1",
  mandateChanged: "ai.mandate.changed.v1",
} as const;

export const aiRunCreatedPayloadSchema = z
  .object({
    run_id: uuid,
    agent_id: uuid,
    module_code: moduleCode,
    status: z.literal("queued"),
  })
  .strict();

export const aiRunStateChangedPayloadSchema = z
  .object({
    run_id: uuid,
    from: aiRunStatusSchema,
    to: aiRunStatusSchema,
    reason_code: reasonCode.nullable(),
  })
  .strict();

export const aiToolCallRecordedPayloadSchema = z
  .object({
    run_id: uuid,
    tool_call_id: uuid,
    seq: z.number().int().positive(),
    tool_id: toolCode,
    risk_class: aiRiskClassSchema,
    hash: sha256Hex,
    prev_hash: sha256Hex.nullable(),
  })
  .strict()
  .superRefine((p, ctx) => {
    if ((p.seq === 1) !== (p.prev_hash === null)) {
      ctx.addIssue({ code: "custom", message: "prev_hash is null only on the first link (seq 1)", path: ["prev_hash"] });
    }
  });

// run_id is set for tool_call purpose, kill_switch_id for kill_switch_release (the other is null).
export const aiApprovalRequestedPayloadSchema = z
  .object({
    approval_request_id: uuid,
    purpose: approvalPurposeSchema,
    run_id: uuid.nullable(),
    kill_switch_id: uuid.nullable(),
    owner_user_id: userId,
    requested_by_agent_id: uuid.nullable(),
    reason_code: reasonCode,
    due_at: isoDateTime,
  })
  .strict();

export const aiApprovalDecidedPayloadSchema = z
  .object({
    approval_request_id: uuid,
    purpose: approvalPurposeSchema,
    run_id: uuid.nullable(),
    kill_switch_id: uuid.nullable(),
    decision: approvalDecisionSchema,
    decided_by_user_id: userId,
  })
  .strict();

// Mandate lifecycle and agent tokens. No token value is ever in an event: only the fact that one was issued.
export const AI_MANDATE_ACTIONS = ["created", "suspended", "revoked", "reinstated", "token_issued"] as const;
export const aiMandateChangedPayloadSchema = z
  .object({
    mandate_id: uuid,
    agent_id: uuid,
    action: z.enum(AI_MANDATE_ACTIONS),
    from_status: aiMandateStatusSchema.nullable(),
    to_status: aiMandateStatusSchema.nullable(),
    actor_user_id: userId,
  })
  .strict();

// target_id: a uuid for tenant and agent, a lowercase module code for module, null for global. Same rule as the entity.
export const aiKillSwitchChangedPayloadSchema = z
  .object({
    kill_switch_id: uuid,
    scope: aiKillSwitchScopeSchema,
    target_id: z.string().min(1).max(64).nullable(),
    state: aiKillSwitchStateSchema,
    actor_user_id: userId.nullable(),
  })
  .strict()
  .superRefine((p, ctx) => {
    const issue = killSwitchTargetIssue(p.scope, p.target_id);
    if (issue) ctx.addIssue({ code: "custom", message: issue, path: ["target_id"] });
  });

// ---------- Route responses (/v1/ai) ----------
// Every response is strict and carries entities only (no free text). Dates are ISO 8601 with offset.

export const aiChainVerificationSchema = z
  .object({
    ok: z.boolean(),
    index: z.number().int().nonnegative().optional(),
    reason: z.enum(["genesis_mismatch", "run_mismatch", "seq_gap", "prev_hash_mismatch", "hash_mismatch"]).optional(),
  })
  .strict();
export type AiChainVerification = z.infer<typeof aiChainVerificationSchema>;

export const aiRunResponseSchema = z.object({ run: aiRunSchema }).strict();
export const aiRunDetailResponseSchema = z
  .object({
    run: aiRunSchema,
    tool_calls: z.array(toolCallSchema),
    chain: aiChainVerificationSchema,
  })
  .strict();
export const toolCallResponseSchema = z.object({ tool_call: toolCallSchema }).strict();
// run is null for a kill_switch_release decision (no run involved).
export const approvalRequestResponseSchema = z
  .object({ approval_request: approvalRequestSchema, run: aiRunSchema.nullable() })
  .strict();
export const approvalRequestListResponseSchema = z
  .object({ approval_requests: z.array(approvalRequestSchema) })
  .strict();
export const aiMandateResponseSchema = z.object({ mandate: aiMandateSchema }).strict();
export const agentTokenResponseSchema = z
  .object({ token: z.string().min(1), expires_at: isoDateTime })
  .strict();
export const killSwitchResponseSchema = z.object({ kill_switch: killSwitchSchema }).strict();
export const killSwitchListResponseSchema = z.object({ kill_switches: z.array(killSwitchSchema) }).strict();
export const aiRunListResponseSchema = z.object({ runs: z.array(aiRunSchema) }).strict();
// Confirming a draft (POST /v1/gaos/drafts/:tool_call_id/confirm) approves its pending request: the agent may then
// apply the draft by recording the write call with the same tool_id and input_hash (service.ts content-bound gate).
export const draftConfirmResponseSchema = z
  .object({
    tool_call: toolCallSchema,
    approval_request: approvalRequestSchema,
    run: aiRunSchema,
  })
  .strict();
export type DraftConfirmResponse = { tool_call: ToolCall; approval_request: ApprovalRequest; run: AiRun };
// Platform usage (GET /v1/gaos/admin/usage): aggregates only. No coproperty, agent or run ids.
export const gaosUsageResponseSchema = z
  .object({
    period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    total_runs: z.number().int().nonnegative().safe(),
    total_cost_micro_usd: z.number().int().nonnegative().safe(),
    runs_by_status: z.array(
      z
        .object({
          status: aiRunStatusSchema,
          runs: z.number().int().nonnegative().safe(),
          cost_micro_usd: z.number().int().nonnegative().safe(),
        })
        .strict(),
    ),
    runs_by_module: z.array(
      z
        .object({
          module_code: moduleCode,
          runs: z.number().int().nonnegative().safe(),
          cost_micro_usd: z.number().int().nonnegative().safe(),
        })
        .strict(),
    ),
  })
  .strict();
export type GaosUsageResponse = {
  period: string;
  total_runs: number;
  total_cost_micro_usd: number;
  runs_by_status: { status: AiRunStatus; runs: number; cost_micro_usd: number }[];
  runs_by_module: { module_code: string; runs: number; cost_micro_usd: number }[];
};
