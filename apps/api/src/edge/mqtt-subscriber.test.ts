// Edge MQTT message adapter (#346, RF-064). Pure checks only: no broker, no database. The client certificate identity is
// supplied by the transport after mTLS verification, never read from the payload.
import { describe, expect, test } from "bun:test";
import type { CertIdentity, IngestResult } from "./event-ingest.ts";
import { handleEdgeMqttMessage } from "./mqtt-subscriber.ts";

const CERT: CertIdentity = {
  coproperty_id: "11111111-1111-4111-8111-111111111111",
  device_id: "22222222-2222-4222-8222-222222222222",
};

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

function fakeIngest(result: IngestResult) {
  const calls: { body: unknown; cert: CertIdentity }[] = [];
  const ingest = async (body: unknown, cert: CertIdentity) => {
    calls.push({ body, cert });
    return result;
  };
  return { ingest, calls };
}

describe("handleEdgeMqttMessage", () => {
  test("stored event is acknowledged and the certificate identity is forwarded unchanged", async () => {
    const { ingest, calls } = fakeIngest({ status: "stored", eventId: BODY.event_id, cameraLinked: true });
    const out = await handleEdgeMqttMessage(ingest, JSON.stringify(BODY), CERT);
    expect(out.action).toBe("ack");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.cert).toEqual(CERT);
    expect(calls[0]?.body).toEqual(BODY);
  });

  test("duplicate event (MQTT redelivery) is acknowledged, not retried", async () => {
    const { ingest } = fakeIngest({ status: "duplicate", eventId: BODY.event_id });
    const out = await handleEdgeMqttMessage(ingest, JSON.stringify(BODY), CERT);
    expect(out.action).toBe("ack");
  });

  test("bytes from the broker are decoded as UTF-8 JSON", async () => {
    const { ingest, calls } = fakeIngest({ status: "stored", eventId: BODY.event_id, cameraLinked: false });
    await handleEdgeMqttMessage(ingest, new TextEncoder().encode(JSON.stringify(BODY)), CERT);
    expect(calls[0]?.body).toEqual(BODY);
  });

  test("payload that is not JSON is rejected without calling ingest", async () => {
    const { ingest, calls } = fakeIngest({ status: "stored", eventId: BODY.event_id, cameraLinked: false });
    const out = await handleEdgeMqttMessage(ingest, "{not json", CERT);
    expect(out.action).toBe("reject");
    expect(out.error).toBe("payload is not JSON");
    expect(calls).toHaveLength(0);
  });

  test.each([
    ["invalid_payload"],
    ["tenant_mismatch"],
    ["device_unknown"],
    ["device_not_enrolled"],
  ] as const)("rejected code %s is nacked without requeue", async (code) => {
    const { ingest } = fakeIngest({ status: "rejected", code, error: "x" });
    const out = await handleEdgeMqttMessage(ingest, JSON.stringify(BODY), CERT);
    expect(out.action).toBe("reject");
    expect(out.result).toEqual({ status: "rejected", code, error: "x" });
  });

  test("a thrown error (for example, database unavailable) asks for retry", async () => {
    const ingest = async () => {
      throw new Error("connection reset");
    };
    const out = await handleEdgeMqttMessage(ingest, JSON.stringify(BODY), CERT);
    expect(out.action).toBe("retry");
    expect(out.error).toBe("connection reset");
  });
});
