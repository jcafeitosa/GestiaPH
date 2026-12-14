import { describe, expect, test } from "bun:test";
import {
  assertToolCallApproved,
  buildToolApprovalPolicy,
  evaluateToolCall,
  parseToolCallData,
  runWithToolApproval,
  ToolApprovalRequiredError,
  ToolCallDeniedError,
  type ToolApprovalGrant,
} from "./approval-policy.ts";
import { publishAgentEvent, type AgentBusTransport, type BridgeMessage } from "../nats/bridge.ts";

const ORG_A = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_B = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";

const policy = buildToolApprovalPolicy({
  organizationId: ORG_A,
  allowedTools: ["calendar.list", "gestiaph_browser.snapshot"],
  requireApprovalTools: ["message.send"],
  deniedTools: ["shell.exec"],
});

const NOW = Date.parse("2026-12-14T10:00:00.000Z");

function grant(overrides: Partial<ToolApprovalGrant> = {}): ToolApprovalGrant {
  return {
    decisionId: "approval-1",
    approverId: "user-1",
    tool: "message.send",
    effect: "write",
    expiresAt: "2026-12-14T10:05:00.000Z",
    ...overrides,
  };
}

describe("buildToolApprovalPolicy", () => {
  test("descriptor is frozen and deny-oriented by default", () => {
    expect(policy.defaultAction).toBe("require_approval");
    expect(policy.organizationId).toBe(ORG_A);
    expect(Object.isFrozen(policy)).toBe(true);
    expect(Object.isFrozen(policy.allowedTools)).toBe(true);
  });

  test("rejects unsafe organization ids and wildcard tool names", () => {
    expect(() => buildToolApprovalPolicy({ organizationId: "*" })).toThrow();
    expect(() => buildToolApprovalPolicy({ organizationId: ORG_A, allowedTools: ["*"] })).toThrow();
    expect(() => buildToolApprovalPolicy({ organizationId: ORG_A, allowedTools: ["a b"] })).toThrow();
    expect(() => buildToolApprovalPolicy({ organizationId: ORG_A, deniedTools: ["../exec"] })).toThrow();
  });
});

describe("evaluateToolCall", () => {
  test("allowlisted read tool is allowed", () => {
    expect(evaluateToolCall(policy, { tool: "calendar.list", effect: "read" })).toMatchObject({
      outcome: "allow",
      reason: "allowed_read",
    });
  });

  test("unknown tool is never auto-allowed, even for a read", () => {
    expect(evaluateToolCall(policy, { tool: "admin.delete_all", effect: "read" })).toMatchObject({
      outcome: "require_approval",
      reason: "tool_not_allowlisted",
    });
  });

  test("write and external effects require approval even for allowlisted tools", () => {
    expect(evaluateToolCall(policy, { tool: "calendar.list", effect: "write" }).outcome).toBe(
      "require_approval",
    );
    expect(evaluateToolCall(policy, { tool: "calendar.list", effect: "external" }).outcome).toBe(
      "require_approval",
    );
    expect(evaluateToolCall(policy, { tool: "calendar.list" })).toMatchObject({
      outcome: "require_approval",
      reason: "effect_requires_approval",
    });
  });

  test("destructive effect requires approval even when the tool is allowlisted", () => {
    expect(evaluateToolCall(policy, { tool: "calendar.list", effect: "destructive" })).toMatchObject({
      outcome: "require_approval",
      reason: "destructive_requires_approval",
    });
  });

  test("tool listed as requiring approval does so for any effect", () => {
    expect(evaluateToolCall(policy, { tool: "message.send", effect: "read" })).toMatchObject({
      outcome: "require_approval",
      reason: "tool_requires_approval",
    });
  });

  test("denied tool is denied outright", () => {
    expect(evaluateToolCall(policy, { tool: "shell.exec", effect: "read" })).toMatchObject({
      outcome: "deny",
      reason: "tool_denied",
    });
  });

  test("malformed tool or effect fails closed as deny", () => {
    for (const call of [
      {},
      { tool: "" },
      { tool: "*" },
      { tool: "a b" },
      { tool: 42 },
      { tool: "calendar.list", effect: "whatever" },
    ]) {
      expect(evaluateToolCall(policy, call).outcome).toBe("deny");
    }
  });

  test("deny wins over allow when a tool is in both lists", () => {
    const conflicted = buildToolApprovalPolicy({
      organizationId: ORG_A,
      allowedTools: ["shell.exec"],
      deniedTools: ["shell.exec"],
    });
    expect(evaluateToolCall(conflicted, { tool: "shell.exec", effect: "read" }).outcome).toBe("deny");
  });
});

