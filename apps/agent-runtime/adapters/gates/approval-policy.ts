/**
 * Server-side tool approval policy (#579, ADR-032 R5, ADR-053).
 *
 * The policy descriptor is built and held on the host (platform side), never
 * from the agent, the model, the prompt or tool output. A tool call is only
 * auto-allowed when the host policy explicitly allowlists the tool *and* the
 * call is a read. Everything else waits for a human/platform approval grant,
 * and explicitly denied tools never run, grant or not.
 *
 * Deny by default, mirroring adapters/nats/permissions.ts:
 * - unknown or malformed tool/effect: deny, or require approval when the tool
 *   name is well formed but not allowlisted;
 * - destructive effects always require approval, even for allowlisted tools
 *   (ADR-032 R5: a closed list of irreversible actions needs a human);
 * - write/external effects always require approval;
 * - a grant only counts when it matches the exact tool and effect, carries a
 *   decision id and an approver, and has not expired. Free text from the
 *   model can never mint a grant: grants are separate host-issued objects.
 *
 * Scope and gap: this module gates the tool-call path that crosses the
 * GestiaPH adapter boundary (`tool.requested` events published through
 * adapters/nats/bridge.ts, and host code that wraps a tool execution with
 * `runWithToolApproval`). The headless runtime in src/headless.ts runs no
 * agent turns, and the upstream Electron provider runtime does not call this
 * gate yet; wiring it into upstream tool execution is the remaining gap.
 * The upstream `approvalPolicy: "never"` toolless threads stay as they are:
 * they run read-only with no tools, so they are not a tool-execution path.
 */

import { assertSafeToken } from "../nats/subjects.ts";

/** Effect a tool call is expected to have. Anything else is treated as unknown. */
export type ToolEffect = "read" | "write" | "external" | "destructive";

export const TOOL_EFFECTS = ["read", "write", "external", "destructive"] as const;

export type ToolDecisionReason =
  | "allowed_read"
  | "tool_not_allowlisted"
  | "tool_requires_approval"
  | "effect_requires_approval"
  | "destructive_requires_approval"
  | "tool_denied"
  | "malformed_tool_call"
  | "policy_organization_mismatch"
  | "approval_granted"
  | "approval_missing"
  | "approval_mismatched"
  | "approval_expired";

export interface ToolApprovalDecision {
  readonly outcome: "allow" | "require_approval" | "deny";
  readonly reason: ToolDecisionReason;
  readonly tool: string | null;
  readonly effect: ToolEffect | null;
}

export interface ToolApprovalPolicy {
  readonly organizationId: string;
  readonly defaultAction: "require_approval";
  readonly allowedTools: readonly string[];
  readonly requireApprovalTools: readonly string[];
  readonly deniedTools: readonly string[];
}

/**
 * A host-issued approval for one exact tool call. `decisionId` is the
 * platform approval record id; `approverId` is the human/platform actor.
 * The agent and the model never construct these.
 */
export interface ToolApprovalGrant {
  readonly decisionId: string;
  readonly approverId: string;
  readonly tool: string;
  readonly effect: ToolEffect;
  /** ISO 8601 expiry. A grant without expiry is accepted only for this call shape. */
  readonly expiresAt?: string;
}

const TOOL_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;

/** True for one exact tool name. Wildcards, spaces and path separators never pass. */
export function isToolName(value: unknown): value is string {
  return typeof value === "string" && TOOL_NAME_PATTERN.test(value);
}

function assertToolName(value: unknown, field: string): string {
  if (!isToolName(value)) {
    throw new Error(`${field} must be an exact tool name without wildcards or spaces`);
  }
  return value;
}

function freezeToolList(values: readonly string[] | undefined, field: string): readonly string[] {
  if (values === undefined) return Object.freeze([]);
  const seen = new Set(values.map((value) => assertToolName(value, field)));
  return Object.freeze([...seen]);
}

/**
 * Builds the frozen host policy for one organization. The organization id is
 * validated with the same rule as NATS subjects, so a policy can never widen
 * into another organization's space. Deny wins over require-approval, which
 * wins over allow, when a tool appears in more than one list.
 */
export function buildToolApprovalPolicy(input: {
  organizationId: string;
  allowedTools?: readonly string[];
  requireApprovalTools?: readonly string[];
  deniedTools?: readonly string[];
}): ToolApprovalPolicy {
  return Object.freeze({
    organizationId: assertSafeToken(input.organizationId, "organizationId"),
    defaultAction: "require_approval" as const,
    allowedTools: freezeToolList(input.allowedTools, "allowedTools"),
    requireApprovalTools: freezeToolList(input.requireApprovalTools, "requireApprovalTools"),
    deniedTools: freezeToolList(input.deniedTools, "deniedTools"),
  });
}

export function isToolEffect(value: unknown): value is ToolEffect {
  return typeof value === "string" && (TOOL_EFFECTS as readonly string[]).includes(value);
}

function decision(
  outcome: ToolApprovalDecision["outcome"],
  reason: ToolDecisionReason,
  tool: string | null,
  effect: ToolEffect | null,
): ToolApprovalDecision {
  return Object.freeze({ outcome, reason, tool, effect });
}

/**
 * Evaluates one tool call against the host policy. The call shape is taken
 * from untrusted input, so anything malformed fails closed as `deny` with a
 * fixed reason and no echo of the offending value.
 */
