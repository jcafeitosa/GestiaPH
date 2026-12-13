import { describe, expect, test } from "bun:test";
import type { AiRunStatus } from "@gestiaph/contracts/agent-os";
import {
  AiDomainError,
  RUN_TRANSITIONS,
  TERMINAL_RUN_STATUSES,
  assertCanDecideApproval,
  assertCanExecuteToolCall,
  assertCanPerform,
  assertCanStartRun,
  assertKillSwitchRelease,
  canKillSwitchTransition,
  canTransition,
  canonicalJson,
  nextToolCallHash,
  toolCallInputHash,
  verifyToolCallChain,
  type ToolCallChainRow,
  type ToolCallGuardInput,
} from "./state-machine.ts";

const ALL: AiRunStatus[] = [
  "queued",
  "running",
  "awaiting_approval",
  "paused",
  "completed",
  "failed",
  "cancelled",
  "killed",
];

const VALID: [AiRunStatus, AiRunStatus][] = [
  ["queued", "running"],
  ["queued", "cancelled"],
  ["queued", "killed"],
  ["running", "awaiting_approval"],
  ["awaiting_approval", "running"],
  ["running", "paused"],
  ["paused", "running"],
  ["running", "completed"],
  ["running", "failed"],
  ["running", "cancelled"],
  ["running", "killed"],
  ["awaiting_approval", "cancelled"],
  ["awaiting_approval", "killed"],
  ["paused", "cancelled"],
  ["paused", "killed"],
];

function expectCode(fn: () => void, code: string): void {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(AiDomainError);
  expect((caught as AiDomainError).code).toBe(code);
}

describe("AiRun state machine (M42 RN-10, AOS-02)", () => {
  test("every listed valid transition is allowed", () => {
    for (const [from, to] of VALID) expect(canTransition(from, to)).toBe(true);
  });

  test("every other pair is refused", () => {
    const validKeys = new Set(VALID.map(([f, t]) => `${f}>${t}`));
    for (const from of ALL) {
      for (const to of ALL) {
        const expected = validKeys.has(`${from}>${to}`);
        expect({ from, to, allowed: canTransition(from, to) }).toEqual({ from, to, allowed: expected });
      }
    }
  });

  test("terminal states are immutable: no outgoing transition", () => {
    expect([...TERMINAL_RUN_STATUSES].sort()).toEqual(["cancelled", "completed", "failed", "killed"]);
    for (const terminal of TERMINAL_RUN_STATUSES) {
      expect(RUN_TRANSITIONS[terminal]).toEqual([]);
      for (const to of ALL) expect(canTransition(terminal, to)).toBe(false);
    }
  });

  test("queued cannot pause or complete; awaiting_approval cannot pause", () => {
    expect(canTransition("queued", "paused")).toBe(false);
    expect(canTransition("queued", "completed")).toBe(false);
    expect(canTransition("awaiting_approval", "paused")).toBe(false);
  });
});

describe("KillSwitch state machine (RN-10): active = on, released = off", () => {
  test("only active -> released exists; a released switch is final", () => {
    expect(canKillSwitchTransition("active", "released")).toBe(true);
    expect(canKillSwitchTransition("released", "active")).toBe(false);
    expect(canKillSwitchTransition("active", "active")).toBe(false);
    expect(canKillSwitchTransition("released", "released")).toBe(false);
  });

  test("release requires a human and an approved ApprovalRequest", () => {
    const human = { kind: "user" as const, userId: crypto.randomUUID() };
    const agent = { kind: "agent" as const, agentId: crypto.randomUUID() };
    expect(() => assertKillSwitchRelease(human, { status: "approved" })).not.toThrow();
    expectCode(() => assertKillSwitchRelease(agent, { status: "approved" }), "human_only_action");
    expectCode(() => assertKillSwitchRelease(human, null), "approval_required");
    expectCode(() => assertKillSwitchRelease(human, { status: "expired" }), "approval_required");
    expectCode(() => assertKillSwitchRelease(human, { status: "pending" }), "approval_required");
  });
});

