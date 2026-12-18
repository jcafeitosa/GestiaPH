import { describe, expect, test } from "bun:test";
import { toBridgeMessage, type BridgeMessage } from "./bridge.ts";
import { organizationStreamName } from "./permissions.ts";
import { buildAgentSubject } from "./subjects.ts";
import {
  createNatsAgentBusTransport,
  NatsAgentBusTransport,
  NatsSubjectNotAllowedError,
  NatsTransportClosedError,
  NatsTransportError,
  NatsTransportTimeoutError,
  type TransportConsumerPort,
  type TransportMessagePort,
  type TransportPort,
} from "./transport.ts";

const ORG = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_OTHER = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";
const STREAM = organizationStreamName(ORG);
const SECRET = "s3cr3tpass";

class FakeMessage implements TransportMessagePort {
  ackCalls = 0;
  nakCalls = 0;
  ackError: Error | null = null;
  ackHang = false;

  constructor(
    readonly subject: string,
    readonly data: Uint8Array,
    readonly ackSubject?: string,
  ) {}

  async ack(): Promise<void> {
    this.ackCalls += 1;
    if (this.ackHang) return Promise.withResolvers<void>().promise;
    if (this.ackError) throw this.ackError;
  }

  async nak(): Promise<void> {
    this.nakCalls += 1;
  }
}

interface PublishedCall {
  subject: string;
  data: Uint8Array;
}

class FakePort implements TransportPort {
  readonly published: PublishedCall[] = [];
  readonly consumerCalls: { stream: string; consumer: string }[] = [];
  closeCalls = 0;
  publishError: Error | null = null;
  publishHang = false;
  messages: FakeMessage[] = [];

  async publish(subject: string, data: Uint8Array): Promise<void> {
    this.published.push({ subject, data: new Uint8Array(data) });
    if (this.publishHang) return Promise.withResolvers<void>().promise;
    if (this.publishError) throw this.publishError;
  }

  async consumer(stream: string, consumer: string): Promise<TransportConsumerPort> {
    this.consumerCalls.push({ stream, consumer });
    return {
      next: async () => this.messages.shift() ?? null,
    };
  }

  async close(): Promise<void> {
    this.closeCalls += 1;
  }
}

function makeTransport(port: TransportPort, secrets: readonly string[] = []): NatsAgentBusTransport {
  return new NatsAgentBusTransport(port, {
    organizationId: ORG,
    consumers: ["platform"],
    publishTimeoutMs: 50,
    receiveTimeoutMs: 500,
    ackTimeoutMs: 50,
    closeTimeoutMs: 50,
    secrets,
  });
}

async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

function sessionStartedMessage(): BridgeMessage {
  return toBridgeMessage(ORG, {
    event: "session.started",
    agentId: "agent-42",
    occurredAt: "2026-12-11T10:00:00.000Z",
    data: { sessionId: "s-1" },
  });
}

function envelopeBytes(): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(sessionStartedMessage().payload));
}

describe("publish", () => {
  test("sends JSON bytes to the event subject", async () => {
    const port = new FakePort();
    const transport = makeTransport(port);
    const message = sessionStartedMessage();
    await transport.publish(message);
    expect(port.published).toHaveLength(1);
    expect(port.published[0]?.subject).toBe(buildAgentSubject(ORG, "session.started"));
    expect(JSON.parse(new TextDecoder().decode(port.published[0]?.data ?? new Uint8Array()))).toEqual(message.payload);
  });

  test("refuses another organization subject before touching the network", async () => {
    const port = new FakePort();
    const transport = makeTransport(port);
    const foreign: BridgeMessage = {
      subject: buildAgentSubject(ORG_OTHER, "session.started"),
      payload: sessionStartedMessage().payload,
    };
    const error = await caught(transport.publish(foreign));
    expect(error).toBeInstanceOf(NatsSubjectNotAllowedError);
    expect(port.published).toHaveLength(0);
  });

  test("times out a hanging publish with a typed timeout error", async () => {
    const port = new FakePort();
    port.publishHang = true;
    const transport = makeTransport(port);
    const error = await caught(transport.publish(sessionStartedMessage()));
    expect(error).toBeInstanceOf(NatsTransportTimeoutError);
    expect((error as NatsTransportTimeoutError).operation).toBe("publish");
  });

  test("wraps client failures without leaking credentials", async () => {
    const port = new FakePort();
    port.publishError = new Error(`dial failed pass=${SECRET} token=tok-123 nats://agent:${SECRET}@127.0.0.1:4222`);
    const transport = makeTransport(port, [SECRET, "tok-123"]);
    const error = await caught(transport.publish(sessionStartedMessage()));
    expect(error).toBeInstanceOf(NatsTransportError);
    const message = (error as Error).message;
    expect(message).not.toContain(SECRET);
    expect(message).not.toContain("tok-123");
    expect(message).toContain("[redacted]");
  });
});

