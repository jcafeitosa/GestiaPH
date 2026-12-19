// M42 Agent OS core: runs, tool calls, approvals, mandates, kill switch. Every function runs in withTenantContext (RLS by
// coproperty_id). RLS alone is not the tenant boundary here: the platform policies of migration 0117 (kill switch, expiry)
// have no tenant predicate and combine by OR, so a platform operator with a membership in A also sees rows of B. Every
// tenant statement that looks a row up therefore filters by coproperty_id too (T-11, M42-01); only the global kill switch
// and the platform usage aggregate cross tenants. A change to a run and its events commit in one
// transaction; a refused call throws before any write, so nothing is left behind.
//
// Concurrency, in three layers:
// - Run row: locked FOR UPDATE before its guards and its hash chain are read, so two tool calls of one run serialize
//   (seq and prev_hash stay correct). The event stream is retried on StreamVersionConflictError.
// - Kill switch: the guards (openAiRun, recordToolCall) take pg_advisory_xact_lock_shared on the global key and on
//   their coproperty key before they read the switches. Engaging takes the exclusive lock of its scope, so the read
//   of the switches and the commit of an engagement agree (see the header of migration 0117).
// - Quota: openAiRun takes the mandate row FOR UPDATE and an exclusive advisory lock per coproperty for the RN-15 count.
import { randomUUID } from "node:crypto";
import { lockCoproperty } from "../../tenant/coproperty-lock.ts";
import { and, asc, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import {
  AI_EVENT_TYPES,
  type AgentEmploymentStatus,
  type AiChainVerification,
  type AiKillSwitchScope,
  type AiMandateStatus,
  type AiRunStatus,
  type AgentPrincipal,
  type ApprovalPurpose,
  type ApprovalStatus,
  type ApprovalDecisionBody,
  type CompleteRunBody,
  type CreateAiRunBody,
  type CreateMandateBody,
  type EngageKillSwitchBody,
  type KillSwitchReleaseRequestBody,
  type RecordToolCallBody,
  type RequestApprovalBody,
} from "@gestiaph/contracts/agent-os";
import { agentMandates, aiRuns, approvalRequests, killSwitch, killSwitchAudit, toolCalls } from "../../db/schema.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { appendEvents, currentStreamVersion, StreamVersionConflictError, type NewEvent } from "../../events/event-store.ts";
import { tenantErrors } from "../../tenant/errors.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { AGENT_TOKEN_TTL_SECONDS, mintAgentToken } from "./agent-token.ts";
import {
  assertCanExecuteToolCall,
  assertCanStartRun,
  assertKillSwitchRelease,
  assertRunTransition,
  AiDomainError,
  canMandateTransition,
  isCoveredByActiveKillSwitch,
  nextToolCallHash,
  verifyToolCallChain,
  type KillSwitchRef,
} from "./state-machine.ts";
import { aiErrors, AiHttpError } from "./errors.ts";

/** Plan limit of parallel runs per coproperty (RN-15, ADR-013 max_parallel_runs). The plan table is not in the repo yet. */
// TODO(plan): replace the constant by the plan limit per coproperty; the value 3 is the placeholder until that table exists.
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
const mandateStream = (mandateId: string) => `ai_mandate:${mandateId}`;

/** Advisory lock keys (hashtextextended). The global key is shared by every tenant. */
const GLOBAL_KILL_LOCK = "ai_kill_switch:global";
const killLockOf = (copropertyId: string) => `ai_kill_switch:${copropertyId}`;

type RunRow = typeof aiRuns.$inferSelect;
type CallRow = typeof toolCalls.$inferSelect;
type ApprovalRow = typeof approvalRequests.$inferSelect;
type KillRow = typeof killSwitch.$inferSelect;
type MandateRow = typeof agentMandates.$inferSelect;

export type AiRunDto = ReturnType<typeof runDto>;
export type ToolCallDto = ReturnType<typeof toolCallDto>;
export type ApprovalDto = ReturnType<typeof approvalDto>;
export type KillSwitchDto = ReturnType<typeof killSwitchDto>;
export type AiMandateDto = ReturnType<typeof mandateDto>;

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
    purpose: a.purpose as ApprovalPurpose,
    ai_run_id: a.aiRunId,
    tool_call_id: a.toolCallId,
    requested_by_agent_id: a.requestedByAgentId,
    kill_switch_id: a.killSwitchId,
    owner_user_id: a.ownerUserId,
    reason_code: a.reasonCode,
    status: a.status as ApprovalStatus,
    due_at: a.dueAt.toISOString(),
    decided_by_user_id: a.decidedByUserId,
    decided_at: a.decidedAt?.toISOString() ?? null,
    consumed_by_tool_call_id: a.consumedByToolCallId,
    created_at: a.createdAt.toISOString(),
  };
}

/** Tenant projection of mandates for the agents catalog: no approved_text_ref, no value limit. */
export interface MandateListEntry {
  agent_id: string;
  status: AiMandateStatus;
  modules: string[];
  tools: string[];
  created_at: string;
}

function mandateDto(m: MandateRow) {
  return {
    id: m.id,
    coproperty_id: m.copropertyId,
    agent_id: m.agentId,
    modules: m.modules,
    tools: m.tools,
    value_limit_minor: m.valueLimitMinor,
    approved_text_ref: m.approvedTextRef,
    status: m.status as AiMandateStatus,
    created_at: m.createdAt.toISOString(),
  };
}
/** Tenant mandates projection for the agents catalog. `DISTINCT ON (agent_id)` keeps the newest mandate by
 * (created_at, id), so a re-created active mandate replaces a suspended or revoked one. Every agent of the
 * tenant is returned (no silent 200-agent cutoff). approved_text_ref and value_limit_minor never leave the
 * tenant boundary.
 */
export async function listMandates(ctx: TenantContext): Promise<MandateListEntry[]> {
  const rows = await withTenantContext(ctx, (tx) =>
    tx
      .selectDistinctOn([agentMandates.agentId], {
        agentId: agentMandates.agentId,
        modules: agentMandates.modules,
        tools: agentMandates.tools,
        status: agentMandates.status,
        createdAt: agentMandates.createdAt,
      })
      .from(agentMandates)
      .where(eq(agentMandates.copropertyId, ctx.copropertyId))
      .orderBy(agentMandates.agentId, desc(agentMandates.createdAt), desc(agentMandates.id)),
  );
  return rows.map((row) => ({
    agent_id: row.agentId,
    status: row.status as AiMandateStatus,
    modules: row.modules,
    tools: row.tools,
    created_at: row.createdAt.toISOString(),
  }));
}

