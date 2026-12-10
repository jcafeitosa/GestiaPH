// M42 Agent OS core: runs, tool calls, approvals, kill switch. Every function runs in withTenantContext (RLS by
// coproperty_id), so a run of tenant A is invisible to tenant B (T-11). A change to a run and its events commit in one
// transaction; a refused call throws before any write, so nothing is left behind.
//
// Concurrency: a run row is locked FOR UPDATE before its guards and its hash chain are read, so two tool calls of one
// run serialize (seq and prev_hash stay correct). The event stream is retried on StreamVersionConflictError.
import { randomUUID } from "node:crypto";
import { and, count, desc, eq, gt, inArray, sql, asc } from "drizzle-orm";
import {
  AI_EVENT_TYPES,
  type AgentEmploymentStatus,
  type AiChainVerification,
  type AiKillSwitchScope,
  type AiMandateStatus,
  type AiRunStatus,
  type AgentPrincipal,
  type ApprovalStatus,
  type ApprovalDecisionBody,
  type CompleteRunBody,
  type CreateAiRunBody,
  type EngageKillSwitchBody,
  type RecordToolCallBody,
  type RequestApprovalBody,
} from "@gestiaph/contracts/ai";
import { agentMandates, aiRuns, approvalRequests, killSwitch, toolCalls } from "../../db/schema.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { appendEvents, currentStreamVersion, StreamVersionConflictError, type NewEvent } from "../../events/event-store.ts";
import { tenantErrors } from "../../tenant/errors.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  assertCanExecuteToolCall,
  assertCanStartRun,
  assertKillSwitchRelease,
  assertRunTransition,
  AiDomainError,
  isCoveredByActiveKillSwitch,
  nextToolCallHash,
  verifyToolCallChain,
  type KillSwitchRef,
} from "./state-machine.ts";
import { aiErrors, AiHttpError } from "./errors.ts";

/** Plan limit of parallel runs per coproperty (RN-15, ADR-013 max_parallel_runs). The plan table is not in the repo yet. */
export const AI_MAX_PARALLEL_RUNS = 3;
/** Human-only tool ids (RN-7: legal signature, legal opinion, transfer, DIAN certification, price decision). Placeholder
 * ids until the tool catalog exists; a tool listed here is refused to agents with 403 human_only_action. */
export const HUMAN_ONLY_TOOL_IDS: ReadonlySet<string> = new Set([
  "legal.sign",
  "legal.opinion",
  "property.transfer",
  "dian.certify",
  "pricing.decide",
]);

/** Country of every M42 event: the mandate contract is CO only (agent_mandates.country_code). */
const EVENT_COUNTRY = "CO";
const ACTIVE_RUN_STATUSES = ["queued", "running", "awaiting_approval", "paused"] as const;
const RISKY_CLASSES = ["write", "escalate"] as const;

/** The agent as resolved from its token (never from a body). managementCompanyId only feeds the RLS context. */
export type AgentActor = AgentPrincipal & { managementCompanyId: string };

function agentTenant(agent: AgentActor): TenantContext {
  return {
    userId: agent.agent_id,
    managementCompanyId: agent.managementCompanyId,
    copropertyId: agent.coproperty_id,
    roles: [],
  };
}

const runStream = (runId: string) => `ai_run:${runId}`;
const killSwitchStream = (copropertyId: string) => `ai_kill_switch:${copropertyId}`;

type RunRow = typeof aiRuns.$inferSelect;
type CallRow = typeof toolCalls.$inferSelect;
type ApprovalRow = typeof approvalRequests.$inferSelect;
type KillRow = typeof killSwitch.$inferSelect;
type MandateRow = typeof agentMandates.$inferSelect;

export type AiRunDto = ReturnType<typeof runDto>;
export type ToolCallDto = ReturnType<typeof toolCallDto>;
export type ApprovalDto = ReturnType<typeof approvalDto>;
export type KillSwitchDto = ReturnType<typeof killSwitchDto>;

