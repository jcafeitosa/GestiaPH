// Edge MQTT message adapter (#346, RF-064). Pure checks only: no broker, no database. The client certificate identity is
// supplied by the transport after mTLS verification, never read from the payload.
import type { CertIdentity, IngestResult } from "./event-ingest.ts";

/** What the transport does with the broker message: ack, nack without requeue, or nack with requeue. */
export type MqttIngestAction = "ack" | "reject" | "retry";

export type EdgeIngestFn = (body: unknown, cert: CertIdentity) => Promise<IngestResult>;

export type MqttIngestOutcome = {
  action: MqttIngestAction;
  result?: IngestResult;
  error?: string;
};

/**
 * Stored and duplicate events are acknowledged (redelivery is safe). Rejected events are never requeued, because the
 * same bytes would be rejected again. A thrown error (for example, a database outage) asks for retry.
 */
export async function handleEdgeMqttMessage(
  ingest: EdgeIngestFn,
  payload: string | Uint8Array,
  cert: CertIdentity,
): Promise<MqttIngestOutcome> {
  const text = typeof payload === "string" ? payload : new TextDecoder().decode(payload);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { action: "reject", error: "payload is not JSON" };
  }

  let result: IngestResult;
  try {
    result = await ingest(body, cert);
  } catch (error) {
    return { action: "retry", error: error instanceof Error ? error.message : String(error) };
  }

  switch (result.status) {
    case "stored":
    case "duplicate":
      return { action: "ack", result };
    case "rejected":
      return { action: "reject", result, error: result.error };
  }
}