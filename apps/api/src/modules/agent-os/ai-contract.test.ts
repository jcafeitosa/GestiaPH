import { describe, expect, test } from "bun:test";
import {
  AI_EVENT_TYPES,
  agentMandateSchema,
  agentPrincipalSchema,
  aiApprovalDecidedPayloadSchema,
  aiApprovalRequestedPayloadSchema,
  aiKillSwitchChangedPayloadSchema,
  aiRunCreatedPayloadSchema,
  aiRunStateChangedPayloadSchema,
  aiToolCallRecordedPayloadSchema,
  approvalDecisionBodySchema,
  approvalRequestSchema,
  completeRunBodySchema,
  createAiRunBodySchema,
  engageKillSwitchBodySchema,
  killSwitchSchema,
  recordToolCallBodySchema,
  releaseKillSwitchBodySchema,
  requestApprovalBodySchema,
  runBodyMatchesPrincipal,
  toolCallSchema,
} from "@gestiaph/contracts/agent-os";
import { EVENT_TYPE_PATTERN } from "../../events/event-store.ts";

const uuid = () => crypto.randomUUID();
const hash = "a".repeat(64);
const now = "2026-12-10T12:00:00-05:00";
const userId = "u_01JABCDEF";

describe("AI event names (ADR-020, event-store regex)", () => {
  test("every AI event type matches the event store pattern", () => {
    for (const type of Object.values(AI_EVENT_TYPES)) {
      expect({ type, ok: EVENT_TYPE_PATTERN.test(type) }).toEqual({ type, ok: true });
    }
  });

  test("names follow domain.entity.action.vN", () => {
    expect(Object.values(AI_EVENT_TYPES).sort()).toEqual([
      "ai.approval.decided.v1",
      "ai.approval.requested.v1",
      "ai.kill_switch.changed.v1",
      "ai.mandate.changed.v1",
      "ai.run.created.v1",
      "ai.run.state_changed.v1",
      "ai.tool_call.recorded.v1",
    ]);
  });
});

describe("event payloads carry only ids, enums, hashes, counts and codes", () => {
  test("valid payloads parse", () => {
    expect(aiRunCreatedPayloadSchema.safeParse({ run_id: uuid(), agent_id: uuid(), module_code: "pqrs", status: "queued" }).success).toBe(true);
    expect(aiRunStateChangedPayloadSchema.safeParse({ run_id: uuid(), from: "queued", to: "running", reason_code: null }).success).toBe(true);
    expect(aiToolCallRecordedPayloadSchema.safeParse({ run_id: uuid(), tool_call_id: uuid(), seq: 1, tool_id: "pqrs.list_open", risk_class: "read", hash, prev_hash: null }).success).toBe(true);
    expect(aiApprovalRequestedPayloadSchema.safeParse({ approval_request_id: uuid(), purpose: "tool_call", run_id: uuid(), kill_switch_id: null, owner_user_id: userId, requested_by_agent_id: uuid(), reason_code: "value_over_limit", due_at: now }).success).toBe(true);
    expect(aiApprovalDecidedPayloadSchema.safeParse({ approval_request_id: uuid(), purpose: "tool_call", run_id: uuid(), kill_switch_id: null, decision: "approved", decided_by_user_id: userId }).success).toBe(true);
    expect(aiKillSwitchChangedPayloadSchema.safeParse({ kill_switch_id: uuid(), scope: "global", target_id: null, state: "active", actor_user_id: userId }).success).toBe(true);
  });

  test("a tool call event with prev_hash on the first link is rejected", () => {
    expect(aiToolCallRecordedPayloadSchema.safeParse({ run_id: uuid(), tool_call_id: uuid(), seq: 1, tool_id: "pqrs.list_open", risk_class: "read", hash, prev_hash: hash }).success).toBe(false);
  });

  test("a free-text or PII field is rejected (strict payloads)", () => {
    const base = { run_id: uuid(), from: "queued", to: "running", reason_code: null };
    expect(aiRunStateChangedPayloadSchema.safeParse({ ...base, message: "texto libre" }).success).toBe(false);
    expect(aiRunStateChangedPayloadSchema.safeParse({ ...base, email: "a@b.co" }).success).toBe(false);
    expect(aiApprovalDecidedPayloadSchema.safeParse({ approval_request_id: uuid(), run_id: uuid(), decision: "approved", decided_by_user_id: userId, name: "Ana" }).success).toBe(false);
  });

  test("an unknown state or decision is rejected", () => {
    expect(aiRunStateChangedPayloadSchema.safeParse({ run_id: uuid(), from: "queued", to: "done", reason_code: null }).success).toBe(false);
    expect(aiApprovalDecidedPayloadSchema.safeParse({ approval_request_id: uuid(), run_id: uuid(), decision: "maybe", decided_by_user_id: userId }).success).toBe(false);
  });

  test("the kill switch event target accepts a module code and rejects a free-text module", () => {
    const base = { kill_switch_id: uuid(), scope: "module", state: "active", actor_user_id: userId };
    expect(aiKillSwitchChangedPayloadSchema.safeParse({ ...base, target_id: "pqrs" }).success).toBe(true);
    expect(aiKillSwitchChangedPayloadSchema.safeParse({ ...base, target_id: "Pqrs Libre" }).success).toBe(false);
    expect(aiKillSwitchChangedPayloadSchema.safeParse({ ...base, scope: "tenant", target_id: uuid() }).success).toBe(true);
  });
});