function runDto(r: RunRow) {
  return {
    id: r.id,
    coproperty_id: r.copropertyId,
    mandate_id: r.mandateId,
    agent_id: r.agentId,
    module_code: r.moduleCode,
    purpose_code: r.purposeCode,
    status: r.status as AiRunStatus,
    cost_micro_usd: r.costMicroUsd,
    idempotency_key: r.idempotencyKey,
    started_at: r.startedAt?.toISOString() ?? null,
    ended_at: r.endedAt?.toISOString() ?? null,
    created_at: r.createdAt.toISOString(),
  };
}

function toolCallDto(c: CallRow) {
  return {
    id: c.id,
    ai_run_id: c.aiRunId,
    seq: c.seq,
    tool_id: c.toolId,
    risk_class: c.riskClass as "read" | "draft" | "write" | "escalate",
    input_hash: c.inputHash,
    output_hash: c.outputHash,
    prev_hash: c.prevHash,
    hash: c.hash,
    idempotency_key: c.idempotencyKey,
    created_at: c.createdAt.toISOString(),
  };
}

function approvalDto(a: ApprovalRow) {
  return {
    id: a.id,
    coproperty_id: a.copropertyId,
    ai_run_id: a.aiRunId,
    tool_call_id: a.toolCallId,
    requested_by_agent_id: a.requestedByAgentId,
    owner_user_id: a.ownerUserId,
    reason_code: a.reasonCode,
    status: a.status as "pending" | "approved" | "rejected" | "expired",
    due_at: a.dueAt.toISOString(),
    decided_by_user_id: a.decidedByUserId,
    decided_at: a.decidedAt?.toISOString() ?? null,
    created_at: a.createdAt.toISOString(),
  };
}

/** target_id: the coproperty for tenant, the module code, the agent id, null for global (same rule as the contract). */
function targetOf(k: KillRow): string | null {
  if (k.scope === "tenant") return k.copropertyId;
  if (k.scope === "module") return k.moduleCode;
  if (k.scope === "agent") return k.agentId;
  return null;
}

function killSwitchDto(k: KillRow) {
  return {
    id: k.id,
    scope: k.scope as AiKillSwitchScope,
    target_id: targetOf(k),
    reason_code: k.reasonCode,
    state: k.state as "active" | "released",
    activated_by_user_id: k.activatedBy,
    activated_at: k.activatedAt.toISOString(),
    released_by_user_id: k.releasedBy,
    released_at: k.releasedAt?.toISOString() ?? null,
    release_approval_request_id: k.releaseApprovalRequestId,
  };
}

function toKillRef(k: KillRow): KillSwitchRef {
  return { state: k.state as "active" | "released", scope: k.scope as AiKillSwitchScope, target_id: targetOf(k) };
}

/**
 * Mandate as the guard reads it. agent_employment_status is 'active': the M52 agent registry is not in the repo yet,
 * so a suspended or revoked agent is refused through the mandate status (RN-11) only.
 */
function mandateRef(m: MandateRow) {
  return {
    coproperty_id: m.copropertyId,
    agent_id: m.agentId,
    modules: m.modules,
    tools: m.tools,
    status: m.status as AiMandateStatus,
    agent_employment_status: "active" as AgentEmploymentStatus,
  };
}

/**
 * Runs `attempt` in a fresh tenant transaction, appends its events to `streamId` and retries on a stream conflict.
 * Unlike appendEventsWithRetry, an attempt may return no events (an idempotent replay writes nothing).
 * A thrown error rolls the whole attempt back and propagates.
 */
async function transactStream<T>(
  ctx: TenantContext,
  streamId: string,
  attempt: (tx: DbTx) => Promise<{ events: NewEvent[]; result: T }>,
  retries = 3,
): Promise<T> {
  let lastConflict: StreamVersionConflictError | null = null;
  for (let i = 0; i <= retries; i += 1) {
    try {
      return await withTenantContext(ctx, async (tx) => {
        const version = await currentStreamVersion(tx, ctx.copropertyId, streamId);
        const { events, result } = await attempt(tx);
        if (events.length > 0) {
          await appendEvents(tx, {
            copropertyId: ctx.copropertyId,
            countryCode: EVENT_COUNTRY,
            streamId,
            expectedVersion: version,
            events,
          });
        }
        return result;
      });
    } catch (err) {
      if (!(err instanceof StreamVersionConflictError)) throw err;
      lastConflict = err;
    }
  }
  throw lastConflict ?? new Error("transactStream: unreachable");
}

