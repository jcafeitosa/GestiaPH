/**
 * Real-broker proof for the NATS transport. Skipped unless
 * GESTIAPH_TEST_NATS_URL points at a reachable nats-server with JetStream,
 * so CI without a broker stays green. The harness connection plays the
 * platform provisioner (create stream and durable consumer); the transport
 * under test only publishes, pulls and acks.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { AckPolicy, DeliverPolicy, RetentionPolicy, StorageType, jetstreamManager } from "@nats-io/jetstream";
import { connect } from "@nats-io/transport-node";
import { publishAgentEvent } from "./bridge.ts";
import { organizationStreamName } from "./permissions.ts";
import {
  createNatsAgentBusTransport,
  NatsSubjectNotAllowedError,
  type NatsAgentBusTransport,
} from "./transport.ts";

const NATS_URL = process.env.GESTIAPH_TEST_NATS_URL;
const ORG = "integrationorg1";
const STREAM = organizationStreamName(ORG);
const describeReal = NATS_URL ? describe : describe.skip;

describeReal("nats transport against a real broker", () => {
  let transport!: NatsAgentBusTransport;
  let closeAdmin: () => Promise<void> = async () => undefined;
  let deleteStream: () => Promise<void> = async () => undefined;

  beforeAll(async () => {
    const nc = await connect({ servers: NATS_URL, name: "gestiaph-nats-integration-admin" });
    const jsm = await jetstreamManager(nc);
    try {
      await jsm.streams.delete(STREAM);
    } catch {
      // Stream may not exist yet on a fresh broker.
    }
    await jsm.streams.add({
      name: STREAM,
      subjects: [`org.${ORG}.agents.` + ">"],
      retention: RetentionPolicy.Limits,
      storage: StorageType.File,
    });
    try {
      await jsm.consumers.delete(STREAM, "platform");
    } catch {
      // Consumer may not exist yet on a fresh stream.
    }
    await jsm.consumers.add(STREAM, {
      durable_name: "platform",
      ack_policy: AckPolicy.Explicit,
      deliver_policy: DeliverPolicy.All,
      filter_subject: `org.${ORG}.agents.` + ">",
    });
    deleteStream = async () => {
      try {
        await jsm.streams.delete(STREAM);
      } catch {
        // Already gone.
      }
    };
    closeAdmin = async () => {
      await nc.drain();
    };
    transport = await createNatsAgentBusTransport({
      organizationId: ORG,
      servers: NATS_URL as string,
      consumers: ["platform"],
      connectTimeoutMs: 5_000,
      publishTimeoutMs: 5_000,
      ackTimeoutMs: 5_000,
      receiveTimeoutMs: 10_000,
    });
  });

  test("publishes session.started, consumes it back and acks", async () => {
    await publishAgentEvent(transport, ORG, {
      event: "session.started",
      agentId: "agent-int-1",
      occurredAt: new Date().toISOString(),
      data: { sessionId: "s-int-1" },
    });
    const received = await transport.receive("platform", { expiresMs: 5_000 });
    expect(received).not.toBeNull();
    expect(received?.envelope.event).toBe("session.started");
    expect(received?.envelope.organizationId).toBe(ORG);
    expect(received?.envelope.agentId).toBe("agent-int-1");
    expect(received?.envelope.data).toEqual({ sessionId: "s-int-1" });
    expect(received?.subject).toBe(`org.${ORG}.agents.session.started`);
    await received?.ack();
    const empty = await transport.receive("platform", { expiresMs: 1_200 });
    expect(empty).toBeNull();
  }, 20_000);

  test("refuses a foreign organization subject", async () => {
    let error: unknown = null;
    try {
      await transport.publish({
        subject: "org.integrationorg2.agents.session.started",
        payload: {
          organizationId: "integrationorg2",
          event: "session.started",
          agentId: "agent-int-1",
          occurredAt: new Date().toISOString(),
          data: {},
        },
      });
    } catch (caughtError) {
      error = caughtError;
    }
    expect(error).toBeInstanceOf(NatsSubjectNotAllowedError);
  }, 20_000);

  afterAll(async () => {
    await transport.close();
    await deleteStream();
    await closeAdmin();
  });
});