describe("tool execution guard", () => {
  const coproperty = crypto.randomUUID();
  const agent = crypto.randomUUID();
  const base = (): ToolCallGuardInput => ({
    run: { status: "running", coproperty_id: coproperty, agent_id: agent, module_code: "pqrs" },
    mandate: {
      coproperty_id: coproperty,
      agent_id: agent,
      modules: ["pqrs"],
      tools: ["pqrs.list_open"],
      status: "active",
      agent_employment_status: "active",
    },
    tool: { tool_id: "pqrs.list_open", human_only: false },
    killSwitches: [],
  });
  const codeOf = (fn: () => void) => {
    try {
      fn();
      return null;
    } catch (error) {
      return error instanceof AiDomainError ? error.code : "unexpected";
    }
  };

  test("allows a read inside the mandate while running", () => {
    expect(codeOf(() => assertCanExecuteToolCall(base()))).toBeNull();
  });

  test("a cancelled run executes no new ToolCall (AOS-02, T-2)", () => {
    const input = base();
    input.run.status = "cancelled";
    expect(codeOf(() => assertCanExecuteToolCall(input))).toBe("run_not_running");
  });

  test("tenant kill switch blocks its tenant only (RN-10, T-7)", () => {
    const sameTenant = { ...base(), killSwitches: [{ state: "active" as const, scope: "tenant" as const, target_id: coproperty }] };
    const otherTenant = { ...base(), killSwitches: [{ state: "active" as const, scope: "tenant" as const, target_id: crypto.randomUUID() }] };
    expect(codeOf(() => assertCanExecuteToolCall(sameTenant))).toBe("kill_switch_active");
    expect(codeOf(() => assertCanExecuteToolCall(otherTenant))).toBeNull();
  });

  test("global, module and agent kill switches cover their scope; released ones do not", () => {
    const global = { ...base(), killSwitches: [{ state: "active" as const, scope: "global" as const, target_id: null }] };
    const module = { ...base(), killSwitches: [{ state: "active" as const, scope: "module" as const, target_id: "pqrs" }] };
    const agentScope = { ...base(), killSwitches: [{ state: "active" as const, scope: "agent" as const, target_id: agent }] };
    const released = { ...base(), killSwitches: [{ state: "released" as const, scope: "global" as const, target_id: null }] };
    expect(codeOf(() => assertCanExecuteToolCall(global))).toBe("kill_switch_active");
    expect(codeOf(() => assertCanExecuteToolCall(module))).toBe("kill_switch_active");
    expect(codeOf(() => assertCanExecuteToolCall(agentScope))).toBe("kill_switch_active");
    expect(codeOf(() => assertCanExecuteToolCall(released))).toBeNull();
  });

  test("cross-tenant run is out of mandate (RN-4, T-4)", () => {
    const input = base();
    input.run.coproperty_id = crypto.randomUUID();
    expect(codeOf(() => assertCanExecuteToolCall(input))).toBe("mandate_out_of_scope");
  });

  test("module outside the mandate is out of scope", () => {
    const module = base();
    module.run.module_code = "cartera";
    expect(codeOf(() => assertCanExecuteToolCall(module))).toBe("mandate_out_of_scope");
  });

  test("a suspended or revoked mandate, or a suspended agent, blocks the run (RN-11)", () => {
    const suspendedMandate = base();
    suspendedMandate.mandate.status = "suspended";
    const revokedMandate = base();
    revokedMandate.mandate.status = "revoked";
    const suspendedAgent = base();
    suspendedAgent.mandate.agent_employment_status = "suspended";
    expect(codeOf(() => assertCanExecuteToolCall(suspendedMandate))).toBe("mandate_out_of_scope");
    expect(codeOf(() => assertCanExecuteToolCall(revokedMandate))).toBe("mandate_out_of_scope");
    expect(codeOf(() => assertCanExecuteToolCall(suspendedAgent))).toBe("mandate_out_of_scope");
  });

  test("tool not in mandate is refused", () => {
    const input = base();
    input.tool.tool_id = "pqrs.delete_all";
    expect(codeOf(() => assertCanExecuteToolCall(input))).toBe("tool_not_in_mandate");
  });

  test("HUMAN_ONLY tool is refused to the agent (RN-7, T-6)", () => {
    const input = base();
    input.mandate.tools = [...input.mandate.tools, "dian.certify"];
    input.tool = { tool_id: "dian.certify", human_only: true };
    expect(codeOf(() => assertCanExecuteToolCall(input))).toBe("human_only_action");
  });
});

describe("segregation, human-only actions and quota", () => {
  test("an agent cannot decide an approval (RN-9, T-9)", () => {
    expectCode(() => assertCanDecideApproval({ kind: "agent", agentId: crypto.randomUUID() }), "segregation_of_duties");
    expect(() => assertCanDecideApproval({ kind: "user", userId: crypto.randomUUID() })).not.toThrow();
  });

  test("assertCanPerform refuses human-only actions to agents only", () => {
    const agent = { kind: "agent" as const, agentId: crypto.randomUUID() };
    const user = { kind: "user" as const, userId: crypto.randomUUID() };
    expectCode(() => assertCanPerform(agent, true), "human_only_action");
    expect(() => assertCanPerform(user, true)).not.toThrow();
    expect(() => assertCanPerform(agent, false)).not.toThrow();
  });

  test("a run starts only while under the parallel limit (RN-15, T-10)", () => {
    expect(() => assertCanStartRun({ activeRuns: 1, maxParallelRuns: 2 })).not.toThrow();
    expectCode(() => assertCanStartRun({ activeRuns: 2, maxParallelRuns: 2 }), "ai_quota_exceeded");
  });
});