async function lockRun(tx: DbTx, runId: string): Promise<RunRow | null> {
  const [row] = await tx.select().from(aiRuns).where(eq(aiRuns.id, runId)).for("update").limit(1);
  return row ?? null;
}

/** The run must belong to the agent (same agent_id, same mandate). Anything else reads as not found (no oracle). */
function assertRunOwnedBy(run: RunRow | null, agent: AgentActor): RunRow {
  if (!run || run.agentId !== agent.agent_id) throw aiErrors.runNotFound();
  if (run.mandateId !== agent.mandate_id) throw new AiDomainError("mandateOutOfScope");
  return run;
}

async function activeKillSwitchRefs(tx: DbTx): Promise<KillSwitchRef[]> {
  // RLS shows this tenant's rows and the global ones (kill_switch_global_read). Only active rows matter.
  const rows = await tx.select().from(killSwitch).where(eq(killSwitch.state, "active"));
  return rows.map(toKillRef);
}

// ---------- Agent: runs ----------

/**
 * Opens a run (POST /v1/ai/runs). A repeated idempotency_key returns the same run (replayed = true). Refused with 403
 * when the mandate is not active or does not cover the module, 409 kill_switch_active when a switch covers the run,
 * and 429 ai_quota_exceeded at the plan limit.
 */
export function openAiRun(
  agent: AgentActor,
  body: CreateAiRunBody,
): Promise<{ run: AiRunDto; replayed: boolean }> {
  const ctx = agentTenant(agent);
  const newId = randomUUID();
  return transactStream<{ run: AiRunDto; replayed: boolean }>(ctx, runStream(newId), async (tx) => {
    const [existing] = await tx
      .select()
      .from(aiRuns)
      .where(eq(aiRuns.idempotencyKey, body.idempotency_key))
      .limit(1);
    if (existing) {
      if (existing.agentId !== agent.agent_id || existing.mandateId !== agent.mandate_id) {
        throw aiErrors.idempotencyConflict();
      }
      return { events: [], result: { run: runDto(existing), replayed: true } };
    }

    const [mandate] = await tx.select().from(agentMandates).where(eq(agentMandates.id, agent.mandate_id)).limit(1);
    if (!mandate || mandate.agentId !== agent.agent_id) throw new AiDomainError("mandateOutOfScope");
    const ref = mandateRef(mandate);
    if (ref.status !== "active" || !ref.modules.includes(body.module_code)) {
      throw new AiDomainError("mandateOutOfScope");
    }

    const refs = await activeKillSwitchRefs(tx);
    if (
      isCoveredByActiveKillSwitch(refs, {
        coproperty_id: agent.coproperty_id,
        module_code: body.module_code,
        agent_id: agent.agent_id,
      })
    ) {
      throw new AiDomainError("killSwitchActive");
    }

    const [active] = await tx
      .select({ n: count() })
      .from(aiRuns)
      .where(inArray(aiRuns.status, [...ACTIVE_RUN_STATUSES]));
    assertCanStartRun({ activeRuns: Number(active?.n ?? 0), maxParallelRuns: AI_MAX_PARALLEL_RUNS });

    // The row is opened as queued and moved to running in the same transaction. started_at is set on insert
    // (the grant on ai_runs does not allow updating it).
    await tx.insert(aiRuns).values({
      id: newId,
      copropertyId: agent.coproperty_id,
      mandateId: agent.mandate_id,
      agentId: agent.agent_id,
      moduleCode: body.module_code,
      purposeCode: body.purpose_code,
      status: "queued",
      idempotencyKey: body.idempotency_key,
      startedAt: new Date(),
    });
    const [run] = await tx.update(aiRuns).set({ status: "running" }).where(eq(aiRuns.id, newId)).returning();
    return {
      events: [
        {
          type: AI_EVENT_TYPES.runCreated,
          payload: { run_id: newId, agent_id: agent.agent_id, module_code: body.module_code, status: "queued" },
        },
        {
          type: AI_EVENT_TYPES.runStateChanged,
          payload: { run_id: newId, from: "queued", to: "running", reason_code: null },
        },
      ],
      result: { run: runDto(run!), replayed: false },
    };
  });
}