export function evaluateToolCall(
  policy: ToolApprovalPolicy,
  call: { readonly tool?: unknown; readonly effect?: unknown },
): ToolApprovalDecision {
  const tool = call?.tool;
  const effectRaw = call?.effect;
  if (!isToolName(tool)) return decision("deny", "malformed_tool_call", null, null);
  const effect: ToolEffect | null =
    effectRaw === undefined ? null : isToolEffect(effectRaw) ? effectRaw : null;
  if (effectRaw !== undefined && effect === null) {
    return decision("deny", "malformed_tool_call", tool, null);
  }

  if (policy.deniedTools.includes(tool)) return decision("deny", "tool_denied", tool, effect);
  if (effect === "destructive") {
    return decision("require_approval", "destructive_requires_approval", tool, effect);
  }
  if (policy.requireApprovalTools.includes(tool)) {
    return decision("require_approval", "tool_requires_approval", tool, effect);
  }
  if (effect !== "read") {
    return decision("require_approval", "effect_requires_approval", tool, effect);
  }
  if (!policy.allowedTools.includes(tool)) {
    return decision("require_approval", "tool_not_allowlisted", tool, effect);
  }
  return decision("allow", "allowed_read", tool, effect);
}

function grantRejection(
  call: { readonly tool: string; readonly effect: ToolEffect | null },
  grant: ToolApprovalGrant | undefined,
  nowMs: number,
): ToolDecisionReason | null {
  if (!grant) return "approval_missing";
  if (
    typeof grant.decisionId !== "string" ||
    grant.decisionId.length === 0 ||
    typeof grant.approverId !== "string" ||
    grant.approverId.length === 0 ||
    grant.tool !== call.tool ||
    (call.effect !== null && grant.effect !== call.effect)
  ) {
    return "approval_mismatched";
  }
  if (grant.expiresAt !== undefined) {
    const expiresAtMs = Date.parse(grant.expiresAt);
    if (Number.isNaN(expiresAtMs) || nowMs >= expiresAtMs) return "approval_expired";
  }
  return null;
}

/** Raised when a tool call must wait for a human/platform approval. */
export class ToolApprovalRequiredError extends Error {
  readonly reason: ToolDecisionReason;

  constructor(reason: ToolDecisionReason) {
    super(`tool call requires server-side approval: ${reason}`);
    this.name = "ToolApprovalRequiredError";
    this.reason = reason;
  }
}

/** Raised when the host policy denies a tool call outright. */
export class ToolCallDeniedError extends Error {
  readonly reason: ToolDecisionReason;

  constructor(reason: ToolDecisionReason) {
    super(`tool call denied by server-side policy: ${reason}`);
    this.name = "ToolCallDeniedError";
    this.reason = reason;
  }
}

/**
 * Throws unless the host policy allows the call, or a valid grant covers it.
 * Messages carry only the fixed reason code, never tool arguments or other
 * caller-supplied text. `organizationId`, when given, must match the policy:
 * a policy built for another organization never approves here.
 */
export function assertToolCallApproved(
  policy: ToolApprovalPolicy,
  call: { readonly tool?: unknown; readonly effect?: unknown },
  grant?: ToolApprovalGrant,
  nowMs: number = Date.now(),
  organizationId?: string,
): ToolApprovalDecision {
  if (organizationId !== undefined && organizationId !== policy.organizationId) {
    throw new ToolCallDeniedError("policy_organization_mismatch");
  }
  const evaluated = evaluateToolCall(policy, call);
  if (evaluated.outcome === "deny") throw new ToolCallDeniedError(evaluated.reason);
  if (evaluated.outcome === "allow") return evaluated;

  if (evaluated.tool === null) throw new ToolCallDeniedError("malformed_tool_call");
  const rejection = grantRejection({ tool: evaluated.tool, effect: evaluated.effect }, grant, nowMs);
  if (rejection === "approval_expired") throw new ToolApprovalRequiredError("approval_expired");
  if (rejection !== null) throw new ToolApprovalRequiredError(rejection);
  // grantRejection returns null only for a present, matching, unexpired grant.
  const approved = grant as ToolApprovalGrant;
  return decision("allow", "approval_granted", approved.tool, approved.effect);
}

/**
 * Runs `execute` only after the host policy (or a valid grant) allows the
 * call. On require-approval or deny, `execute` is never invoked.
 */
export async function runWithToolApproval<T>(
  policy: ToolApprovalPolicy,
  call: { readonly tool?: unknown; readonly effect?: unknown },
  grant: ToolApprovalGrant | undefined,
  execute: () => Promise<T>,
  nowMs: number = Date.now(),
): Promise<T> {
  assertToolCallApproved(policy, call, grant, nowMs);
  return execute();
}

/**
 * Extracts the tool-call shape from event `data` for `tool.requested`
 * events. Returns null when the data does not carry an exact tool name and
 * a known effect, so the caller fails closed instead of guessing.
 */
export function parseToolCallData(data: Record<string, unknown>): { tool: string; effect: ToolEffect } | null {
  const tool = data?.tool;
  const effect = data?.effect;
  if (!isToolName(tool) || !isToolEffect(effect)) return null;
  return { tool, effect };
}