import { describe, expect, test } from "bun:test";
import {
  InvalidRuntimeEventError,
  publishAgentEvent,
  toBridgeMessage,
  type AgentBusTransport,
  type AgentRuntimeEvent,
  type BridgeMessage,
} from "./bridge.ts";
import { UnsafeSubjectTokenError } from "./subjects.ts";

const ORG_A = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_B = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";

const event: AgentRuntimeEvent = {
  event: "message.created",
  agentId: "agent-42",
  occurredAt: "2026-12-11T10:00:00.000Z",
  data: { messageId: "m-1", text: "hola" },
};

/** Fake transport: records what would have been published, never touches a network. */
class FakeTransport implements AgentBusTransport {
  readonly published: BridgeMessage[] = [];
  failWith: Error | null = null;

  async publish(message: BridgeMessage): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.published.push(message);
  }
}

describe("toBridgeMessage", () => {
  test("maps an event to subject and envelope for the given organization", () => {
    const message = toBridgeMessage(ORG_A, event);
    expect(message.subject).toBe(`org.${ORG_A}.agents.message.created`);
    expect(message.payload).toEqual({
      organizationId: ORG_A,
      event: "message.created",
      agentId: "agent-42",
      occurredAt: "2026-12-11T10:00:00.000Z",
      data: { messageId: "m-1", text: "hola" },
    });
  });

  test("the envelope organization always matches the subject organization", () => {
    const message = toBridgeMessage(ORG_B, event);
    expect(message.subject.split(".")[1]).toBe(message.payload.organizationId);
  });

  test("the same event sent for two organizations yields two different subjects", () => {
    const a = toBridgeMessage(ORG_A, event);
    const b = toBridgeMessage(ORG_B, event);
    expect(a.subject).not.toBe(b.subject);
    expect(a.payload.organizationId).not.toBe(b.payload.organizationId);
  });

  test("rejects unsafe organization ids before building anything", () => {
    expect(() => toBridgeMessage("*", event)).toThrow(UnsafeSubjectTokenError);
    expect(() => toBridgeMessage("a.agents.>", event)).toThrow(UnsafeSubjectTokenError);
  });

  test("rejects an event with an empty agent id", () => {
    expect(() => toBridgeMessage(ORG_A, { ...event, agentId: "" })).toThrow(InvalidRuntimeEventError);
  });

  test("rejects a timestamp that is not ISO 8601", () => {
    expect(() => toBridgeMessage(ORG_A, { ...event, occurredAt: "ontem" })).toThrow(InvalidRuntimeEventError);
  });

  test("rejects data that is not a plain object", () => {
    expect(() => toBridgeMessage(ORG_A, { ...event, data: [] as never })).toThrow(InvalidRuntimeEventError);
    expect(() => toBridgeMessage(ORG_A, { ...event, data: null as never })).toThrow(InvalidRuntimeEventError);
  });

  test("is pure: the same input returns equal output and does not mutate the event", () => {
    const snapshot = structuredClone(event);
    const first = toBridgeMessage(ORG_A, event);
    const second = toBridgeMessage(ORG_A, event);
    expect(first).toEqual(second);
    expect(event).toEqual(snapshot);
  });
});

describe("publishAgentEvent", () => {
  test("publishes the mapped message through the transport interface", async () => {
    const transport = new FakeTransport();
    const message = await publishAgentEvent(transport, ORG_A, event);
    expect(transport.published).toEqual([message]);
    expect(transport.published[0]?.subject).toBe(`org.${ORG_A}.agents.message.created`);
  });

  test("does not publish when the mapping is rejected", async () => {
    const transport = new FakeTransport();
    await expect(publishAgentEvent(transport, "org.*", event)).rejects.toBeInstanceOf(UnsafeSubjectTokenError);
    expect(transport.published).toEqual([]);
  });

  test("propagates transport failures", async () => {
    const transport = new FakeTransport();
    transport.failWith = new Error("bus unavailable");
    await expect(publishAgentEvent(transport, ORG_A, event)).rejects.toThrow("bus unavailable");
  });
});