/** Guards of one tool call, in the order of state-machine.ts (kill switch first), then the approval gate (RN-8). */
async function assertToolCallAllowed(tx: DbTx, run: RunRow, body: RecordToolCallBody): Promise<void> {
  const [mandate] = await tx.select().from(agentMandates).where(eq(agentMandates.id, run.mandateId)).limit(1);
  if (!mandate) throw new AiDomainError("mandateOutOfScope");
  const refs = await activeKillSwitchRefs(tx);
  assertCanExecuteToolCall({
    run: {
      status: run.status as AiRunStatus,
      coproperty_id: run.copropertyId,
      agent_id: run.agentId,
      module_code: run.moduleCode,
    },
    mandate: mandateRef(mandate),
    tool: { tool_id: body.tool_id, human_only: HUMAN_ONLY_TOOL_IDS.has(body.tool_id) },
    killSwitches: refs,
  });

  if (!(RISKY_CLASSES as readonly string[]).includes(body.risk_class)) return;
  // The approval must be approved, for this run and this tool. The latest one is consumed by the first write or
  // escalate call of that tool recorded after its request: a second write needs a new approval.
  const [approved] = await tx
    .select({ seq: toolCalls.seq })
    .from(approvalRequests)
    .innerJoin(toolCalls, eq(toolCalls.id, approvalRequests.toolCallId))
    .where(
      and(
        eq(approvalRequests.aiRunId, run.id),
        eq(approvalRequests.status, "approved"),
        eq(toolCalls.toolId, body.tool_id),
      ),
    )
    .orderBy(desc(toolCalls.seq))
    .limit(1);
  if (!approved) throw aiErrors.approvalRequiredForWrite();
  const [consumed] = await tx
    .select({ id: toolCalls.id })
    .from(toolCalls)
    .where(
      and(
        eq(toolCalls.aiRunId, run.id),
        eq(toolCalls.toolId, body.tool_id),
        inArray(toolCalls.riskClass, [...RISKY_CLASSES]),
        gt(toolCalls.seq, approved.seq),
      ),
    )
    .limit(1);
  if (consumed) throw aiErrors.approvalRequiredForWrite();
}

/**
 * Records one ToolCall (POST /v1/ai/runs/:id/tool-calls), in the same transaction as the guards that allow it: the run
 * row is locked, the mandate and the kill switches (4 scopes) are checked, and the hash chain grows by one link.
 * A repeated idempotency_key returns the stored call (replayed = true) and writes nothing.
 */
export function recordToolCall(
  agent: AgentActor,
  runId: string,
  body: RecordToolCallBody,
): Promise<{ toolCall: ToolCallDto; replayed: boolean }> {
  return transactStream<{ toolCall: ToolCallDto; replayed: boolean }>(agentTenant(agent), runStream(runId), async (tx) => {
    const run = assertRunOwnedBy(await lockRun(tx, runId), agent);

    const [replay] = await tx
      .select()
      .from(toolCalls)
      .where(and(eq(toolCalls.aiRunId, runId), eq(toolCalls.idempotencyKey, body.idempotency_key)))
      .limit(1);
    if (replay) {
      const same =
        replay.toolId === body.tool_id &&
        replay.riskClass === body.risk_class &&
        replay.inputHash === body.input_hash &&
        replay.outputHash === body.output_hash;
      if (!same) throw aiErrors.idempotencyConflict();
      return { events: [], result: { toolCall: toolCallDto(replay), replayed: true } };
    }

    await assertToolCallAllowed(tx, run, body);

    const [last] = await tx
      .select()
      .from(toolCalls)
      .where(eq(toolCalls.aiRunId, runId))
      .orderBy(desc(toolCalls.seq))
      .limit(1);
    const seq = (last?.seq ?? 0) + 1;
    const prevHash = last?.hash ?? null;
    const hash = nextToolCallHash({
      ai_run_id: runId,
      seq,
      tool_id: body.tool_id,
      risk_class: body.risk_class,
      input_hash: body.input_hash,
      output_hash: body.output_hash,
      prev_hash: prevHash,
    });
    const [row] = await tx
      .insert(toolCalls)
      .values({
        id: randomUUID(),
        copropertyId: agent.coproperty_id,
        aiRunId: runId,
        seq,
        toolId: body.tool_id,
        riskClass: body.risk_class,
        inputHash: body.input_hash,
        outputHash: body.output_hash,
        prevHash,
        hash,
        idempotencyKey: body.idempotency_key,
      })
      .returning();

    return {
      events: [
        {
          type: AI_EVENT_TYPES.toolCallRecorded,
          payload: {
            run_id: runId,
            tool_call_id: row!.id,
            seq,
            tool_id: body.tool_id,
            risk_class: body.risk_class,
            hash,
            prev_hash: prevHash,
          },
        },
      ],
      result: { toolCall: toolCallDto(row!), replayed: false },
    };
  });
}