describe("route inputs reject free fields and agent identity in the body", () => {
  const runBody = { mandate_id: uuid(), purpose_code: "cartera_recordatorio", module_code: "pqrs", idempotency_key: "key-0001" };

  test("createAiRunBodySchema takes only mandate_id, purpose_code, module_code and idempotency_key", () => {
    expect(createAiRunBodySchema.safeParse(runBody).success).toBe(true);
    expect(createAiRunBodySchema.safeParse({ ...runBody, prompt: "escribe una carta" }).success).toBe(false);
    expect(createAiRunBodySchema.safeParse({ ...runBody, agent_id: uuid() }).success).toBe(false);
    expect(createAiRunBodySchema.safeParse({ ...runBody, coproperty_id: uuid() }).success).toBe(false);
  });

  test("the run body must name the principal's mandate", () => {
    const principal = agentPrincipalSchema.parse({ agent_id: uuid(), mandate_id: runBody.mandate_id, coproperty_id: uuid() });
    expect(runBodyMatchesPrincipal(principal, createAiRunBodySchema.parse(runBody))).toBe(true);
    expect(runBodyMatchesPrincipal(principal, createAiRunBodySchema.parse({ ...runBody, mandate_id: uuid() }))).toBe(false);
  });

  test("agentPrincipalSchema is strict and needs all three ids", () => {
    const principal = { agent_id: uuid(), mandate_id: uuid(), coproperty_id: uuid() };
    expect(agentPrincipalSchema.safeParse(principal).success).toBe(true);
    expect(agentPrincipalSchema.safeParse({ ...principal, role: "admin" }).success).toBe(false);
    expect(agentPrincipalSchema.safeParse({ agent_id: uuid(), mandate_id: uuid() }).success).toBe(false);
  });

  test("recordToolCallBodySchema stores only hashes, not the input or the output", () => {
    const body = { tool_id: "pqrs.draft_reply", risk_class: "draft", input_hash: hash, output_hash: hash, idempotency_key: "key-0002" };
    expect(recordToolCallBodySchema.safeParse(body).success).toBe(true);
    expect(recordToolCallBodySchema.safeParse({ ...body, output_hash: undefined }).success).toBe(false);
    expect(recordToolCallBodySchema.safeParse({ ...body, input: { texto: "libre" } }).success).toBe(false);
    expect(recordToolCallBodySchema.safeParse({ ...body, risk_class: "delete" }).success).toBe(false);
  });

  test("requestApprovalBodySchema needs a tool call, an owner and a due date (T-8)", () => {
    const body = { tool_call_id: uuid(), reason_code: "value_over_limit", owner_user_id: userId, due_at: now };
    expect(requestApprovalBodySchema.safeParse(body).success).toBe(true);
    expect(requestApprovalBodySchema.safeParse({ ...body, tool_call_id: null }).success).toBe(false);
    expect(requestApprovalBodySchema.safeParse({ ...body, owner_user_id: undefined }).success).toBe(false);
    expect(requestApprovalBodySchema.safeParse({ ...body, due_at: undefined }).success).toBe(false);
    expect(requestApprovalBodySchema.safeParse({ ...body, reason_code: "Free text reason!" }).success).toBe(false);
  });

  test("approvalDecisionBodySchema accepts only approved or rejected", () => {
    expect(approvalDecisionBodySchema.safeParse({ decision: "approved" }).success).toBe(true);
    expect(approvalDecisionBodySchema.safeParse({ decision: "expired" }).success).toBe(false);
    expect(approvalDecisionBodySchema.safeParse({ decision: "approved", comment: "ok" }).success).toBe(false);
  });

  test("completeRunBodySchema takes cost in micro-USD, terminal outcomes only", () => {
    expect(completeRunBodySchema.safeParse({ status: "completed", cost_micro_usd: 1200, output_hash: hash }).success).toBe(true);
    expect(completeRunBodySchema.safeParse({ status: "completed", cost_micro: 1200, output_hash: hash }).success).toBe(false);
    expect(completeRunBodySchema.safeParse({ status: "paused", cost_micro_usd: 0, output_hash: null }).success).toBe(false);
    expect(completeRunBodySchema.safeParse({ status: "failed", cost_micro_usd: -1, output_hash: null }).success).toBe(false);
    expect(completeRunBodySchema.safeParse({ status: "failed", cost_micro_usd: 1.5, output_hash: null }).success).toBe(false);
  });

  test("engageKillSwitchBodySchema validates the target by scope", () => {
    const tenant = uuid();
    expect(engageKillSwitchBodySchema.safeParse({ scope: "global", target_id: null, reason_code: "incident_open" }).success).toBe(true);
    expect(engageKillSwitchBodySchema.safeParse({ scope: "global", target_id: tenant, reason_code: "incident_open" }).success).toBe(false);
    expect(engageKillSwitchBodySchema.safeParse({ scope: "tenant", target_id: null, reason_code: "incident_open" }).success).toBe(false);
    expect(engageKillSwitchBodySchema.safeParse({ scope: "tenant", target_id: tenant, reason_code: "incident_open" }).success).toBe(true);
    expect(engageKillSwitchBodySchema.safeParse({ scope: "module", target_id: "pqrs", reason_code: "incident_open" }).success).toBe(true);
    expect(engageKillSwitchBodySchema.safeParse({ scope: "module", target_id: "Pqrs Free Text", reason_code: "incident_open" }).success).toBe(false);
  });

  test("releaseKillSwitchBodySchema takes only the approval request id", () => {
    expect(releaseKillSwitchBodySchema.safeParse({ approval_request_id: uuid() }).success).toBe(true);
    expect(releaseKillSwitchBodySchema.safeParse({ approval_request_id: uuid(), reason: "ok" }).success).toBe(false);
  });
});

