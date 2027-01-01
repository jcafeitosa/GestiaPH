// Edge MQTT subscriber (#346, RF-064). Transport-agnostic: the broker client is injected, so the same code runs against
// the real client once mTLS (PR #974) lands. Identity comes only from the transport's verified client certificate.
import type { CertIdentity } from "../edge/event-ingest.ts";
import { type EdgeIngestFn, type MqttIngestAction, handleEdgeMqttMessage } from "../edge/mqtt-subscriber.ts";

/** Event tree of every coproperty (ACL: `gestiaph/{coproperty_id}/{event|command|health}/#`). */
export const EDGE_EVENT_TOPIC_FILTER = "gestiaph/+/event/#";

export type EdgeMqttMessage = {
  topic: string;
  payload: string | Uint8Array;
  /** Identity of the client certificate on this connection, or null when mTLS did not verify. */
  cert: CertIdentity | null;
};

export type EdgeMqttTransport = {
  subscribe(filter: string, onMessage: (message: EdgeMqttMessage) => Promise<MqttIngestAction>): Promise<void>;
};

/** Returns the coproperty_id of a `gestiaph/{coproperty_id}/event/...` topic, or null for any other topic. */
export function copropertyFromEdgeEventTopic(topic: string): string | null {
  const match = /^gestiaph\/([^/+#]+)\/event\//.exec(topic);
  return match?.[1] ?? null;
}

/**
 * Applies the topic prefix check, then hands the payload to the ingest adapter. A device may only publish under its own
 * coproperty prefix (RN-1 of M12), so a topic from another coproperty is rejected before anything is written.
 */
export async function handleEdgeEventMessage(
  ingest: EdgeIngestFn,
  message: EdgeMqttMessage,
): Promise<MqttIngestAction> {
  if (!message.cert) return "reject";
  if (copropertyFromEdgeEventTopic(message.topic) !== message.cert.coproperty_id) return "reject";
  const outcome = await handleEdgeMqttMessage(ingest, message.payload, message.cert);
  return outcome.action;
}

/** Subscribes the transport to the event tree and routes every message through handleEdgeEventMessage. */
export async function startEdgeEventSubscriber(transport: EdgeMqttTransport, ingest: EdgeIngestFn): Promise<void> {
  await transport.subscribe(EDGE_EVENT_TOPIC_FILTER, (message) => handleEdgeEventMessage(ingest, message));
}