/**
 * Opens an ApprovalRequest for a recorded ToolCall of the run and moves the run to awaiting_approval. Owner and due
 * date are required (RN-8). The agent that asks is recorded as requested_by_agent_id (RN-9).
 */
export function requestApproval(
  agent: AgentActor,
  runId: string,
  body: RequestApprovalBody,
): Promise<{ approval: ApprovalDto; run: AiRunDto }> {
  return transactStream<{ approval: ApprovalDto; run: AiRunDto }>(agentTenant(agent), runStream(runId), async (tx) => {
    const run = assertRunOwnedBy(await lockRun(tx, runId), agent);
    if (run.status !== "running") throw new AiDomainError("runNotRunning");
    assertRunTransition(run.status as AiRunStatus, "awaiting_approval");

    const [call] = await tx
      .select({ id: toolCalls.id })
      .from(toolCalls)
      .where(and(eq(toolCalls.id, body.tool_call_id), eq(toolCalls.aiRunId, runId)))
      .limit(1);
    if (!call) throw aiErrors.toolCallNotFound();
    const [dup] = await tx
      .select({ id: approvalRequests.id })
      .from(approvalRequests)
      .where(eq(approvalRequests.toolCallId, body.tool_call_id))
      .limit(1);
    if (dup) throw aiErrors.approvalAlreadyRequested();

    const [approval] = await tx
      .insert(approvalRequests)
      .values({
        id: randomUUID(),
        copropertyId: agent.coproperty_id,
        aiRunId: runId,
        toolCallId: body.tool_call_id,
        requestedByAgentId: agent.agent_id,
        ownerUserId: body.owner_user_id,
        reasonCode: body.reason_code,
        status: "pending",
        dueAt: new Date(body.due_at),
      })
      .returning();
    const [updated] = await tx
      .update(aiRuns)
      .set({ status: "awaiting_approval" })
      .where(eq(aiRuns.id, runId))
      .returning();

    return {
      events: [
        {
          type: AI_EVENT_TYPES.approvalRequested,
          payload: {
            approval_request_id: approval!.id,
            run_id: runId,
            owner_user_id: body.owner_user_id,
            requested_by_agent_id: agent.agent_id,
            reason_code: body.reason_code,
            due_at: approval!.dueAt.toISOString(),
          },
        },
        {
          type: AI_EVENT_TYPES.runStateChanged,
          payload: { run_id: runId, from: "running", to: "awaiting_approval", reason_code: body.reason_code },
        },
      ],
      result: { approval: approvalDto(approval!), run: runDto(updated!) },
    };
  });
}

/** Ends a running run as completed or failed (POST /v1/ai/runs/:id/complete). Cost is set here, once: it is final. */
export function completeRun(agent: AgentActor, runId: string, body: CompleteRunBody): Promise<AiRunDto> {
  return transactStream<AiRunDto>(agentTenant(agent), runStream(runId), async (tx) => {
    const run = assertRunOwnedBy(await lockRun(tx, runId), agent);
    if (run.status !== "running") throw new AiDomainError("runNotRunning");
    assertRunTransition(run.status as AiRunStatus, body.status);

    const [updated] = await tx
      .update(aiRuns)
      .set({ status: body.status, costMicroUsd: body.cost_micro_usd, endedAt: new Date() })
      .where(eq(aiRuns.id, runId))
      .returning();
    return {
      events: [
        {
          type: AI_EVENT_TYPES.runStateChanged,
          payload: {
            run_id: runId,
            from: "running",
            to: body.status,
            reason_code: body.status === "completed" ? "run_completed" : "run_failed",
          },
        },
      ],
      result: runDto(updated!),
    };
  });
}

