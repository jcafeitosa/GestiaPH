// Edge MQTT subscriber (#346, RF-064). Pure checks only: a fake transport, no broker, no database.
// The certificate identity comes from the transport after mTLS verification (PR #974), never from the payload or topic.
import { describe, expect, test } from "bun:test";
import type { CertIdentity, IngestResult } from "../edge/event-ingest.ts";
import type { EdgeMqttMessage } from "./subscriber.ts";
import {
  copropertyFromEdgeEventTopic,
  EDGE_EVENT_TOPIC_FILTER,
  handleEdgeEventMessage,
  startEdgeEventSubscriber,
} from "./subscriber.ts";
import type { EdgeIngestFn, MqttIngestAction } from "../edge/mqtt-subscriber.ts";
import { handleEdgeMqttMessage } from "../edge/mqtt-subscriber.ts";

const CERT: CertIdentity = {
  coproperty_id: "11111111-1111-4111-8111-111111111111",
  device_id: "22222222-2222-4222-8222-222222222222",
};
const OTHER_COPROPERTY = "99999999-9999-4999-8999-999999999999";

const BODY = {
  schema: "gp.edge.event.v1",
  event_id: "33333333-3333-4333-8333-333333333333",
  device_id: CERT.device_id,
  coproperty_id: CERT.coproperty_id,
  camera_key: "porteria-1",
  kind: "person",
  label: "person",
  score: 0.91,
  occurred_at: "2026-12-31T15:00:00.000Z",
  sent_at: "2026-12-31T15:00:01.000Z",
};

const OWN_TOPIC = `gestiaph/${CERT.coproperty_id}/event/porteria-1`;

function fakeIngest(result: IngestResult | (() => never)) {
  const calls: { body: unknown; cert: CertIdentity }[] = [];
  const ingest = async (body: unknown, cert: CertIdentity) => {
    calls.push({ body, cert });
    if (typeof result === "function") result();
    return result as IngestResult;
  };
  return { ingest, calls };
}

const STORED: IngestResult = { status: "stored", eventId: BODY.event_id, cameraLinked: true };

function message(overrides: Partial<EdgeMqttMessage> = {}): EdgeMqttMessage {
  return { topic: OWN_TOPIC, payload: JSON.stringify(BODY), cert: CERT, ...overrides };
}

describe("copropertyFromEdgeEventTopic", () => {
  test("returns the coproperty segment of an event topic", () => {
    expect(copropertyFromEdgeEventTopic(OWN_TOPIC)).toBe(CERT.coproperty_id);
  });

  test("returns null for topics outside gestiaph/{coproperty_id}/event/", () => {
    expect(copropertyFromEdgeEventTopic(`gestiaph/${CERT.coproperty_id}/command/porteria-1`)).toBeNull();
    expect(copropertyFromEdgeEventTopic(`other/${CERT.coproperty_id}/event/x`)).toBeNull();
    expect(copropertyFromEdgeEventTopic(`gestiaph/${CERT.coproperty_id}/event`)).toBeNull();
    expect(copropertyFromEdgeEventTopic("gestiaph/+/event/#")).toBeNull();
  });

  test("compares coproperty case-insensitively (uppercase topic matches lowercase cert)", () => {
    const upper = `gestiaph/${CERT.coproperty_id.toUpperCase()}/event/porteria-1`;
    expect(copropertyFromEdgeEventTopic(upper)).toBe(CERT.coproperty_id.toLowerCase());
  });
});

describe("handleEdgeEventMessage", () => {
  test("own-prefix event that is stored is acknowledged and ingested once with the certificate identity", async () => {
    const { ingest, calls } = fakeIngest(STORED);
    expect(await handleEdgeEventMessage(ingest, message())).toBe("ack");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.cert).toEqual(CERT);
  });

  test("payload given as bytes is decoded before ingest", async () => {
    const { ingest, calls } = fakeIngest(STORED);
    const bytes = new TextEncoder().encode(JSON.stringify(BODY));
    expect(await handleEdgeEventMessage(ingest, message({ payload: bytes }))).toBe("ack");
    expect(calls[0]?.body).toEqual(BODY);
  });

  test("missing client certificate is rejected without calling ingest (fail closed)", async () => {
    const { ingest, calls } = fakeIngest(STORED);
    expect(await handleEdgeEventMessage(ingest, message({ cert: null }))).toBe("reject");
    expect(calls).toHaveLength(0);
  });

  test("topic under another coproperty is rejected without calling ingest (cross-tenant)", async () => {
    const { ingest, calls } = fakeIngest(STORED);
    const foreign = message({ topic: `gestiaph/${OTHER_COPROPERTY}/event/porteria-1` });
    expect(await handleEdgeEventMessage(ingest, foreign)).toBe("reject");
    expect(calls).toHaveLength(0);
  });

  test("topic outside the event tree is rejected without calling ingest", async () => {
    const { ingest, calls } = fakeIngest(STORED);
    const command = message({ topic: `gestiaph/${CERT.coproperty_id}/command/porteria-1` });
    expect(await handleEdgeEventMessage(ingest, command)).toBe("reject");
    expect(calls).toHaveLength(0);
  });

  test("mutation: removing the cross-coproperty check lets a foreign topic reach ingest", async () => {
    const broken = async (_ingest: EdgeIngestFn, message: EdgeMqttMessage): Promise<MqttIngestAction> => {
      if (!message.cert) return "reject";
      const outcome = await handleEdgeMqttMessage(_ingest, message.payload, message.cert);
      return outcome.action;
    };
    const { ingest, calls } = fakeIngest(STORED);
    const foreign = message({ topic: `gestiaph/${OTHER_COPROPERTY}/event/porteria-1` });
    expect(await broken(ingest, foreign)).toBe("ack");
    expect(calls).toHaveLength(1);
    expect(await handleEdgeEventMessage(ingest, foreign)).toBe("reject");
    expect(calls).toHaveLength(1);
  });

  test("a thrown error from ingest asks the transport to retry", async () => {
    const { ingest } = fakeIngest(() => {
      throw new Error("db unavailable");
    });
    expect(await handleEdgeEventMessage(ingest, message())).toBe("retry");
  });

  test("a rejected event is not requeued", async () => {
    const { ingest } = fakeIngest({ status: "rejected", code: "invalid_payload", error: "bad body" });
    expect(await handleEdgeEventMessage(ingest, message())).toBe("reject");
  });
});

describe("startEdgeEventSubscriber", () => {
  test("subscribes once to the event filter and routes each message through the handler", async () => {
    const filters: string[] = [];
    let handler: ((m: EdgeMqttMessage) => Promise<string>) | undefined;
    const transport = {
      subscribe: async (filter: string, onMessage: (m: EdgeMqttMessage) => Promise<string>) => {
        filters.push(filter);
        handler = onMessage;
      },
    };
    const { ingest, calls } = fakeIngest(STORED);

    await startEdgeEventSubscriber(transport as never, ingest);

    expect(filters).toEqual([EDGE_EVENT_TOPIC_FILTER]);
    expect(EDGE_EVENT_TOPIC_FILTER).toBe("gestiaph/+/event/#");
    expect(await handler?.(message())).toBe("ack");
    expect(calls).toHaveLength(1);
  });
});
