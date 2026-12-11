/**
 * Pure mapping from runtime events to bus messages for one organization.
 *
 * No NATS connection is opened here. Transport is an interface so the mapping and the
 * publish path can be tested with a fake. A real NATS client is a later, separate change.
 */

import { buildAgentSubject, assertSafeToken, type AgentEvent } from "./subjects.ts";

export interface AgentRuntimeEvent {
  event: AgentEvent;
  agentId: string;
  /** ISO 8601 timestamp of the fact. */
  occurredAt: string;
  data: Record<string, unknown>;
}

export interface BridgeEnvelope {
  organizationId: string;
  event: AgentEvent;
  agentId: string;
  occurredAt: string;
  data: Record<string, unknown>;
}

export interface BridgeMessage {
  subject: string;
  payload: BridgeEnvelope;
}

export interface AgentBusTransport {
  publish(message: BridgeMessage): Promise<void>;
}

export class InvalidRuntimeEventError extends Error {
  constructor(reason: string) {
    super(`invalid runtime event: ${reason}`);
    this.name = "InvalidRuntimeEventError";
  }
}

/**
 * Maps one runtime event to `{ subject, payload }` for the given organization.
 * The organization is passed explicitly; it is never read from the event.
 */
export function toBridgeMessage(organizationId: string, event: AgentRuntimeEvent): BridgeMessage {
  const subject = buildAgentSubject(organizationId, event.event);

  if (typeof event.agentId !== "string" || event.agentId.length === 0) {
    throw new InvalidRuntimeEventError("agentId is required");
  }
  if (Number.isNaN(Date.parse(event.occurredAt))) {
    throw new InvalidRuntimeEventError("occurredAt must be an ISO 8601 timestamp");
  }
  if (typeof event.data !== "object" || event.data === null || Array.isArray(event.data)) {
    throw new InvalidRuntimeEventError("data must be an object");
  }

  return {
    subject,
    payload: {
      organizationId: assertSafeToken(organizationId, "organizationId"),
      event: event.event,
      agentId: event.agentId,
      occurredAt: event.occurredAt,
      data: event.data,
    },
  };
}

/** Maps the event and hands the message to the transport. Returns the message published. */
export async function publishAgentEvent(
  transport: AgentBusTransport,
  organizationId: string,
  event: AgentRuntimeEvent,
): Promise<BridgeMessage> {
  const message = toBridgeMessage(organizationId, event);
  await transport.publish(message);
  return message;
}