/**
 * Cancels a run (POST /v1/ai/runs/:id/cancel, by an administrator). Pending approvals of the run expire. After this,
 * no new ToolCall runs (AOS-02, T-2).
 */
export function cancelRun(ctx: TenantContext, runId: string): Promise<AiRunDto> {
  return transactStream<AiRunDto>(ctx, runStream(runId), async (tx) => {
    const run = await lockRun(tx, runId);
    if (!run) throw aiErrors.runNotFound();
    assertRunTransition(run.status as AiRunStatus, "cancelled");

    const pending = await tx
      .select({ id: approvalRequests.id })
      .from(approvalRequests)
      .where(and(eq(approvalRequests.aiRunId, runId), eq(approvalRequests.status, "pending")));
    if (pending.length > 0) {
      await tx
        .update(approvalRequests)
        .set({ status: "expired" })
        .where(and(eq(approvalRequests.aiRunId, runId), eq(approvalRequests.status, "pending")));
    }
    const [updated] = await tx
      .update(aiRuns)
      .set({ status: "cancelled", endedAt: new Date() })
      .where(eq(aiRuns.id, runId))
      .returning();

    const events: NewEvent[] = pending.map((p) => ({
      type: AI_EVENT_TYPES.approvalDecided,
      payload: { approval_request_id: p.id, run_id: runId, decision: "expired", decided_by_user_id: ctx.userId },
      actorUserId: ctx.userId,
    }));
    events.push({
      type: AI_EVENT_TYPES.runStateChanged,
      payload: { run_id: runId, from: run.status, to: "cancelled", reason_code: "run_cancelled_by_admin" },
      actorUserId: ctx.userId,
    });
    return { events, result: runDto(updated!) };
  });
}

/** Run with its tool calls in seq order and the result of the hash-chain check (verifyToolCallChain). */
export async function getAiRunDetail(
  ctx: TenantContext,
  runId: string,
): Promise<{ run: AiRunDto; tool_calls: ToolCallDto[]; chain: AiChainVerification }> {
  return withTenantContext(ctx, async (tx) => {
    const [run] = await tx.select().from(aiRuns).where(eq(aiRuns.id, runId)).limit(1);
    if (!run) throw aiErrors.runNotFound();
    const calls = await tx
      .select()
      .from(toolCalls)
      .where(eq(toolCalls.aiRunId, runId))
      .orderBy(asc(toolCalls.seq));
    const verdict = verifyToolCallChain(
      calls.map((c) => ({
        ai_run_id: c.aiRunId,
        seq: c.seq,
        tool_id: c.toolId,
        risk_class: c.riskClass,
        input_hash: c.inputHash,
        output_hash: c.outputHash,
        prev_hash: c.prevHash,
        hash: c.hash,
      })),
    );
    const chain: AiChainVerification = verdict.ok
      ? { ok: true }
      : { ok: false, index: verdict.index, reason: verdict.reason };
    return { run: runDto(run), tool_calls: calls.map(toolCallDto), chain };
  });
}

// ---------- Human: approvals ----------

/**
 * Decides an ApprovalRequest (POST /v1/ai/approval-requests/:id/decision). Approved: the run returns to running.
 * Rejected: the run is cancelled. After its due date the request expires and the run is cancelled; the result then has
 * expired = true, and the route answers 409 approval_expired.
 */