describe("receive", () => {
  test("decodes the envelope and acks exactly once", async () => {
    const port = new FakePort();
    const subject = buildAgentSubject(ORG, "session.started");
    const msg = new FakeMessage(subject, envelopeBytes(), `$JS.ACK.${STREAM}.platform.1.1.1.123.0`);
    port.messages.push(msg);
    const transport = makeTransport(port);
    const received = await transport.receive("platform", { expiresMs: 100 });
    expect(received?.envelope).toEqual(sessionStartedMessage().payload);
    expect(received?.subject).toBe(subject);
    await received?.ack();
    await received?.ack();
    expect(msg.ackCalls).toBe(1);
    expect(port.consumerCalls).toEqual([{ stream: STREAM, consumer: "platform" }]);
  });

  test("refuses an undeclared consumer before touching the network", async () => {
    const port = new FakePort();
    const transport = makeTransport(port);
    const error = await caught(transport.receive("desktop", { expiresMs: 100 }));
    expect(error).toBeInstanceOf(NatsSubjectNotAllowedError);
    expect(port.consumerCalls).toHaveLength(0);
  });

  test("refuses to ack through another consumer ack subject", async () => {
    const port = new FakePort();
    const msg = new FakeMessage(
      buildAgentSubject(ORG, "session.started"),
      envelopeBytes(),
      `$JS.ACK.${STREAM}.desktop.1.1.1.123.0`,
    );
    port.messages.push(msg);
    const transport = makeTransport(port);
    const received = await transport.receive("platform", { expiresMs: 100 });
    const error = await caught(received?.ack() ?? Promise.resolve());
    expect(error).toBeInstanceOf(NatsSubjectNotAllowedError);
    expect(msg.ackCalls).toBe(0);
  });

  test("naks and rejects a malformed payload without acking", async () => {
    const port = new FakePort();
    const msg = new FakeMessage(buildAgentSubject(ORG, "session.started"), new TextEncoder().encode("not json"));
    port.messages.push(msg);
    const transport = makeTransport(port);
    const error = await caught(transport.receive("platform", { expiresMs: 100 }));
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("InvalidInboundMessageError");
    expect(msg.nakCalls).toBe(1);
    expect(msg.ackCalls).toBe(0);
  });

  test("returns null when the consumer window is empty", async () => {
    const port = new FakePort();
    const transport = makeTransport(port);
    expect(await transport.receive("platform", { expiresMs: 100 })).toBeNull();
  });
});

describe("close", () => {
  test("is idempotent and blocks later publish and receive", async () => {
    const port = new FakePort();
    const transport = makeTransport(port);
    await transport.close();
    await transport.close();
    expect(port.closeCalls).toBe(1);
    expect(await caught(transport.publish(sessionStartedMessage()))).toBeInstanceOf(NatsTransportClosedError);
    expect(await caught(transport.receive("platform"))).toBeInstanceOf(NatsTransportClosedError);
  });
});

describe("createNatsAgentBusTransport", () => {
  // The real 30ms timeout is the behaviour under test: the transport runs on
  // its own clock, so fake timers would freeze the unit being exercised.
  test("times out a hanging connect and closes a late-arriving port", async () => {
    const latePort = new FakePort();
    const late = Promise.withResolvers<TransportPort>();
    const closed = Promise.withResolvers<void>();
    const originalClose = latePort.close.bind(latePort);
    latePort.close = async () => {
      await originalClose();
      closed.resolve();
    };
    const error = await caught(
      createNatsAgentBusTransport(
        {
          organizationId: ORG,
          servers: "nats://127.0.0.1:4222",
          consumers: ["platform"],
          connectTimeoutMs: 30,
        },
        () => late.promise,
      ),
    );
    expect(error).toBeInstanceOf(NatsTransportTimeoutError);
    expect((error as NatsTransportTimeoutError).operation).toBe("connect");
    late.resolve(latePort);
    await closed.promise;
    expect(latePort.closeCalls).toBe(1);
  });

  test("scrubs credentials from connect failures and server urls", async () => {
    const error = await caught(
      createNatsAgentBusTransport(
        {
          organizationId: ORG,
          servers: [`nats://agent:${SECRET}@127.0.0.1:4222`],
          password: SECRET,
          connectTimeoutMs: 500,
        },
        async () => {
          throw new Error(`connect failed nats://agent:${SECRET}@127.0.0.1:4222 pass=${SECRET}`);
        },
      ),
    );
    expect(error).toBeInstanceOf(NatsTransportError);
    const message = (error as Error).message;
    expect(message).not.toContain(SECRET);
    expect(message).not.toContain("agent:");
    expect(message).toContain("[redacted]");
  });

  test("passes split servers and org scope to the connect function", async () => {
    const port = new FakePort();
    let seenServers: readonly string[] = [];
    let seenOrg = "";
    const transport = await createNatsAgentBusTransport(
      {
        organizationId: ORG,
        servers: "nats://127.0.0.1:4222",
        consumers: ["platform"],
        connectTimeoutMs: 500,
      },
      async (options) => {
        seenServers = options.servers;
        seenOrg = options.organizationId;
        return port;
      },
    );
    expect(seenOrg).toBe(ORG);
    expect(seenServers).toEqual(["nats://127.0.0.1:4222"]);
    await transport.publish(sessionStartedMessage());
    expect(port.published).toHaveLength(1);
    await transport.close();
    expect(port.closeCalls).toBe(1);
  });
});
