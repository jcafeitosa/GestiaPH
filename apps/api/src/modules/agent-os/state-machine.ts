// M42 Agent OS core domain logic. Pure functions only: no database, no I/O.
// Rules: docs/specs/modulos/M42-agent-os.md §4 (RN-4, RN-5, RN-7, RN-9, RN-10, RN-15).
// The transition maps here are mirrored in migration 0116 (gaos_run_transition_allowed, kill_switch_guard); a DB test
// compares them through Postgres.
import { createHash } from "node:crypto";
import type {
  AiKillSwitchScope,
  AiKillSwitchState,
  AiMandateStatus,
  AiRunStatus,
  AgentEmploymentStatus,
  ApprovalStatus,
} from "@gestiaph/contracts/agent-os";
import { tenantErrors } from "../../tenant/errors.ts";

// ---------- Errors ----------

export type AiErrorKey = Extract<
  keyof typeof tenantErrors,
  | "runNotRunning"
  | "runInvalidTransition"
  | "killSwitchActive"
  | "mandateOutOfScope"
  | "toolNotInMandate"
  | "segregationOfDuties"
  | "humanOnlyAction"
  | "approvalRequired"
  | "aiQuotaExceeded"
>;

/** Typed domain error. `key` maps to tenantErrors so routes can use errorResponse(key). */
export class AiDomainError extends Error {
  readonly key: AiErrorKey;
  readonly status: number;
  readonly code: string;

  constructor(key: AiErrorKey) {
    const entry = tenantErrors[key];
    super(entry.message);
    this.name = "AiDomainError";
    this.key = key;
    this.status = entry.status;
    this.code = entry.code;
  }
}

// ---------- AiRun state machine ----------

export const RUN_TRANSITIONS: Readonly<Record<AiRunStatus, readonly AiRunStatus[]>> = {
  queued: ["running", "cancelled", "killed"],
  running: ["awaiting_approval", "paused", "completed", "failed", "cancelled", "killed"],
  awaiting_approval: ["running", "cancelled", "killed"],
  paused: ["running", "cancelled", "killed"],
  completed: [],
  failed: [],
  cancelled: [],
  killed: [],
};

export const TERMINAL_RUN_STATUSES: readonly AiRunStatus[] = ["completed", "failed", "cancelled", "killed"];

export function isTerminalRunStatus(status: AiRunStatus): boolean {
  return TERMINAL_RUN_STATUSES.includes(status);
}

export function canTransition(from: AiRunStatus, to: AiRunStatus): boolean {
  return RUN_TRANSITIONS[from].includes(to);
}

/** Throws AiDomainError("runInvalidTransition") when the run transition is not allowed. */
export function assertRunTransition(from: AiRunStatus, to: AiRunStatus): void {
  if (!canTransition(from, to)) throw new AiDomainError("runInvalidTransition");
}

// ---------- Mandate state machine (agent_mandates.status, RN-11) ----------
// Mirrored in trigger agent_mandates_guard (migration 0116). Revoked is final.

export type MandateState = AiMandateStatus;

export const MANDATE_TRANSITIONS: Readonly<Record<MandateState, readonly MandateState[]>> = {
  active: ["suspended", "revoked"],
  suspended: ["active", "revoked"],
  revoked: [],
};

export function canMandateTransition(from: MandateState, to: MandateState): boolean {
  return MANDATE_TRANSITIONS[from].includes(to);
}

// ---------- KillSwitch state machine ----------
// 'active' = M53 on (engaged), 'released' = M53 off. Only active -> released exists: engaging again inserts a new
// row (mirrors trigger kill_switch_guard in migration 0116).

export type KillSwitchState = AiKillSwitchState;

export const KILL_SWITCH_TRANSITIONS: Readonly<Record<KillSwitchState, readonly KillSwitchState[]>> = {
  active: ["released"],
  released: [],
};

export function canKillSwitchTransition(from: KillSwitchState, to: KillSwitchState): boolean {
  return KILL_SWITCH_TRANSITIONS[from].includes(to);
}

