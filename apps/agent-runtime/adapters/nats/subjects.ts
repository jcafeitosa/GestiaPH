/**
 * NATS subject builder for agent events (ADR-026 section 4).
 *
 * Subjects are built only as `org.<organizationId>.agents.<event>`. The organization
 * id must be a single NATS token (letters, digits, hyphen, underscore). Dots, wildcards
 * (`*`, `>`), whitespace and empty values are rejected, so an id can never widen a
 * subject into another organization's space. This is the isolation guarantee of the bus.
 */

const SAFE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Closed list of events the runtime may publish. Adding one is a reviewed change. */
export const AGENT_EVENTS = [
  "session.started",
  "session.finished",
  "message.created",
  "tool.requested",
  "tool.completed",
] as const;

export type AgentEvent = (typeof AGENT_EVENTS)[number];

export class UnsafeSubjectTokenError extends Error {
  readonly field: string;

  constructor(field: string) {
    super(`${field} must be a safe NATS token: letters, digits, hyphen or underscore only`);
    this.name = "UnsafeSubjectTokenError";
    this.field = field;
  }
}

export class UnknownAgentEventError extends Error {
  constructor(event: string) {
    super(`unknown agent event: ${JSON.stringify(event)}`);
    this.name = "UnknownAgentEventError";
  }
}

/** Returns the value unchanged when it is a safe token; throws otherwise. */
export function assertSafeToken(value: unknown, field: string): string {
  if (typeof value !== "string" || !SAFE_TOKEN_PATTERN.test(value)) {
    throw new UnsafeSubjectTokenError(field);
  }
  return value;
}

export function isAgentEvent(value: string): value is AgentEvent {
  return (AGENT_EVENTS as readonly string[]).includes(value);
}

/**
 * Builds `org.<organizationId>.agents.<event>`. Organization ids are compared as given
 * (no case folding), so two distinct ids always map to two distinct subjects.
 */
export function buildAgentSubject(organizationId: string, event: AgentEvent): string {
  const organization = assertSafeToken(organizationId, "organizationId");
  if (!isAgentEvent(event)) {
    throw new UnknownAgentEventError(String(event));
  }
  return `org.${organization}.agents.${event}`;
}
