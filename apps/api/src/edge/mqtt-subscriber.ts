// Edge MQTT message adapter (#346, RF-064). Decodes one broker message, hands it to ingestEdgeEvent and maps the result
// to a transport action. The caller must pass the identity bound to the appliance's client certificate after mTLS
// verification (PR #974 is not in main yet); this module never reads identity from the payload.
import type { CertIdentity, IngestResult } from "./event-ingest.ts";

/** What the transport does with the broker message: ack it, nack without requeue, or nack with requeue. */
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