export interface KillSwitchRef {
  state: KillSwitchState;
  scope: AiKillSwitchScope;
  /** tenant and agent: uuid; module: lowercase module code; global: null. */
  target_id: string | null;
}

/** Actor performing an action: a human user or an agent. */
export type AiActor = { kind: "user"; userId: string } | { kind: "agent"; agentId: string };

/** Active switch that covers this run: global, its tenant, its module or its agent. */
export function isCoveredByActiveKillSwitch(
  switches: readonly KillSwitchRef[],
  scope: { coproperty_id: string; module_code: string; agent_id: string },
): boolean {
  return switches.some((ks) => ks.state === "active" && coversScope(ks, scope));
}

function coversScope(
  ks: KillSwitchRef,
  scope: { coproperty_id: string; module_code: string; agent_id: string },
): boolean {
  if (ks.scope === "global") return true;
  if (ks.scope === "tenant") return ks.target_id === scope.coproperty_id;
  if (ks.scope === "module") return ks.target_id === scope.module_code;
  return ks.target_id === scope.agent_id;
}

/**
 * Releasing (turning off) a kill switch requires a human and an approved ApprovalRequest (RN-10).
 * Agents are refused with human_only_action; no approved ApprovalRequest gives approval_required.
 */
export function assertKillSwitchRelease(
  actor: AiActor,
  approval: { status: ApprovalStatus } | null,
): void {
  if (actor.kind === "agent") throw new AiDomainError("humanOnlyAction");
  if (approval?.status !== "approved") throw new AiDomainError("approvalRequired");
}

// ---------- Execution guard ----------

export interface ToolCallGuardInput {
  run: { status: AiRunStatus; coproperty_id: string; agent_id: string; module_code: string };
  mandate: {
    coproperty_id: string;
    agent_id: string;
    modules: readonly string[];
    tools: readonly string[];
    /** agent_mandates.status: suspended or revoked blocks the run (RN-11). */
    status: AiMandateStatus;
    agent_employment_status: AgentEmploymentStatus;
  };
  tool: { tool_id: string; human_only: boolean };
  killSwitches: readonly KillSwitchRef[];
}

/**
 * Checks, in order, whether a new ToolCall may run. Throws AiDomainError on the first failure:
 * kill switch (RN-10), run not running (AOS-02), mandate scope and status (RN-4, RN-11), tool in mandate,
 * and HUMAN_ONLY actions (RN-7).
 */
export function assertCanExecuteToolCall(input: ToolCallGuardInput): void {
  const { run, mandate, tool, killSwitches } = input;
  if (isCoveredByActiveKillSwitch(killSwitches, run)) {
    throw new AiDomainError("killSwitchActive");
  }
  if (run.status !== "running") throw new AiDomainError("runNotRunning");
  if (
    mandate.coproperty_id !== run.coproperty_id ||
    mandate.agent_id !== run.agent_id ||
    mandate.status !== "active" ||
    mandate.agent_employment_status !== "active" ||
    !mandate.modules.includes(run.module_code)
  ) {
    throw new AiDomainError("mandateOutOfScope");
  }
  if (!mandate.tools.includes(tool.tool_id)) throw new AiDomainError("toolNotInMandate");
  if (tool.human_only) throw new AiDomainError("humanOnlyAction");
}

/**
 * Starting a run needs a free slot under the plan limit (RN-15, ADR-013 max_parallel_runs).
 * At the limit, the next run is refused with 429 ai_quota_exceeded.
 */
export function assertCanStartRun(input: { activeRuns: number; maxParallelRuns: number }): void {
  if (input.activeRuns >= input.maxParallelRuns) throw new AiDomainError("aiQuotaExceeded");
}

/** An agent never decides an ApprovalRequest (RN-9). */
export function assertCanDecideApproval(actor: AiActor): void {
  if (actor.kind === "agent") throw new AiDomainError("segregationOfDuties");
}

/** Human-only actions are refused to agents (RN-7). */
export function assertCanPerform(actor: AiActor, humanOnly: boolean): void {
  if (humanOnly && actor.kind === "agent") throw new AiDomainError("humanOnlyAction");
}