describe("entities", () => {
  test("agentMandateSchema has the mandate status and the agent employment status", () => {
    const mandate = {
      id: uuid(),
      agent_id: uuid(),
      coproperty_id: uuid(),
      modules: ["pqrs"],
      tools: ["pqrs.list_open"],
      value_limit_minor: 500000,
      status: "active",
      agent_employment_status: "active",
      country_code: "CO",
    };
    expect(agentMandateSchema.safeParse(mandate).success).toBe(true);
    expect(agentMandateSchema.safeParse({ ...mandate, status: "paused" }).success).toBe(false);
    expect(agentMandateSchema.safeParse({ ...mandate, agent_employment_status: "on_leave" }).success).toBe(false);
    expect(agentMandateSchema.safeParse({ ...mandate, country_code: "MX" }).success).toBe(false);
  });

  test("toolCallSchema requires output_hash and a null prev_hash only on seq 1", () => {
    const call = {
      id: uuid(),
      ai_run_id: uuid(),
      seq: 1,
      tool_id: "pqrs.list_open",
      risk_class: "read",
      input_hash: hash,
      output_hash: hash,
      prev_hash: null,
      hash,
      idempotency_key: "call-0000001",
      created_at: now,
    };
    expect(toolCallSchema.safeParse(call).success).toBe(true);
    expect(toolCallSchema.safeParse({ ...call, output_hash: undefined }).success).toBe(false);
    expect(toolCallSchema.safeParse({ ...call, hash: "not-a-hash" }).success).toBe(false);
    expect(toolCallSchema.safeParse({ ...call, seq: 2 }).success).toBe(false);
    expect(toolCallSchema.safeParse({ ...call, seq: 2, prev_hash: hash }).success).toBe(true);
  });

  test("approvalRequestSchema decided iff decided_by_user_id is set", () => {
    const request = {
      id: uuid(),
      coproperty_id: uuid(),
      purpose: "tool_call",
      ai_run_id: uuid(),
      tool_call_id: uuid(),
      requested_by_agent_id: uuid(),
      kill_switch_id: null,
      owner_user_id: userId,
      reason_code: "value_over_limit",
      status: "pending",
      due_at: now,
      decided_by_user_id: null,
      decided_at: null,
      consumed_by_tool_call_id: null,
      created_at: now,
    };
    expect(approvalRequestSchema.safeParse(request).success).toBe(true);
    expect(approvalRequestSchema.safeParse({ ...request, status: "approved" }).success).toBe(false);
    expect(approvalRequestSchema.safeParse({ ...request, status: "approved", decided_by_user_id: uuid(), decided_at: now }).success).toBe(true);
    expect(approvalRequestSchema.safeParse({ ...request, status: "pending", decided_by_user_id: userId, decided_at: now }).success).toBe(false);
  });

  test("killSwitchSchema: active has no release fields, released needs all three", () => {
    const ks = {
      id: uuid(),
      scope: "agent",
      target_id: uuid(),
      reason_code: "agente_pausado",
      state: "active",
      activated_by_user_id: userId,
      activated_at: now,
      released_by_user_id: null,
      released_at: null,
      release_approval_request_id: null,
    };
    expect(killSwitchSchema.safeParse(ks).success).toBe(true);
    expect(killSwitchSchema.safeParse({ ...ks, state: "released" }).success).toBe(false);
    const released = { ...ks, state: "released", released_by_user_id: userId, released_at: now, release_approval_request_id: uuid() };
    expect(killSwitchSchema.safeParse(released).success).toBe(true);
    expect(killSwitchSchema.safeParse({ ...released, release_approval_request_id: null }).success).toBe(false);
    expect(killSwitchSchema.safeParse({ ...ks, scope: "global" }).success).toBe(false);
    expect(killSwitchSchema.safeParse({ ...ks, state: "engaged" }).success).toBe(false);
    expect(killSwitchSchema.safeParse({ ...ks, reason: "texto" }).success).toBe(false);
  });
});
