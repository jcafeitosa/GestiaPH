// M42 spec scenarios that run without HTTP routes (T-1, T-3, T-8, T-10). T-5 and T-11 run against Postgres in
// tenant/agent-os-tenant-isolation.test.ts.
import { describe, expect, test } from "bun:test";
import { requestApprovalBodySchema } from "@gestiaph/contracts/agent-os";
import { tenantErrors } from "../../tenant/errors.ts";
import {
  AiDomainError,
  assertCanApplyDraft,
  assertCanExecuteToolCall,
  assertCanStartRun,
  type ToolCallGuardInput,
} from "./state-machine.ts";

const coproperty = crypto.randomUUID();
const agentId = crypto.randomUUID();

function readInput(): ToolCallGuardInput {
  return {
    run: { status: "running", coproperty_id: coproperty, agent_id: agentId, module_code: "pqrs" },
    mandate: {
      coproperty_id: coproperty,
      agent_id: agentId,
      modules: ["pqrs"],
      tools: ["pqrs.list_open"],
      status: "active",
      agent_employment_status: "active",
    },
    tool: { tool_id: "pqrs.list_open", human_only: false },
    killSwitches: [],
  };
}

function codeOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (error) {
    return error instanceof AiDomainError ? error.code : "unexpected";
  }
}

describe("T-1 (US-1, RN-3): the agent reads tenant data only with the rights of its role", () => {
  test("a read inside the mandate runs", () => {
    expect(codeOf(() => assertCanExecuteToolCall(readInput()))).toBeNull();
  });

  test("a read the role does not hold is refused with 403", () => {
    const input = readInput();
    input.tool.tool_id = "cartera.read_all";
    expect(codeOf(() => assertCanExecuteToolCall(input))).toBe("tool_not_in_mandate");
    expect(tenantErrors.toolNotInMandate.status).toBe(403);
  });
});

describe("T-3 (US-3, RN-6): a draft is not applied without the human confirmation", () => {
  test("an agent cannot apply a draft", () => {
    expect(codeOf(() => assertCanApplyDraft({ kind: "agent", agentId }, true))).toBe("human_only_action");
  });

  test("a human without Confirmar cannot apply it; with Confirmar it can", () => {
    const human = { kind: "user" as const, userId: "u_01JABCDEF" };
    expect(codeOf(() => assertCanApplyDraft(human, false))).toBe("approval_required");
    expect(codeOf(() => assertCanApplyDraft(human, true))).toBeNull();
  });
});

describe("T-8 (US-4, RN-8): an escalation opens an ApprovalRequest with an owner and a due date", () => {
  const base = {
    tool_call_id: crypto.randomUUID(),
    reason_code: "value_over_limit",
    owner_user_id: "u_01JABCDEF",
    due_at: "2026-12-11T12:00:00-05:00",
  };

  test("owner and due_at are required", () => {
    expect(requestApprovalBodySchema.safeParse(base).success).toBe(true);
    expect(requestApprovalBodySchema.safeParse({ ...base, owner_user_id: undefined }).success).toBe(false);
    expect(requestApprovalBodySchema.safeParse({ ...base, due_at: undefined }).success).toBe(false);
  });
});

describe("T-10 (RN-15): the plan's parallel run limit gives 429 ai_quota_exceeded", () => {
  test("below the limit a run starts; at the limit it is refused", () => {
    expect(codeOf(() => assertCanStartRun({ activeRuns: 0, maxParallelRuns: 1 }))).toBeNull();
    expect(codeOf(() => assertCanStartRun({ activeRuns: 1, maxParallelRuns: 1 }))).toBe("ai_quota_exceeded");
  });

  test("the error key is in tenantErrors with status 429", () => {
    expect(tenantErrors.aiQuotaExceeded).toEqual({
      code: "ai_quota_exceeded",
      message: expect.any(String),
      status: 429,
    });
  });
});