/**
 * Applying a draft (M42 AOS-04, RN-6) is a human act: an agent is refused (403), and a human without the explicit
 * "Confirmar" is refused with approval_required (409).
 */
export function assertCanApplyDraft(actor: AiActor, confirmedByHuman: boolean): void {
  if (actor.kind === "agent") throw new AiDomainError("humanOnlyAction");
  if (!confirmedByHuman) throw new AiDomainError("approvalRequired");
}

// ---------- ToolCall hash chain (append-only, M53 RN-16) ----------

/** Deterministic JSON: object keys sorted recursively, no whitespace. Rejects values with no JSON form. */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  switch (typeof value) {
    case "string":
    case "boolean":
      return JSON.stringify(value);
    case "number":
      if (!Number.isFinite(value)) throw new TypeError("canonicalJson: non-finite number");
      return JSON.stringify(value);
    case "object": {
      if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) throw new TypeError("canonicalJson: only plain objects");
      const entries = Object.keys(value)
        .sort()
        .map((key) => {
          const child = (value as Record<string, unknown>)[key];
          if (child === undefined) throw new TypeError("canonicalJson: undefined is not allowed");
          return `${JSON.stringify(key)}:${canonicalJson(child)}`;
        });
      return `{${entries.join(",")}}`;
    }
    default:
      throw new TypeError(`canonicalJson: unsupported type ${typeof value}`);
  }
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** sha256 of the canonical tool input. Stored as ToolCall.input_hash. */
export function toolCallInputHash(canonicalInput: unknown): string {
  return sha256Hex(canonicalJson(canonicalInput));
}

/** The fields a ToolCall hash covers. prev_hash is null only for the first link (seq 1). */
export interface ToolCallLink {
  ai_run_id: string;
  seq: number;
  tool_id: string;
  risk_class: string;
  input_hash: string;
  output_hash: string;
  prev_hash: string | null;
}

/**
 * Hash of a ToolCall: sha256 of the canonical JSON of exactly the link fields (ai_run_id, seq, tool_id, risk_class,
 * input_hash, output_hash, prev_hash). Extra keys are ignored, so the result does not depend on the caller's object.
 */
export function nextToolCallHash(link: ToolCallLink): string {
  return sha256Hex(
    canonicalJson({
      ai_run_id: link.ai_run_id,
      seq: link.seq,
      tool_id: link.tool_id,
      risk_class: link.risk_class,
      input_hash: link.input_hash,
      output_hash: link.output_hash,
      prev_hash: link.prev_hash,
    }),
  );
}

export interface ToolCallChainRow extends ToolCallLink {
  hash: string;
}

export type ChainVerification =
  | { ok: true }
  | {
      ok: false;
      index: number;
      reason: "genesis_mismatch" | "run_mismatch" | "seq_gap" | "prev_hash_mismatch" | "hash_mismatch";
    };

/**
 * Verifies the rows of one run, in seq order. The first row must be seq 1 with prev_hash null. Each next row must be in
 * the same run, the next seq, and point at the previous hash. Each hash must match its fields. Any edit, reorder,
 * insert or deletion is detected.
 */
export function verifyToolCallChain(rows: readonly ToolCallChainRow[]): ChainVerification {
  let prev: ToolCallChainRow | null = null;
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    if (!row) continue;
    if (prev === null) {
      if (row.seq !== 1 || row.prev_hash !== null) return { ok: false, index, reason: "genesis_mismatch" };
    } else {
      if (row.ai_run_id !== prev.ai_run_id) return { ok: false, index, reason: "run_mismatch" };
      if (row.seq !== prev.seq + 1) return { ok: false, index, reason: "seq_gap" };
      if (row.prev_hash !== prev.hash) return { ok: false, index, reason: "prev_hash_mismatch" };
    }
    if (nextToolCallHash(row) !== row.hash) return { ok: false, index, reason: "hash_mismatch" };
    prev = row;
  }
  return { ok: true };
}