export async function decideApproval(
  ctx: TenantContext,
  approvalId: string,
  decision: ApprovalDecisionBody["decision"],
): Promise<{ approval: ApprovalDto; run: AiRunDto; expired: boolean }> {
  const [found] = await withTenantContext(ctx, (tx) =>
    tx
      .select({ runId: approvalRequests.aiRunId })
      .from(approvalRequests)
      .where(eq(approvalRequests.id, approvalId))
      .limit(1),
  );
  if (!found) throw aiErrors.approvalNotFound();

  return transactStream<{ approval: ApprovalDto; run: AiRunDto; expired: boolean }>(ctx, runStream(found.runId), async (tx) => {
    const [appr] = await tx
      .select()
      .from(approvalRequests)
      .where(eq(approvalRequests.id, approvalId))
      .for("update")
      .limit(1);
    if (!appr) throw aiErrors.approvalNotFound();
    if (appr.status !== "pending") throw aiErrors.approvalAlreadyDecided();
    const run = await lockRun(tx, appr.aiRunId);
    if (!run) throw aiErrors.runNotFound();
    if (run.status !== "awaiting_approval") throw new AiDomainError("runInvalidTransition");

    const now = new Date();
    if (appr.dueAt.getTime() <= now.getTime()) {
      const [expiredRow] = await tx
        .update(approvalRequests)
        .set({ status: "expired" })
        .where(eq(approvalRequests.id, approvalId))
        .returning();
      const [cancelled] = await tx
        .update(aiRuns)
        .set({ status: "cancelled", endedAt: now })
        .where(eq(aiRuns.id, run.id))
        .returning();
      return {
        events: [
          {
            type: AI_EVENT_TYPES.approvalDecided,
            payload: { approval_request_id: approvalId, run_id: run.id, decision: "expired", decided_by_user_id: ctx.userId },
            actorUserId: ctx.userId,
          },
          {
            type: AI_EVENT_TYPES.runStateChanged,
            payload: { run_id: run.id, from: "awaiting_approval", to: "cancelled", reason_code: "approval_expired" },
            actorUserId: ctx.userId,
          },
        ],
        result: { approval: approvalDto(expiredRow!), run: runDto(cancelled!), expired: true },
      };
    }

    const target: AiRunStatus = decision === "approved" ? "running" : "cancelled";
    assertRunTransition(run.status as AiRunStatus, target);
    const [decided] = await tx
      .update(approvalRequests)
      .set({ status: decision, decidedByUserId: ctx.userId, decidedAt: now })
      .where(eq(approvalRequests.id, approvalId))
      .returning();
    const [moved] = await tx
      .update(aiRuns)
      .set(target === "cancelled" ? { status: target, endedAt: now } : { status: target })
      .where(eq(aiRuns.id, run.id))
      .returning();
    return {
      events: [
        {
          type: AI_EVENT_TYPES.approvalDecided,
          payload: { approval_request_id: approvalId, run_id: run.id, decision, decided_by_user_id: ctx.userId },
          actorUserId: ctx.userId,
        },
        {
          type: AI_EVENT_TYPES.runStateChanged,
          payload: {
            run_id: run.id,
            from: "awaiting_approval",
            to: target,
            reason_code: decision === "approved" ? "approval_granted" : "approval_rejected",
          },
          actorUserId: ctx.userId,
        },
      ],
      result: { approval: approvalDto(decided!), run: runDto(moved!), expired: false },
    };
  });
}

// ---------- Kill switch ----------

/**
 * Engages a kill switch for this coproperty: scope tenant (target = this coproperty), module (target = module code) or
 * agent (target = an agent with a mandate here). Effective on the next ToolCall (RN-10, T-7). A second active switch on
 * the same target is refused with 409 kill_switch_active.
 */
