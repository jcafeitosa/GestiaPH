/**
 * Pure mapping from runtime events to bus messages for one organization.
 *
 * No NATS connection is opened here. Transport is an interface so the mapping and the
 * publish path can be tested with a fake. A real NATS client is a later, separate change.
 */

import { buildAgentSubject, assertSafeToken, isAgentEvent, type AgentEvent } from "./subjects.ts";
import {
  assertToolCallApproved,
  parseToolCallData,
  ToolCallDeniedError,
  ToolApprovalRequiredError,
  type ToolApprovalGrant,
  type ToolApprovalPolicy,
} from "../gates/approval-policy.ts";
import {
  markUntrustedData,
  type MarkedUntrustedData,
  type UntrustedSource,
} from "../gates/untrusted-content.ts";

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

export interface PublishAgentEventOptions {
  /** Host-side approval policy (#579). Required to publish `tool.requested`. */
  readonly toolApprovalPolicy?: ToolApprovalPolicy;
  /** Host-issued grant for one exact tool call, when the policy requires approval. */
  readonly toolApprovalGrant?: ToolApprovalGrant;
  readonly nowMs?: number;
}

/**
 * Maps the event and hands the message to the transport. Returns the message published.
 *
 * `tool.requested` events are gated server-side (#579): without a host
 * approval policy nothing is published, and a call the policy requires
 * approval for needs a matching host grant. Other events keep the plain
 * mapping path. `toBridgeMessage` stays a pure mapping used by decoders;
 * this publish path is the enforcement point.
 */
export async function publishAgentEvent(
  transport: AgentBusTransport,
  organizationId: string,
  event: AgentRuntimeEvent,
  options: PublishAgentEventOptions = {},
): Promise<BridgeMessage> {
  const message = toBridgeMessage(organizationId, event);
  if (event.event === "tool.requested") {
    if (!options.toolApprovalPolicy) throw new ToolApprovalRequiredError("approval_missing");
    const call = parseToolCallData(event.data);
    if (!call) throw new ToolCallDeniedError("malformed_tool_call");
    assertToolCallApproved(
      options.toolApprovalPolicy,
      call,
      options.toolApprovalGrant,
      options.nowMs ?? Date.now(),
      organizationId,
    );
  }
  await transport.publish(message);
  return message;
}

export interface InboundMessage {
  subject: string;
  payload: unknown;
}

export type InboundRejection = "malformed" | "organization_mismatch" | "subject_mismatch";

export class InvalidInboundMessageError extends Error {
  readonly rejection: InboundRejection;

  constructor(rejection: InboundRejection) {
    super(`inbound agent message rejected: ${rejection}`);
    this.name = "InvalidInboundMessageError";
    this.rejection = rejection;
  }
}

const ENVELOPE_KEYS: Record<string, true> = {
  organizationId: true,
  event: true,
  agentId: true,
  occurredAt: true,
  data: true,
};

function reject(rejection: InboundRejection): never {
  throw new InvalidInboundMessageError(rejection);
}

/**
 * Validates one bus message received for `expectedOrganizationId` and returns its envelope.
 * The expected organization must come from the caller's authenticated scope, never from
 * the message. The payload is treated as data: unknown or extra fields reject the message.
 * Errors carry a fixed reason and never echo the payload.
 */
export function decodeAgentMessage(expectedOrganizationId: string, message: InboundMessage): BridgeEnvelope {
  assertSafeToken(expectedOrganizationId, "organizationId");

  const payload = message.payload;
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) reject("malformed");
  const keys = Object.keys(payload);
  if (keys.length !== Object.keys(ENVELOPE_KEYS).length || !keys.every((key) => Object.hasOwn(ENVELOPE_KEYS, key))) {
    reject("malformed");
  }

  const { organizationId, event, agentId, occurredAt, data } = payload as Record<string, unknown>;
  if (typeof organizationId !== "string") reject("malformed");
  if (typeof event !== "string" || !isAgentEvent(event)) reject("malformed");
  if (typeof agentId !== "string" || agentId.length === 0) reject("malformed");
  if (typeof occurredAt !== "string" || Number.isNaN(Date.parse(occurredAt))) reject("malformed");
  if (typeof data !== "object" || data === null || Array.isArray(data)) reject("malformed");

  if (organizationId !== expectedOrganizationId) reject("organization_mismatch");
  if (message.subject !== buildAgentSubject(expectedOrganizationId, event)) reject("subject_mismatch");

  return { organizationId, event, agentId, occurredAt, data: data as Record<string, unknown> };
}

export interface IngestedAgentMessage {
  readonly envelope: BridgeEnvelope;
  readonly untrusted: MarkedUntrustedData;
}

/**
 * Ingestion point for bus messages whose data originates outside the trusted
 * principals (#580): validates the envelope exactly like
 * `decodeAgentMessage`, then marks the data as untrusted content from the
 * given source. Host code that feeds the data to a model must render it
 * through the untrusted-content rendering path, never as instructions.
 * Forged or malformed messages are rejected by the decoder before any
 * marking happens, and trusted source claims are rejected by the marker.
 */
export function ingestAgentMessage(
  expectedOrganizationId: string,
  message: InboundMessage,
  source: UntrustedSource,
): IngestedAgentMessage {
  const envelope = decodeAgentMessage(expectedOrganizationId, message);
  return Object.freeze({
    envelope,
    untrusted: markUntrustedData(source, envelope.data),
  });
}