describe("assertToolCallApproved and runWithToolApproval", () => {
  test("allowed read runs the tool exactly once", async () => {
    let calls = 0;
    const result = await runWithToolApproval(
      policy,
      { tool: "calendar.list", effect: "read" },
      undefined,
      async () => {
        calls += 1;
        return "done";
      },
      NOW,
    );
    expect(result).toBe("done");
    expect(calls).toBe(1);
  });

  test("unapproved write never invokes the tool", async () => {
    let calls = 0;
    await expect(
      runWithToolApproval(
        policy,
        { tool: "message.send", effect: "write" },
        undefined,
        async () => {
          calls += 1;
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(ToolApprovalRequiredError);
    expect(calls).toBe(0);
  });

  test("a valid host grant for the exact tool and effect allows the call", async () => {
    let calls = 0;
    const result = await runWithToolApproval(
      policy,
      { tool: "message.send", effect: "write" },
      grant(),
      async () => {
        calls += 1;
        return "sent";
      },
      NOW,
    );
    expect(result).toBe("sent");
    expect(calls).toBe(1);
  });

  test("mismatched, approver-less and expired grants do not approve", async () => {
    let calls = 0;
    const execute = async () => {
      calls += 1;
    };
    const call = { tool: "message.send", effect: "write" };
    await expect(runWithToolApproval(policy, call, grant({ tool: "calendar.list" }), execute, NOW)).rejects.toBeInstanceOf(
      ToolApprovalRequiredError,
    );
    await expect(runWithToolApproval(policy, call, grant({ approverId: "" }), execute, NOW)).rejects.toBeInstanceOf(
      ToolApprovalRequiredError,
    );
    await expect(
      runWithToolApproval(policy, call, grant({ expiresAt: "2026-12-14T09:00:00.000Z" }), execute, NOW),
    ).rejects.toBeInstanceOf(ToolApprovalRequiredError);
    expect(calls).toBe(0);
  });

  test("a grant never overrides an explicit deny", () => {
    expect(() =>
      assertToolCallApproved(
        policy,
        { tool: "shell.exec", effect: "write" },
        grant({ tool: "shell.exec", effect: "write" }),
        NOW,
      ),
    ).toThrow(ToolCallDeniedError);
  });

  test("a policy for another organization never approves here", () => {
    expect(() =>
      assertToolCallApproved(policy, { tool: "calendar.list", effect: "read" }, undefined, NOW, ORG_B),
    ).toThrow(ToolCallDeniedError);
  });

  test("rejection messages carry only the fixed reason, never caller text", () => {
    try {
      assertToolCallApproved(policy, { tool: "admin.delete_all now", effect: "read" }, undefined, NOW);
      throw new Error("expected rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(ToolCallDeniedError);
      expect(error instanceof Error ? error.message : "").not.toContain("admin.delete_all now");
    }
  });
});

describe("parseToolCallData", () => {
  test("accepts an exact tool and known effect only", () => {
    expect(parseToolCallData({ tool: "message.send", effect: "write" })).toEqual({
      tool: "message.send",
      effect: "write",
    });
    expect(parseToolCallData({ tool: "message.send" })).toBeNull();
    expect(parseToolCallData({ effect: "write" })).toBeNull();
    expect(parseToolCallData({ tool: "*", effect: "write" })).toBeNull();
  });
});

class FakeTransport implements AgentBusTransport {
  readonly published: BridgeMessage[] = [];

  async publish(message: BridgeMessage): Promise<void> {
    this.published.push(message);
  }
}

const toolEvent = {
  event: "tool.requested" as const,
  agentId: "agent-42",
  occurredAt: "2026-12-14T10:00:00.000Z",
  data: { tool: "calendar.list", effect: "read" },
};

describe("tool.requested through the bridge publish path", () => {
  test("without a host policy the bridge refuses and publishes nothing", async () => {
    const transport = new FakeTransport();
    await expect(publishAgentEvent(transport, ORG_A, toolEvent)).rejects.toBeInstanceOf(
      ToolApprovalRequiredError,
    );
    expect(transport.published).toHaveLength(0);
  });

  test("with an allowlisted read the bridge publishes once", async () => {
    const transport = new FakeTransport();
    const message = await publishAgentEvent(transport, ORG_A, toolEvent, { toolApprovalPolicy: policy });
    expect(transport.published).toHaveLength(1);
    expect(message.subject).toBe(transport.published[0]?.subject);
  });

  test("a write needs a grant at the bridge, not only a policy", async () => {
    const transport = new FakeTransport();
    const writeEvent = { ...toolEvent, data: { tool: "message.send", effect: "write" } };
    await expect(
      publishAgentEvent(transport, ORG_A, writeEvent, { toolApprovalPolicy: policy }),
    ).rejects.toBeInstanceOf(ToolApprovalRequiredError);
    expect(transport.published).toHaveLength(0);

    await publishAgentEvent(transport, ORG_A, writeEvent, {
      toolApprovalPolicy: policy,
      toolApprovalGrant: grant(),
      nowMs: NOW,
    });
    expect(transport.published).toHaveLength(1);
  });

  test("a policy built for another organization publishes nothing", async () => {
    const transport = new FakeTransport();
    const otherPolicy = buildToolApprovalPolicy({ organizationId: ORG_B, allowedTools: ["calendar.list"] });
    await expect(
      publishAgentEvent(transport, ORG_A, toolEvent, { toolApprovalPolicy: otherPolicy }),
    ).rejects.toBeInstanceOf(ToolCallDeniedError);
    expect(transport.published).toHaveLength(0);
  });

  test("non-tool events keep flowing without a policy", async () => {
    const transport = new FakeTransport();
    await publishAgentEvent(transport, ORG_A, {
      event: "message.created",
      agentId: "agent-42",
      occurredAt: "2026-12-14T10:00:00.000Z",
      data: { text: "hola" },
    });
    expect(transport.published).toHaveLength(1);
  });
});