export async function engageKillSwitch(ctx: TenantContext, body: EngageKillSwitchBody): Promise<KillSwitchDto> {
  if (body.scope === "global") throw new AiDomainError("humanOnlyAction");
  if (body.scope === "tenant" && body.target_id !== ctx.copropertyId) {
    throw new AiHttpError(403, "forbidden_coproperty", tenantErrors.forbiddenCoproperty.message);
  }
  if (body.scope === "agent") {
    const [mandate] = await withTenantContext(ctx, (tx) =>
      tx.select({ id: agentMandates.id }).from(agentMandates).where(eq(agentMandates.agentId, body.target_id!)).limit(1),
    );
    if (!mandate) throw aiErrors.agentNotFound();
  }
  const row = {
    scope: body.scope,
    copropertyId: ctx.copropertyId,
    moduleCode: body.scope === "module" ? body.target_id : null,
    agentId: body.scope === "agent" ? body.target_id : null,
    reasonCode: body.reason_code,
    activatedBy: ctx.userId,
  };
  try {
    return await transactStream<KillSwitchDto>(ctx, killSwitchStream(ctx.copropertyId), async (tx) => {
      const [inserted] = await tx.insert(killSwitch).values(row).returning();
      return {
        events: [
          {
            type: AI_EVENT_TYPES.killSwitchChanged,
            payload: {
              kill_switch_id: inserted!.id,
              scope: body.scope,
              target_id: targetOf(inserted!),
              state: "active",
              actor_user_id: ctx.userId,
            },
            actorUserId: ctx.userId,
          },
        ],
        result: killSwitchDto(inserted!),
      };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new AiDomainError("killSwitchActive");
    throw err;
  }
}

/**
 * Releases a tenant, module or agent switch (POST /v1/ai/kill-switch/:id/release). Needs an ApprovalRequest of this
 * coproperty with status approved (RN-10). A global switch is not released here (M42 D-3).
 */
export function releaseKillSwitch(
  ctx: TenantContext,
  killSwitchId: string,
  approvalRequestId: string,
): Promise<KillSwitchDto> {
  return transactStream<KillSwitchDto>(ctx, killSwitchStream(ctx.copropertyId), async (tx) => {
    const [row] = await tx.select().from(killSwitch).where(eq(killSwitch.id, killSwitchId)).for("update").limit(1);
    if (!row) throw aiErrors.killSwitchNotFound();
    if (row.scope === "global") throw aiErrors.globalKillSwitchNotReleasable();
    if (row.state !== "active") throw aiErrors.killSwitchNotActive();

    const [approval] = await tx
      .select({ status: approvalRequests.status })
      .from(approvalRequests)
      .where(eq(approvalRequests.id, approvalRequestId))
      .limit(1);
    assertKillSwitchRelease(
      { kind: "user", userId: ctx.userId },
      approval ? { status: approval.status as ApprovalStatus } : null,
    );

    const now = new Date();
    const [released] = await tx
      .update(killSwitch)
      .set({
        state: "released",
        releasedBy: ctx.userId,
        releasedAt: now,
        releaseApprovalRequestId: approvalRequestId,
      })
      .where(eq(killSwitch.id, killSwitchId))
      .returning();
    return {
      events: [
        {
          type: AI_EVENT_TYPES.killSwitchChanged,
          payload: {
            kill_switch_id: killSwitchId,
            scope: row.scope,
            target_id: targetOf(row),
            state: "released",
            actor_user_id: ctx.userId,
          },
          actorUserId: ctx.userId,
        },
      ],
      result: killSwitchDto(released!),
    };
  });
}

/** Switches visible to this tenant: its own rows and the global ones (RLS). */
export async function listKillSwitches(ctx: TenantContext): Promise<KillSwitchDto[]> {
  const rows = await withTenantContext(ctx, (tx) =>
    tx.select().from(killSwitch).orderBy(desc(killSwitch.activatedAt)).limit(200),
  );
  return rows.map(killSwitchDto);
}

/**
 * Engages the global kill switch. Runs on the platform transaction of runAsPlatformOperator (the caller has already
 * checked platform_operator and MFA). Writes as gestiaph_platform, the only role allowed to write global rows.
 * No event is appended: event_store needs a coproperty, and a global switch has none (see the report).
 */
export async function engageGlobalKillSwitch(
  tx: DbTx,
  operatorUserId: string,
  body: EngageKillSwitchBody,
): Promise<KillSwitchDto> {
  await tx.execute(sql`SET LOCAL ROLE gestiaph_platform`);
  try {
    const [inserted] = await tx
      .insert(killSwitch)
      .values({ scope: "global", reasonCode: body.reason_code, activatedBy: operatorUserId })
      .returning();
    return killSwitchDto(inserted!);
  } catch (err) {
    if (isUniqueViolation(err)) throw new AiDomainError("killSwitchActive");
    throw err;
  }
}