describe("ToolCall hash chain (append-only, M53 RN-16)", () => {
  const RUN = crypto.randomUUID();
  const calls = [
    { tool_id: "pqrs.list_open", risk_class: "read", input: { tool: "pqrs.list_open", page: 1 }, output: { n: 3 } },
    { tool_id: "pqrs.draft_reply", risk_class: "draft", input: { id: "a1" }, output: { draft: "h" } },
    { tool_id: "pqrs.list_open", risk_class: "read", input: { done: true }, output: { n: 0 } },
  ];

  function buildChain(): ToolCallChainRow[] {
    const rows: ToolCallChainRow[] = [];
    let prev: string | null = null;
    calls.forEach((call, i) => {
      const link = {
        ai_run_id: RUN,
        seq: i + 1,
        tool_id: call.tool_id,
        risk_class: call.risk_class,
        input_hash: toolCallInputHash(call.input),
        output_hash: toolCallInputHash(call.output),
        prev_hash: prev,
      };
      const hash = nextToolCallHash(link);
      rows.push({ ...link, hash });
      prev = hash;
    });
    return rows;
  }

  test("canonicalJson is key-order independent and deterministic", () => {
    expect(canonicalJson({ b: 2, a: { d: 1, c: [3, "x"] } })).toBe('{"a":{"c":[3,"x"],"d":1},"b":2}');
  });

  test("canonicalJson rejects values without a JSON form", () => {
    expect(() => canonicalJson({ a: undefined })).toThrow(TypeError);
    expect(() => canonicalJson(Number.NaN)).toThrow(TypeError);
    expect(() => canonicalJson(new Date(0))).toThrow(TypeError);
  });

  test("nextToolCallHash ignores key order and extra keys, and covers every link field", () => {
    const link = { ai_run_id: RUN, seq: 1, tool_id: "pqrs.list_open", risk_class: "read", input_hash: "a".repeat(64), output_hash: "b".repeat(64), prev_hash: null };
    const reordered = { prev_hash: null, output_hash: "b".repeat(64), input_hash: "a".repeat(64), risk_class: "read", tool_id: "pqrs.list_open", seq: 1, ai_run_id: RUN, unrelated: 1 };
    expect(nextToolCallHash(reordered)).toBe(nextToolCallHash(link));
  });

  test("a genesis link has prev_hash null; a valid chain verifies", () => {
    const chain = buildChain();
    expect(chain[0]!.prev_hash).toBeNull();
    expect(chain[1]!.prev_hash).toBe(chain[0]!.hash);
    expect(verifyToolCallChain(chain)).toEqual({ ok: true });
  });

  test("a first link with a non-null prev_hash is refused (genesis)", () => {
    const chain = buildChain();
    chain[0] = { ...chain[0]!, prev_hash: "a".repeat(64) };
    expect(verifyToolCallChain(chain)).toEqual({ ok: false, index: 0, reason: "genesis_mismatch" });
  });

  test("a first link that is not seq 1 is refused (genesis)", () => {
    const chain = buildChain().slice(1);
    expect(verifyToolCallChain(chain)).toEqual({ ok: false, index: 0, reason: "genesis_mismatch" });
  });

  test("editing an input hash is detected at that entry", () => {
    const chain = buildChain();
    chain[1] = { ...chain[1]!, input_hash: toolCallInputHash({ id: "forged" }) };
    expect(verifyToolCallChain(chain)).toEqual({ ok: false, index: 1, reason: "hash_mismatch" });
  });

  test("altering tool_id, risk_class, output_hash or ai_run_id is detected", () => {
    const fields: Array<Partial<ToolCallChainRow>> = [
      { tool_id: "pqrs.delete_all" },
      { risk_class: "write" },
      { output_hash: "c".repeat(64) },
      { ai_run_id: crypto.randomUUID() },
    ];
    for (const change of fields) {
      const chain = buildChain();
      chain[1] = { ...chain[1]!, ...change };
      const result = verifyToolCallChain(chain);
      expect(result.ok).toBe(false);
    }
  });

  test("a recomputed entry still breaks the next link", () => {
    const chain = buildChain();
    const forged = { ...chain[1]!, input_hash: toolCallInputHash({ id: "forged" }) };
    chain[1] = { ...forged, hash: nextToolCallHash(forged) };
    expect(verifyToolCallChain(chain)).toEqual({ ok: false, index: 2, reason: "prev_hash_mismatch" });
  });

  test("deleting a middle entry is detected as a sequence gap", () => {
    const chain = buildChain();
    chain.splice(1, 1);
    expect(verifyToolCallChain(chain)).toEqual({ ok: false, index: 1, reason: "seq_gap" });
  });

  test("a link from another run is detected", () => {
    const chain = buildChain();
    chain[1] = { ...chain[1]!, ai_run_id: crypto.randomUUID() };
    expect(verifyToolCallChain(chain)).toEqual({ ok: false, index: 1, reason: "run_mismatch" });
  });
});