/** Newest mandate of one agent in this tenant, or 404 agent_not_found. Another tenant's mandate reads as absent. */
export async function getMandateByAgent(ctx: TenantContext, agentId: string): Promise<MandateListEntry> {
  const [row] = await withTenantContext(ctx, (tx) =>
    tx
      .select({
        agentId: agentMandates.agentId,
        modules: agentMandates.modules,
        tools: agentMandates.tools,
        status: agentMandates.status,
        createdAt: agentMandates.createdAt,
      })
      .from(agentMandates)
      .where(and(eq(agentMandates.copropertyId, ctx.copropertyId), eq(agentMandates.agentId, agentId)))
      .orderBy(desc(agentMandates.createdAt), desc(agentMandates.id))
      .limit(1),
  );
  if (!row) throw aiErrors.agentNotFound();
  return {
    agent_id: row.agentId,
    status: row.status as AiMandateStatus,
    modules: row.modules,
    tools: row.tools,
    created_at: row.createdAt.toISOString(),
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

/** One event stream and the events to append to it, in the transaction that made the change. */
type StreamBatch = { streamId: string; events: NewEvent[] };

/**
 * Runs `attempt` in a fresh tenant transaction, appends the events of every stream it returns (each stream at its
 * current version, checked by the append), and retries on a stream conflict. A thrown error rolls the whole attempt back.
 */
async function transactStreams<T>(
  ctx: TenantContext,
  attempt: (tx: DbTx) => Promise<{ streams: StreamBatch[]; result: T }>,
  retries = 3,
): Promise<T> {
  let lastConflict: StreamVersionConflictError | null = null;
  for (let i = 0; i <= retries; i += 1) {
    try {
      return await withTenantContext(ctx, async (tx) => {
        const { streams, result } = await attempt(tx);
        for (const batch of streams) {
          if (batch.events.length === 0) continue;
          const version = await currentStreamVersion(tx, ctx.copropertyId, batch.streamId);
          await appendEvents(tx, {
            copropertyId: ctx.copropertyId,
            countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
            streamId: batch.streamId,
            expectedVersion: version,
            events: batch.events,
          });
        }
        return result;
      });
    } catch (err) {
      if (!(err instanceof StreamVersionConflictError)) throw err;
      lastConflict = err;
    }
  }
  throw lastConflict ?? new Error("transactStreams: unreachable");
}

/** Single-stream form of transactStreams. An attempt may return no events (an idempotent replay writes nothing). */
function transactStream<T>(
  ctx: TenantContext,
  streamId: string,
  attempt: (tx: DbTx) => Promise<{ events: NewEvent[]; result: T }>,
  retries = 3,
): Promise<T> {
  return transactStreams(
    ctx,
    async (tx) => {
      const { events, result } = await attempt(tx);
      return { streams: [{ streamId, events }], result };
    },
    retries,
  );
}

/** Locks a run of this coproperty. A run of another coproperty reads as absent, whatever RLS shows. */
async function lockRun(tx: DbTx, copropertyId: string, runId: string): Promise<RunRow | null> {
  const [row] = await tx
    .select()
    .from(aiRuns)
    .where(and(eq(aiRuns.copropertyId, copropertyId), eq(aiRuns.id, runId)))
    .for("update")
    .limit(1);
  return row ?? null;
}

/** The run must belong to the agent (same agent_id, same mandate). Anything else reads as not found (no oracle). */
function assertRunOwnedBy(run: RunRow | null, agent: AgentActor): RunRow {
  if (!run || run.agentId !== agent.agent_id) throw aiErrors.runNotFound();
  if (run.mandateId !== agent.mandate_id) throw new AiDomainError("mandateOutOfScope");
  return run;
}

/** Shared lock of the guards: the switches read below are the ones committed before any engagement of this scope. */
async function lockKillSwitchesShared(
  tx: DbTx,
  copropertyId: string,
  mode: "shared" | "exclusive" = "shared",
): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtextextended(${GLOBAL_KILL_LOCK}, 0))`);
  await lockCoproperty(tx, copropertyId, mode);
}

/** Exclusive lock of an engagement scope (the coproperty key, or the global key). */
async function lockKillScopeExclusive(tx: DbTx, key: string, copropertyId?: string): Promise<void> {
  if (copropertyId) await lockCoproperty(tx, copropertyId);
  else await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
}

/** The switches a tenant sees: its own rows and the global ones. */
const killSwitchVisibleTo = (copropertyId: string) =>
  or(eq(killSwitch.copropertyId, copropertyId), eq(killSwitch.scope, "global"));

async function activeKillSwitchRefs(tx: DbTx, copropertyId: string): Promise<KillSwitchRef[]> {
  const rows = await tx
    .select()
    .from(killSwitch)
    .where(and(killSwitchVisibleTo(copropertyId), eq(killSwitch.state, "active")));
  return rows.map(toKillRef);
}

/** The mandate must be active (RN-11): a suspended or revoked mandate refuses every write of the agent. */
async function assertMandateActive(tx: DbTx, mandateId: string): Promise<MandateRow> {
  const [mandate] = await tx.select().from(agentMandates).where(eq(agentMandates.id, mandateId)).limit(1);
  if (!mandate || mandate.status !== "active") throw new AiDomainError("mandateOutOfScope");
  return mandate;
}

/**
 * The events of one run killed by a switch: its pending approvals expired, then its state change. Each run has its own
 * stream (ai_run:<id>), so the caller appends one batch per run.
 */
function killedRunBatch(
  runId: string,
  fromStatus: AiRunStatus,
  expiredApprovalIds: readonly string[],
  actorUserId: string,
): StreamBatch {
  const events: NewEvent[] = expiredApprovalIds.map((approvalId) => ({
    type: AI_EVENT_TYPES.approvalDecided,
    payload: {
      approval_request_id: approvalId,
      purpose: "tool_call",
      run_id: runId,
      kill_switch_id: null,
      decision: "expired",
      decided_by_user_id: actorUserId,
    },
    actorUserId,
  }));
  events.push({
    type: AI_EVENT_TYPES.runStateChanged,
    payload: { run_id: runId, from: fromStatus, to: "killed", reason_code: "kill_switch_engaged" },
    actorUserId,
  });
  return { streamId: runStream(runId), events };
}

// ---------- Agent: runs ----------

/**
 * Opens a run (POST /v1/gaos/runs). A repeated idempotency_key returns the same run (replayed = true), also when two
 * requests with the same key race: the second one hits the unique key after the first commits and replays it. Refused
 * with 403 when the mandate is not active or does not cover the module, 409 kill_switch_active when a switch covers the
 * run, and 429 ai_quota_exceeded at the plan limit.
 */
export function openAiRun(
  agent: AgentActor,
  body: CreateAiRunBody,
): Promise<{ run: AiRunDto; replayed: boolean }> {
  const ctx = agentTenant(agent);
  const newId = randomUUID();
  return transactStream<{ run: AiRunDto; replayed: boolean }>(ctx, runStream(newId), async (tx) => {
    // Exclusive, not shared: the quota check below takes the same coproperty row, and a shared lock upgraded to
    // exclusive in one transaction would deadlock against another run start doing the same. The exclusive lock also
    // covers the kill-switch read, so the quota count and the switch read happen under one lock.
    await lockKillSwitchesShared(tx, agent.coproperty_id, "exclusive");

    const replayOf = async (): Promise<{ run: AiRunDto; replayed: boolean }> => {
      const [existing] = await tx
        .select()
        .from(aiRuns)
        .where(and(eq(aiRuns.copropertyId, agent.coproperty_id), eq(aiRuns.idempotencyKey, body.idempotency_key)))
        .limit(1);
      if (!existing) throw aiErrors.runNotFound();
      if (existing.agentId !== agent.agent_id || existing.mandateId !== agent.mandate_id) {
        throw aiErrors.idempotencyConflict();
      }
      return { run: runDto(existing), replayed: true };
    };

    const [seen] = await tx
      .select({ id: aiRuns.id })
      .from(aiRuns)
      .where(and(eq(aiRuns.copropertyId, agent.coproperty_id), eq(aiRuns.idempotencyKey, body.idempotency_key)))
      .limit(1);
    if (seen) return { events: [], result: await replayOf() };

    // Serializes the runs of this mandate (RN-15 count below reads the whole coproperty under the quota lock).
    const [mandate] = await tx
      .select()
      .from(agentMandates)
      .where(eq(agentMandates.id, agent.mandate_id))
      .for("update")
      .limit(1);
    if (!mandate || mandate.agentId !== agent.agent_id) throw new AiDomainError("mandateOutOfScope");
    const ref = mandateRef(mandate);
    if (ref.status !== "active" || !ref.modules.includes(body.module_code)) {
      throw new AiDomainError("mandateOutOfScope");
    }

    const refs = await activeKillSwitchRefs(tx, agent.coproperty_id);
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
      .where(and(eq(aiRuns.copropertyId, agent.coproperty_id), inArray(aiRuns.status, [...ACTIVE_RUN_STATUSES])));
    assertCanStartRun({ activeRuns: Number(active?.n ?? 0), maxParallelRuns: AI_MAX_PARALLEL_RUNS });

    // The row is opened as queued and moved to running in the same transaction. started_at is set on insert
    // (the grant on gaos_ai_runs does not allow updating it). A unique violation here is a concurrent replay: the insert is
    // rolled back to its savepoint and the stored run is returned.
    let inserted: RunRow;
    try {
      inserted = await tx.transaction(async (sp) => {
        const [row] = await sp
          .insert(aiRuns)
          .values({
            id: newId,
            copropertyId: agent.coproperty_id,
            mandateId: agent.mandate_id,
            agentId: agent.agent_id,
            moduleCode: body.module_code,
            purposeCode: body.purpose_code,
            status: "queued",
            idempotencyKey: body.idempotency_key,
            startedAt: new Date(),
          })
          .returning();
        return row!;
      });
    } catch (err) {
      if (isUniqueViolation(err)) return { events: [], result: await replayOf() };
      throw err;
    }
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
      result: { run: runDto(run ?? inserted), replayed: false },
    };
  });
}

/**
 * Guards of one tool call, in the order of state-machine.ts (kill switch first), then the approval gate (RN-8, RN-9).
 * Returns the id of the approval this call consumes (write or escalate), or null.
 */
async function assertToolCallAllowed(tx: DbTx, run: RunRow, body: RecordToolCallBody): Promise<string | null> {
  const [mandate] = await tx.select().from(agentMandates).where(eq(agentMandates.id, run.mandateId)).limit(1);
  if (!mandate) throw new AiDomainError("mandateOutOfScope");
  const refs = await activeKillSwitchRefs(tx, run.copropertyId);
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

  if (!(RISKY_CLASSES as readonly string[]).includes(body.risk_class)) return null;
  // Content-bound approval (B): approved, of this run, not used yet, and its ToolCall has the same tool_id AND the same
  // input_hash. The run row is locked by the caller, so two writes of one run cannot both take the same approval.
  const [approved] = await tx
    .select({ id: approvalRequests.id })
    .from(approvalRequests)
    .innerJoin(
      toolCalls,
      and(eq(toolCalls.id, approvalRequests.toolCallId), eq(toolCalls.copropertyId, approvalRequests.copropertyId)),
    )
    .where(
      and(
        eq(approvalRequests.aiRunId, run.id),
        eq(approvalRequests.purpose, "tool_call"),
        eq(approvalRequests.status, "approved"),
        isNull(approvalRequests.consumedByToolCallId),
        eq(toolCalls.toolId, body.tool_id),
        eq(toolCalls.inputHash, body.input_hash),
      ),
    )
    .orderBy(asc(approvalRequests.decidedAt))
    .limit(1);
  if (!approved) throw new AiDomainError("approvalRequired");
  return approved.id;
}

/**
 * Records one ToolCall (POST /v1/gaos/runs/:id/tool-calls), in the same transaction as the guards that allow it: the kill
 * switches are read under the shared lock, the run row is locked, the mandate and the switches are checked, and the hash
 * chain grows by one link. A write or escalate call consumes its approval in the same transaction.
 * A repeated idempotency_key returns the stored call (replayed = true) and writes nothing.
 */
export function recordToolCall(
  agent: AgentActor,
  runId: string,
  body: RecordToolCallBody,
): Promise<{ toolCall: ToolCallDto; replayed: boolean }> {
  return transactStream<{ toolCall: ToolCallDto; replayed: boolean }>(agentTenant(agent), runStream(runId), async (tx) => {
    await lockKillSwitchesShared(tx, agent.coproperty_id);
    const run = assertRunOwnedBy(await lockRun(tx, agent.coproperty_id, runId), agent);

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

    const consumesApprovalId = await assertToolCallAllowed(tx, run, body);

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
    const callId = randomUUID();
    const [row] = await tx
      .insert(toolCalls)
      .values({
        id: callId,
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
    if (consumesApprovalId) {
      await tx.update(approvalRequests).set({ consumedByToolCallId: callId }).where(eq(approvalRequests.id, consumesApprovalId));
    }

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
 * date are required (RN-8). The agent that asks is recorded as requested_by_agent_id (RN-9). The mandate must still be
 * active (F): a suspended or revoked agent cannot open new requests.
 *
 * Flow for a risky tool: record the draft or read call (input X) -> request approval on that call -> a human approves
 * -> record the write call with the same tool_id and input_hash X (consumes the approval).
 */
export function requestApproval(
  agent: AgentActor,
  runId: string,
  body: RequestApprovalBody,
): Promise<{ approval: ApprovalDto; run: AiRunDto }> {
  return transactStream<{ approval: ApprovalDto; run: AiRunDto }>(agentTenant(agent), runStream(runId), async (tx) => {
    await lockKillSwitchesShared(tx, agent.coproperty_id);
    const run = assertRunOwnedBy(await lockRun(tx, agent.coproperty_id, runId), agent);
    if (run.status !== "running") throw new AiDomainError("runNotRunning");
    assertRunTransition(run.status as AiRunStatus, "awaiting_approval");
    await assertMandateActive(tx, run.mandateId);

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
        purpose: "tool_call",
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
            purpose: "tool_call",
            run_id: runId,
            kill_switch_id: null,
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

/**
 * Ends a running run as completed or failed (POST /v1/gaos/runs/:id/complete). Cost is set here, once: it is final.
 * Refused when the mandate is suspended or revoked (F): the run cannot be closed as a success after the mandate ended.
 */
export function completeRun(agent: AgentActor, runId: string, body: CompleteRunBody): Promise<AiRunDto> {
  return transactStream<AiRunDto>(agentTenant(agent), runStream(runId), async (tx) => {
    const run = assertRunOwnedBy(await lockRun(tx, agent.coproperty_id, runId), agent);
    if (run.status !== "running") throw new AiDomainError("runNotRunning");
    assertRunTransition(run.status as AiRunStatus, body.status);
    await assertMandateActive(tx, run.mandateId);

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
 * Cancels a run (POST /v1/gaos/runs/:id/cancel, by an administrator). Pending approvals of the run expire. After this,
 * no new ToolCall runs (AOS-02, T-2).
 */
export function cancelRun(ctx: TenantContext, runId: string): Promise<AiRunDto> {
  return transactStream<AiRunDto>(ctx, runStream(runId), async (tx) => {
    const run = await lockRun(tx, ctx.copropertyId, runId);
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
      payload: {
        approval_request_id: p.id,
        purpose: "tool_call",
        run_id: runId,
        kill_switch_id: null,
        decision: "expired",
        decided_by_user_id: ctx.userId,
      },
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

/** Pauses a running run (POST /v1/gaos/runs/:id/pause, by an administrator). A paused run runs no ToolCall. */
export function pauseRun(ctx: TenantContext, runId: string): Promise<AiRunDto> {
  return transactStream<AiRunDto>(ctx, runStream(runId), async (tx) => {
    const run = await lockRun(tx, ctx.copropertyId, runId);
    if (!run) throw aiErrors.runNotFound();
    if (run.status !== "running") throw new AiDomainError("runNotRunning");
    assertRunTransition(run.status as AiRunStatus, "paused");
    const [updated] = await tx.update(aiRuns).set({ status: "paused" }).where(eq(aiRuns.id, runId)).returning();
    return {
      events: [
        {
          type: AI_EVENT_TYPES.runStateChanged,
          payload: { run_id: runId, from: "running", to: "paused", reason_code: "paused_by_admin" },
          actorUserId: ctx.userId,
        },
      ],
      result: runDto(updated!),
    };
  });
}

/** Resumes a paused run (POST /v1/gaos/runs/:id/resume). Refused unless the mandate is active. */
export function resumeRun(ctx: TenantContext, runId: string): Promise<AiRunDto> {
  return transactStream<AiRunDto>(ctx, runStream(runId), async (tx) => {
    const run = await lockRun(tx, ctx.copropertyId, runId);
    if (!run) throw aiErrors.runNotFound();
    assertRunTransition(run.status as AiRunStatus, "running");
    await assertMandateActive(tx, run.mandateId);
    const [updated] = await tx.update(aiRuns).set({ status: "running" }).where(eq(aiRuns.id, runId)).returning();
    return {
      events: [
        {
          type: AI_EVENT_TYPES.runStateChanged,
          payload: { run_id: runId, from: "paused", to: "running", reason_code: "resumed_by_admin" },
          actorUserId: ctx.userId,
        },
      ],
      result: runDto(updated!),
    };
  });
}

/** Run with its tool calls in seq order and the result of the hash-chain check (verifyToolCallChain). */
export async function getAiRunDetail(
  ctx: TenantContext,
  runId: string,
): Promise<{ run: AiRunDto; tool_calls: ToolCallDto[]; chain: AiChainVerification }> {
  return withTenantContext(ctx, async (tx) => {
    const [run] = await tx
      .select()
      .from(aiRuns)
      .where(and(eq(aiRuns.copropertyId, ctx.copropertyId), eq(aiRuns.id, runId)))
      .limit(1);
    if (!run) throw aiErrors.runNotFound();
    const calls = await tx
      .select()
      .from(toolCalls)
      .where(and(eq(toolCalls.copropertyId, ctx.copropertyId), eq(toolCalls.aiRunId, runId)))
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

/** Approvals of the coproperty with this status, oldest due date first (GET /v1/gaos/approvals). */
export async function listApprovals(ctx: TenantContext, status: ApprovalStatus): Promise<ApprovalDto[]> {
  const rows = await withTenantContext(ctx, (tx) =>
    tx
      .select()
      .from(approvalRequests)
      .where(and(eq(approvalRequests.copropertyId, ctx.copropertyId), eq(approvalRequests.status, status)))
      .orderBy(asc(approvalRequests.dueAt))
      .limit(200),
  );
  return rows.map(approvalDto);
}

/**
 * Decides an ApprovalRequest (POST /v1/gaos/approval-requests/:id/decision).
 * - Segregation (B, F): the decider is never the owner_user_id, for both purposes. An agent never decides (RN-9).
 * - tool_call: approved -> the run returns to running; rejected -> the run is cancelled. After its due date the request
 *   expires and the run is cancelled; the result then has expired = true, and the route answers 409 approval_expired.
 * - kill_switch_release: approved -> the switch can be released (releaseKillSwitch); no run is touched. Expired = true
 *   when the due date passed.
 */
export async function decideApproval(
  ctx: TenantContext,
  approvalId: string,
  decision: ApprovalDecisionBody["decision"],
): Promise<{ approval: ApprovalDto; run: AiRunDto | null; expired: boolean }> {
  const [found] = await withTenantContext(ctx, (tx) =>
    tx
      .select({ runId: approvalRequests.aiRunId, purpose: approvalRequests.purpose })
      .from(approvalRequests)
      .where(and(eq(approvalRequests.copropertyId, ctx.copropertyId), eq(approvalRequests.id, approvalId)))
      .limit(1),
  );
  if (!found) throw aiErrors.approvalNotFound();
  const streamId = found.runId && found.purpose === "tool_call" ? runStream(found.runId) : killSwitchStream(ctx.copropertyId);

  return transactStream<{ approval: ApprovalDto; run: AiRunDto | null; expired: boolean }>(ctx, streamId, async (tx) => {
    const [appr] = await tx
      .select()
      .from(approvalRequests)
      .where(and(eq(approvalRequests.copropertyId, ctx.copropertyId), eq(approvalRequests.id, approvalId)))
      .for("update")
      .limit(1);
    if (!appr) throw aiErrors.approvalNotFound();
    if (appr.status !== "pending") throw aiErrors.approvalAlreadyDecided();
    if (appr.ownerUserId === ctx.userId) throw new AiDomainError("segregationOfDuties");

    const now = new Date();
    if (appr.purpose === "kill_switch_release") {
      if (appr.dueAt.getTime() <= now.getTime()) {
        const [expiredRow] = await tx
          .update(approvalRequests)
          .set({ status: "expired" })
          .where(eq(approvalRequests.id, approvalId))
          .returning();
        return {
          events: [
            {
              type: AI_EVENT_TYPES.approvalDecided,
              payload: {
                approval_request_id: approvalId,
                purpose: "kill_switch_release",
                run_id: null,
                kill_switch_id: appr.killSwitchId,
                decision: "expired",
                decided_by_user_id: ctx.userId,
              },
              actorUserId: ctx.userId,
            },
          ],
          result: { approval: approvalDto(expiredRow!), run: null, expired: true },
        };
      }
      const [decided] = await tx
        .update(approvalRequests)
        .set({ status: decision, decidedByUserId: ctx.userId, decidedAt: now })
        .where(eq(approvalRequests.id, approvalId))
        .returning();
      return {
        events: [
          {
            type: AI_EVENT_TYPES.approvalDecided,
            payload: {
              approval_request_id: approvalId,
              purpose: "kill_switch_release",
              run_id: null,
              kill_switch_id: appr.killSwitchId,
              decision,
              decided_by_user_id: ctx.userId,
            },
            actorUserId: ctx.userId,
          },
        ],
        result: { approval: approvalDto(decided!), run: null, expired: false },
      };
    }

    const run = await lockRun(tx, ctx.copropertyId, appr.aiRunId!);
    if (!run) throw aiErrors.runNotFound();
    if (run.status !== "awaiting_approval") throw new AiDomainError("runInvalidTransition");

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
            payload: {
              approval_request_id: approvalId,
              purpose: "tool_call",
              run_id: run.id,
              kill_switch_id: null,
              decision: "expired",
              decided_by_user_id: ctx.userId,
            },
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
          payload: {
            approval_request_id: approvalId,
            purpose: "tool_call",
            run_id: run.id,
            kill_switch_id: null,
            decision,
            decided_by_user_id: ctx.userId,
          },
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

// ---------- Mandates (human, admin_ph or director) ----------

/** Creates a mandate for an agent (POST /v1/gaos/mandates). Only one active mandate per agent and coproperty. */
export function createMandate(ctx: TenantContext, body: CreateMandateBody): Promise<AiMandateDto> {
  const newId = randomUUID();
  return transactStream<AiMandateDto>(ctx, mandateStream(newId), async (tx) => {
    let row: MandateRow;
    try {
      row = await tx.transaction(async (sp) => {
        const [inserted] = await sp
          .insert(agentMandates)
          .values({
            id: newId,
            copropertyId: ctx.copropertyId,
            agentId: body.agent_id,
            modules: body.modules,
            tools: body.tools,
            valueLimitMinor: body.value_limit_minor,
            approvedTextRef: body.approved_text_ref,
            status: "active",
          })
          .returning();
        return inserted!;
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw aiErrors.agentMandateActive();
      throw err;
    }
    return {
      events: [
        {
          type: AI_EVENT_TYPES.mandateChanged,
          payload: {
            mandate_id: newId,
            agent_id: body.agent_id,
            action: "created",
            from_status: null,
            to_status: "active",
            actor_user_id: ctx.userId,
          },
          actorUserId: ctx.userId,
        },
      ],
      result: mandateDto(row),
    };
  });
}

/**
 * Suspends or revokes a mandate (POST /v1/gaos/mandates/:id/suspend | revoke). Every guard then refuses the agent
 * (RN-11). The mandate row is locked, so a concurrent change is serialized.
 */
export function changeMandateStatus(
  ctx: TenantContext,
  mandateId: string,
  to: "suspended" | "revoked",
): Promise<AiMandateDto> {
  return transactStream<AiMandateDto>(ctx, mandateStream(mandateId), async (tx) => {
    const [mandate] = await tx
      .select()
      .from(agentMandates)
      .where(and(eq(agentMandates.copropertyId, ctx.copropertyId), eq(agentMandates.id, mandateId)))
      .for("update")
      .limit(1);
    if (!mandate) throw aiErrors.mandateNotFound();
    const from = mandate.status as AiMandateStatus;
    if (!canMandateTransition(from, to)) throw aiErrors.mandateInvalidTransition();
    const [updated] = await tx
      .update(agentMandates)
      .set({ status: to })
      .where(eq(agentMandates.id, mandateId))
      .returning();
    return {
      events: [
        {
          type: AI_EVENT_TYPES.mandateChanged,
          payload: {
            mandate_id: mandateId,
            agent_id: mandate.agentId,
            action: to === "revoked" ? "revoked" : "suspended",
            from_status: from,
            to_status: to,
            actor_user_id: ctx.userId,
          },
          actorUserId: ctx.userId,
        },
      ],
      result: mandateDto(updated!),
    };
  });
}

/**
 * Issues a short-lived agent token for an active mandate (POST /v1/gaos/mandates/:id/token). The principal comes from the
 * mandate row. The token is returned once; it is not stored and not written to any event (residual risk, M42 §6: no jti,
 * no revocation list; the lifetime is the only limit).
 */
export function issueAgentToken(
  ctx: TenantContext,
  mandateId: string,
): Promise<{ token: string; expires_at: string }> {
  return transactStream(ctx, mandateStream(mandateId), async (tx) => {
    const [mandate] = await tx
      .select()
      .from(agentMandates)
      .where(and(eq(agentMandates.copropertyId, ctx.copropertyId), eq(agentMandates.id, mandateId)))
      .limit(1);
    if (!mandate) throw aiErrors.mandateNotFound();
    if (mandate.status !== "active") throw new AiDomainError("mandateOutOfScope");
    const nowMs = Date.now();
    const token = mintAgentToken(
      {
        agent_id: mandate.agentId,
        mandate_id: mandate.id,
        coproperty_id: mandate.copropertyId,
        management_company_id: ctx.managementCompanyId,
      },
      { nowMs, ttlSeconds: AGENT_TOKEN_TTL_SECONDS },
    );
    return {
      events: [
        {
          type: AI_EVENT_TYPES.mandateChanged,
          payload: {
            mandate_id: mandate.id,
            agent_id: mandate.agentId,
            action: "token_issued",
            from_status: "active",
            to_status: "active",
            actor_user_id: ctx.userId,
          },
          actorUserId: ctx.userId,
        },
      ],
      result: { token, expires_at: new Date(nowMs + AGENT_TOKEN_TTL_SECONDS * 1000).toISOString() },
    };
  });
}

// ---------- Kill switch ----------

/**
 * Kills the active runs of one scope of the coproperty, in the caller's transaction: tenant (all runs), module (runs of
 * the module) or agent (runs of the agent). Each run goes to killed with ended_at, and its pending approvals expire.
 * The runs are locked FOR UPDATE first, so a concurrent run write waits; the events are one batch per run.
 */
async function killActiveRunsInScope(
  tx: DbTx,
  copropertyId: string,
  scope: { scope: AiKillSwitchScope; moduleCode: string | null; agentId: string | null },
  actorUserId: string,
): Promise<{ streams: StreamBatch[]; runsKilled: number; approvalsExpired: number }> {
  const conditions = [eq(aiRuns.copropertyId, copropertyId), inArray(aiRuns.status, [...ACTIVE_RUN_STATUSES])];
  if (scope.scope === "module" && scope.moduleCode) conditions.push(eq(aiRuns.moduleCode, scope.moduleCode));
  if (scope.scope === "agent" && scope.agentId) conditions.push(eq(aiRuns.agentId, scope.agentId));
  const runs = await tx.select().from(aiRuns).where(and(...conditions)).for("update");
  if (runs.length === 0) return { streams: [], runsKilled: 0, approvalsExpired: 0 };

  const runIds = runs.map((r) => r.id);
  await tx.update(aiRuns).set({ status: "killed", endedAt: new Date() }).where(inArray(aiRuns.id, runIds));
  const expired = await tx
    .update(approvalRequests)
    .set({ status: "expired" })
    .where(and(inArray(approvalRequests.aiRunId, runIds), eq(approvalRequests.status, "pending")))
    .returning({ id: approvalRequests.id, runId: approvalRequests.aiRunId });

  const streams = runs.map((run) =>
    killedRunBatch(
      run.id,
      run.status as AiRunStatus,
      expired.filter((e) => e.runId === run.id).map((e) => e.id),
      actorUserId,
    ),
  );
  return { streams, runsKilled: runs.length, approvalsExpired: expired.length };
}

/**
 * Engages a kill switch for this coproperty: scope tenant (target = this coproperty), module (target = module code) or
 * agent (target = an agent with a mandate here). Effective on the next ToolCall or run (RN-10, T-7): the exclusive lock
 * of the coproperty waits for every guard in flight, then the active runs of the scope are killed in the same
 * transaction as the switch (state killed, ended_at, pending approvals expired, one ai.run.state_changed.v1 per run).
 * A second active switch on the same target is refused with 409 kill_switch_active.
 */
export async function engageKillSwitch(ctx: TenantContext, body: EngageKillSwitchBody): Promise<KillSwitchDto> {
  if (body.scope === "global") throw new AiDomainError("humanOnlyAction");
  if (body.scope === "tenant" && body.target_id !== ctx.copropertyId) {
    throw new AiHttpError(403, "forbidden_coproperty", tenantErrors.forbiddenCoproperty.message);
  }
  if (body.scope === "agent") {
    const [mandate] = await withTenantContext(ctx, (tx) =>
      tx
        .select({ id: agentMandates.id })
        .from(agentMandates)
        .where(and(eq(agentMandates.copropertyId, ctx.copropertyId), eq(agentMandates.agentId, body.target_id!)))
        .limit(1),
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
    return await transactStreams<KillSwitchDto>(ctx, async (tx) => {
      await lockKillScopeExclusive(tx, killLockOf(ctx.copropertyId), ctx.copropertyId);
      const [inserted] = await tx.insert(killSwitch).values(row).returning();
      const killed = await killActiveRunsInScope(
        tx,
        ctx.copropertyId,
        { scope: body.scope, moduleCode: row.moduleCode, agentId: row.agentId },
        ctx.userId,
      );
      return {
        streams: [
          {
            streamId: killSwitchStream(ctx.copropertyId),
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
          },
          ...killed.streams,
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
 * A human asks to release a tenant, module or agent switch (POST /v1/gaos/kill-switch/:id/release-requests). The request
 * is an ApprovalRequest of purpose kill_switch_release, owned by the asker. Another human must decide it (segregation).
 */
export function requestKillSwitchRelease(
  ctx: TenantContext,
  killSwitchId: string,
  body: KillSwitchReleaseRequestBody,
): Promise<ApprovalDto> {
  return transactStream<ApprovalDto>(ctx, killSwitchStream(ctx.copropertyId), async (tx) => {
    const [row] = await tx.select().from(killSwitch).where(and(killSwitchVisibleTo(ctx.copropertyId), eq(killSwitch.id, killSwitchId))).limit(1);
    if (!row) throw aiErrors.killSwitchNotFound();
    if (row.scope === "global") throw aiErrors.globalKillSwitchNotReleasable();
    if (row.state !== "active") throw aiErrors.killSwitchNotActive();
    const [pending] = await tx
      .select({ id: approvalRequests.id })
      .from(approvalRequests)
      .where(
        and(
          eq(approvalRequests.copropertyId, ctx.copropertyId),
          eq(approvalRequests.killSwitchId, killSwitchId),
          eq(approvalRequests.purpose, "kill_switch_release"),
          eq(approvalRequests.status, "pending"),
        ),
      )
      .limit(1);
    if (pending) throw aiErrors.approvalAlreadyRequested();

    const [approval] = await tx
      .insert(approvalRequests)
      .values({
        id: randomUUID(),
        copropertyId: ctx.copropertyId,
        purpose: "kill_switch_release",
        killSwitchId,
        ownerUserId: ctx.userId,
        reasonCode: body.reason_code,
        status: "pending",
        dueAt: new Date(body.due_at),
      })
      .returning();
    return {
      events: [
        {
          type: AI_EVENT_TYPES.approvalRequested,
          payload: {
            approval_request_id: approval!.id,
            purpose: "kill_switch_release",
            run_id: null,
            kill_switch_id: killSwitchId,
            owner_user_id: ctx.userId,
            requested_by_agent_id: null,
            reason_code: body.reason_code,
            due_at: approval!.dueAt.toISOString(),
          },
          actorUserId: ctx.userId,
        },
      ],
      result: approvalDto(approval!),
    };
  });
}

/**
 * Releases a tenant, module or agent switch (POST /v1/gaos/kill-switch/:id/release). The approval must be approved, of
 * purpose kill_switch_release, for this switch, and not used by another release (RN-10). A global switch is not released
 * here (M42 D-3).
 */
export function releaseKillSwitch(
  ctx: TenantContext,
  killSwitchId: string,
  approvalRequestId: string,
): Promise<KillSwitchDto> {
  return transactStream<KillSwitchDto>(ctx, killSwitchStream(ctx.copropertyId), async (tx) => {
    const [row] = await tx
      .select()
      .from(killSwitch)
      .where(and(killSwitchVisibleTo(ctx.copropertyId), eq(killSwitch.id, killSwitchId)))
      .for("update")
      .limit(1);
    if (!row) throw aiErrors.killSwitchNotFound();
    if (row.scope === "global") throw aiErrors.globalKillSwitchNotReleasable();
    if (row.state !== "active") throw aiErrors.killSwitchNotActive();

    const [approval] = await tx
      .select({
        status: approvalRequests.status,
        purpose: approvalRequests.purpose,
        killSwitchId: approvalRequests.killSwitchId,
      })
      .from(approvalRequests)
      .where(and(eq(approvalRequests.copropertyId, ctx.copropertyId), eq(approvalRequests.id, approvalRequestId)))
      .limit(1);
    if (!approval || approval.purpose !== "kill_switch_release" || approval.killSwitchId !== killSwitchId) {
      throw new AiDomainError("approvalRequired");
    }
    assertKillSwitchRelease(
      { kind: "user", userId: ctx.userId },
      { status: approval.status as ApprovalStatus },
    );
    const [used] = await tx
      .select({ id: killSwitch.id })
      .from(killSwitch)
      .where(eq(killSwitch.releaseApprovalRequestId, approvalRequestId))
      .limit(1);
    if (used) throw aiErrors.approvalAlreadyUsed();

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

/** Switches visible to this tenant: its own rows and the global ones. */
export async function listKillSwitches(ctx: TenantContext): Promise<KillSwitchDto[]> {
  const rows = await withTenantContext(ctx, (tx) =>
    tx
      .select()
      .from(killSwitch)
      .where(killSwitchVisibleTo(ctx.copropertyId))
      .orderBy(desc(killSwitch.activatedAt))
      .limit(200),
  );
  return rows.map(killSwitchDto);
}

/**
 * Engages the global kill switch. Runs on the platform transaction of runAsPlatformOperator (the caller has already
 * checked platform_operator and MFA). Steps, in one transaction:
 * 1. exclusive lock of the global key (every guard of every tenant waits for it);
 * 2. the switch row, written through gestiaph_app under the platform-operator policy (app.user_id is the operator);

 * 3. gaos_kill_active_runs_global(): kills the active runs of every tenant and expires their pending approvals;
 * 4. one audit row in kill_switch_audit (no tenant);
 * 5. one ai.run.state_changed.v1 per killed run, appended to that run's tenant stream.
 */
export async function engageGlobalKillSwitch(
  tx: DbTx,
  operatorUserId: string,
  body: EngageKillSwitchBody,
): Promise<KillSwitchDto> {
  await lockKillScopeExclusive(tx, GLOBAL_KILL_LOCK);
  let inserted: KillRow | undefined;
  try {
    [inserted] = await tx
      .insert(killSwitch)
      .values({ scope: "global", reasonCode: body.reason_code, activatedBy: operatorUserId })
      .returning();
  } catch (err) {
    if (isUniqueViolation(err)) throw new AiDomainError("killSwitchActive");
    throw err;
  }

  const rows = await tx.execute<{
    killed_run_id: string;
    killed_coproperty_id: string;
    previous_status: string;
    expired_approval_id: string | null;
  }>(sql`select killed_run_id, killed_coproperty_id, previous_status, expired_approval_id from gaos_kill_active_runs_global()`);

  const byRun = new Map<string, { coproperty: string; previous: AiRunStatus; expired: string[] }>();
  for (const r of rows) {
    const entry: { coproperty: string; previous: AiRunStatus; expired: string[] } = byRun.get(r.killed_run_id) ?? {
      coproperty: r.killed_coproperty_id,
      previous: r.previous_status as AiRunStatus,
      expired: [],
    };
    if (r.expired_approval_id) entry.expired.push(r.expired_approval_id);
    byRun.set(r.killed_run_id, entry);
  }
  const approvalsExpired = [...byRun.values()].reduce((n, e) => n + e.expired.length, 0);

  await tx.insert(killSwitchAudit).values({
    killSwitchId: inserted!.id,
    scope: "global",
    action: "engaged",
    operatorUserId,
    reasonCode: body.reason_code,
    runsKilled: byRun.size,
    approvalsExpired,
  });

  // Events go to each run's tenant stream: the role and the tenant scope of a tenant transaction are set here.
  await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
  for (const [runId, entry] of byRun) {
    await enterOwnerTenantScope(tx, entry.coproperty);
    const batch = killedRunBatch(runId, entry.previous, entry.expired, operatorUserId);
    const version = await currentStreamVersion(tx, entry.coproperty, batch.streamId);
    await appendEvents(tx, {
      copropertyId: entry.coproperty,
      countryCode: await copropertyCountryCode(tx, entry.coproperty),
      streamId: batch.streamId,
      expectedVersion: version,
      events: batch.events,
    });
  }
  return killSwitchDto(inserted!);
}

// ---------- Slice 2: tasks, draft confirm, platform usage ----------

/** Runs of the coproperty (GET /v1/gaos/tasks), newest first. */
export async function listAiRuns(ctx: TenantContext, status?: AiRunStatus) {
  const rows = await withTenantContext(ctx, (tx) =>
    tx
      .select()
      .from(aiRuns)
      .where(and(eq(aiRuns.copropertyId, ctx.copropertyId), status ? eq(aiRuns.status, status) : undefined))
      .orderBy(desc(aiRuns.createdAt))
      .limit(200),
  );
  return rows.map(runDto);
}

/**
 * Confirms a draft (POST /v1/gaos/drafts/:tool_call_id/confirm, RN-6): the draft is the recorded ToolCall; confirming
 * approves its pending ApprovalRequest, so the agent may apply it by recording the write call with the same tool_id
 * and input_hash (the content-bound gate in assertToolCallAllowed). No approval request: 409 approval_required. A
 * repeat by the same decider after approval replays the same result; segregation and expiry are decideApproval's.
 */
export async function confirmDraft(ctx: TenantContext, toolCallId: string) {
  const found = await withTenantContext(ctx, async (tx) => {
    const [call] = await tx
      .select()
      .from(toolCalls)
      .where(and(eq(toolCalls.copropertyId, ctx.copropertyId), eq(toolCalls.id, toolCallId)))
      .limit(1);
    if (!call) return null;
    const [appr] = await tx
      .select()
      .from(approvalRequests)
      .where(and(eq(approvalRequests.copropertyId, ctx.copropertyId), eq(approvalRequests.toolCallId, toolCallId)))
      .limit(1);
    return { call, appr: appr ?? null };
  });
  if (!found) throw aiErrors.toolCallNotFound();
  const { call, appr } = found;
  if (!appr) throw new AiDomainError("approvalRequired");
  if (appr.status === "approved" && appr.decidedByUserId === ctx.userId && appr.aiRunId) {
    const detail = await getAiRunDetail(ctx, appr.aiRunId);
    return { toolCall: toolCallDto(call), approval: approvalDto(appr), run: detail.run, expired: false, replayed: true };
  }
  const out = await decideApproval(ctx, appr.id, "approved");
  return { toolCall: toolCallDto(call), approval: out.approval, run: out.run, expired: out.expired, replayed: false };
}

/**
 * Platform usage aggregates (GET /v1/gaos/admin/usage) on the caller's platform transaction (runAsPlatformOperator
 * has already checked the grant and MFA). Executes gaos_platform_usage (migration 0118) as

 * gestiaph_platform: the SECURITY DEFINER function returns only counts and cost sums over ALL run statuses,
 * so totals are truthful and the platform role still reads no run rows. No ids leave the function.
 */
export async function getPlatformUsage(tx: DbTx, periodStart: Date, periodEnd: Date) {
  await tx.execute(sql`SET LOCAL ROLE gestiaph_platform`);
  const rows = await tx.execute(
    sql`select total_runs, total_cost_micro_usd, runs_by_status, runs_by_module from gaos_platform_usage(${periodStart}, ${periodEnd})`,
  );
  const row = rows[0];
  const statusRows = Array.isArray(row?.runs_by_status)
    ? (row.runs_by_status as { status: string; runs: number; cost_micro_usd: number }[])
    : [];
  const moduleRows = Array.isArray(row?.runs_by_module)
    ? (row.runs_by_module as { module_code: string; runs: number; cost_micro_usd: number }[])
    : [];
  const runsByStatus = statusRows.map((r) => ({
    status: r.status as AiRunStatus,
    runs: Number(r.runs),
    cost_micro_usd: Number(r.cost_micro_usd),
  }));
  const runsByModule = moduleRows.map((r) => ({
    module_code: String(r.module_code),
    runs: Number(r.runs),
    cost_micro_usd: Number(r.cost_micro_usd),
  }));
  return {
    period: periodStart.toISOString().slice(0, 7),
    total_runs: runsByStatus.reduce((n, r) => n + r.runs, 0),
    total_cost_micro_usd: runsByStatus.reduce((n, r) => n + r.cost_micro_usd, 0),
    runs_by_status: runsByStatus,
    runs_by_module: runsByModule,
  };
}
