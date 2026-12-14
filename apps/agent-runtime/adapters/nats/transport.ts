/**
 * Real NATS JetStream implementation of AgentBusTransport (ADR-026 section 4,
 * ADR-020 sections 14-15). Proven under Bun 1.4.5 against nats-server 2.15.3:
 * connect, publish of a session.started event, pull-consume and ack.
 *
 * Permissions are enforced twice: this module refuses any subject outside the
 * organization descriptor (see permissions.ts) before touching the network, and
 * the broker enforces the same descriptor when the platform provisions the
 * credential. Stream and consumer provisioning stay with the platform: the
 * agent credential holds no CREATE grant, so this transport never creates them.
 *
 * The connection uses inbox prefix `_INBOX.organization` (built from the
 * validated organization id) so client request-reply stays inside the declared
 * grant instead of the client-default random inbox. Errors never carry
 * credentials: server URLs are reported without userinfo and configured
 * secrets are redacted from every wrapped cause.
 */

import { jetstream } from "@nats-io/jetstream";
import { connect } from "@nats-io/transport-node";
import {
  decodeAgentMessage,
  InvalidInboundMessageError,
  type AgentBusTransport,
  type BridgeEnvelope,
  type BridgeMessage,
} from "./bridge.ts";
import {
  buildOrganizationPermissions,
  isSubjectAllowed,
  type OrganizationPermissions,
  type PermissionAction,
} from "./permissions.ts";
import { assertSafeToken } from "./subjects.ts";

export type TransportTimeoutOperation = "connect" | "publish" | "receive" | "ack" | "nak" | "close";

/** Base error for every transport failure. Messages are scrubbed of credentials. */
export class NatsTransportError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "NatsTransportError";
  }
}

/** Raised when an operation does not finish within its configured timeout. */
export class NatsTransportTimeoutError extends NatsTransportError {
  readonly operation: TransportTimeoutOperation;

  constructor(operation: TransportTimeoutOperation, timeoutMs: number) {
    super(`${operation} timed out after ${timeoutMs}ms`);
    this.name = "NatsTransportTimeoutError";
    this.operation = operation;
  }
}

/** Raised before any network call when a subject is outside the organization descriptor. */
export class NatsSubjectNotAllowedError extends NatsTransportError {
  readonly action: PermissionAction;
  readonly subject: string;

  constructor(action: PermissionAction, subject: string) {
    super(`${action} to subject is not allowed for this organization: ${subject}`);
    this.name = "NatsSubjectNotAllowedError";
    this.action = action;
    this.subject = subject;
  }
}

/** Raised when using a transport that was already closed. */
export class NatsTransportClosedError extends NatsTransportError {
  constructor() {
    super("nats transport is closed");
    this.name = "NatsTransportClosedError";
  }
}

/** One message handed over by a pull consumer port. */
export interface TransportMessagePort {
  readonly subject: string;
  readonly data: Uint8Array;
  /** Reply (ack) subject when the client exposes it; checked against permissions before ack. */
  readonly ackSubject?: string;
  ack(): Promise<void>;
  nak(): Promise<void>;
}

/** Pull consumer bound to one stream and consumer. */
export interface TransportConsumerPort {
  next(options: { expiresMs: number }): Promise<TransportMessagePort | null>;
}

/** Minimal client surface the transport needs. The real adapter wraps @nats-io/jetstream. */
export interface TransportPort {
  publish(subject: string, data: Uint8Array, options: { timeoutMs: number }): Promise<void>;
  consumer(stream: string, consumer: string): Promise<TransportConsumerPort>;
  close(): Promise<void>;
}

export type TransportConnectFn = (options: NatsTransportConnectOptions) => Promise<TransportPort>;

export interface NatsTransportConnectOptions {
  readonly organizationId: string;
  readonly servers: readonly string[];
  readonly user?: string;
  readonly password?: string;
  readonly token?: string;
  readonly name?: string;
  readonly connectTimeoutMs: number;
}

export interface NatsTransportOptions {
  readonly organizationId: string;
  readonly servers: string | readonly string[];
  readonly consumers?: readonly string[];
  readonly user?: string;
  readonly password?: string;
  readonly token?: string;
  readonly name?: string;
  readonly connectTimeoutMs?: number;
  readonly publishTimeoutMs?: number;
  readonly receiveTimeoutMs?: number;
  readonly ackTimeoutMs?: number;
  readonly closeTimeoutMs?: number;
}

export interface ReceivedAgentMessage {
  readonly envelope: BridgeEnvelope;
  readonly subject: string;
  ack(): Promise<void>;
  nak(): Promise<void>;
}

const DEFAULT_CONNECT_TIMEOUT_MS = 5_000;
const DEFAULT_PUBLISH_TIMEOUT_MS = 5_000;
const DEFAULT_RECEIVE_TIMEOUT_MS = 10_000;
const DEFAULT_RECEIVE_EXPIRES_MS = 5_000;
const DEFAULT_ACK_TIMEOUT_MS = 5_000;
const DEFAULT_CLOSE_TIMEOUT_MS = 5_000;

function validTimeout(value: number | undefined, fallback: number, field: string): number {
  const timeout = value ?? fallback;
  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new NatsTransportError(`${field} must be a positive finite number of milliseconds`);
  }
  return timeout;
}

function collectSecrets(options: NatsTransportOptions): string[] {
  const secrets: string[] = [];
  for (const value of [options.user, options.password, options.token]) {
    if (value) secrets.push(value);
  }
  const servers = typeof options.servers === "string" ? [options.servers] : options.servers;
  for (const server of servers) {
    const userinfo = /\/\/([^/@\s]+)@/.exec(server)?.[1];
    if (userinfo) {
      secrets.push(userinfo);
      for (const part of userinfo.split(":")) if (part) secrets.push(part);
    }
  }
  return secrets;
}

/** Removes every configured secret and any URL userinfo from a message. */
function scrub(message: string, secrets: readonly string[]): string {
  let scrubbed = message.replace(/\/\/[^/@\s]+@/g, "//[redacted]@");
  for (const secret of secrets) {
    if (secret) scrubbed = scrubbed.split(secret).join("[redacted]");
  }
  return scrubbed;
}

function causeMessage(cause: unknown, secrets: readonly string[]): string {
  const raw = cause instanceof Error ? cause.message : String(cause);
  return scrub(raw, secrets);
}

async function withTimeout<T>(operation: Promise<T>, operationName: TransportTimeoutOperation, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NatsTransportTimeoutError(operationName, timeoutMs)), timeoutMs);
  });
  try {
    return await Promise.race([operation, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const PORT_ACK_TIMEOUT_MS = 5_000;

/**
 * Default {@link TransportConnectFn}: connects with @nats-io/transport-node and
 * wraps @nats-io/jetstream. The inbox prefix is pinned to the organization so
 * request-reply traffic stays inside the declared `_INBOX` grant.
 */
export async function connectNatsPort(options: NatsTransportConnectOptions): Promise<TransportPort> {
  const organizationId = assertSafeToken(options.organizationId, "organizationId");
  const nc = await connect({
    servers: [...options.servers],
    name: options.name ?? "gestiaph-agent-runtime",
    user: options.user,
    pass: options.password,
    token: options.token,
    timeout: options.connectTimeoutMs,
    inboxPrefix: `_INBOX.${organizationId}`,
  });
  const js = jetstream(nc);
  return {
    async publish(subject, data, publishOptions) {
      await js.publish(subject, data, { timeout: publishOptions.timeoutMs });
    },
    async consumer(stream, consumerName) {
      const consumer = await js.consumers.get(stream, consumerName);
      return {
        async next(nextOptions) {
          const msg = await consumer.next({ expires: nextOptions.expiresMs });
          if (msg === null) return null;
          const reply = "reply" in msg && typeof msg.reply === "string" ? msg.reply : undefined;
          return {
            subject: msg.subject,
            data: msg.data,
            ackSubject: reply,
            async ack() {
              const confirmed = await msg.ackAck({ timeout: PORT_ACK_TIMEOUT_MS });
              if (!confirmed) throw new Error("ack was not confirmed by the server");
            },
            async nak() {
              msg.nak();
            },
          };
        },
      };
    },
    async close() {
      try {
        await nc.drain();
      } catch {
        await nc.close();
      }
    },
  };
}

export interface NatsAgentBusTransportOptions {
  readonly organizationId: string;
  readonly consumers?: readonly string[];
  readonly publishTimeoutMs?: number;
  readonly receiveTimeoutMs?: number;
  readonly ackTimeoutMs?: number;
  readonly closeTimeoutMs?: number;
  readonly secrets?: readonly (string | undefined)[];
}

/**
 * {@link AgentBusTransport} over JetStream. Every subject is checked against
 * the organization descriptor before any network call. Prefer the factory
 * {@link createNatsAgentBusTransport}; the constructor takes an already
 * connected port so unit tests can inject a fake.
 */
export class NatsAgentBusTransport implements AgentBusTransport {
  readonly organizationId: string;
  readonly permissions: OrganizationPermissions;
  private readonly port: TransportPort;
  private readonly publishTimeoutMs: number;
  private readonly receiveTimeoutMs: number;
  private readonly ackTimeoutMs: number;
  private readonly closeTimeoutMs: number;
  private readonly secrets: readonly string[];
  private closed = false;

  constructor(port: TransportPort, options: NatsAgentBusTransportOptions) {
    this.port = port;
    this.permissions = buildOrganizationPermissions(options.organizationId, options.consumers ?? []);
    this.organizationId = this.permissions.organizationId;
    this.publishTimeoutMs = validTimeout(options.publishTimeoutMs, DEFAULT_PUBLISH_TIMEOUT_MS, "publishTimeoutMs");
    this.receiveTimeoutMs = validTimeout(options.receiveTimeoutMs, DEFAULT_RECEIVE_TIMEOUT_MS, "receiveTimeoutMs");
    this.ackTimeoutMs = validTimeout(options.ackTimeoutMs, DEFAULT_ACK_TIMEOUT_MS, "ackTimeoutMs");
    this.closeTimeoutMs = validTimeout(options.closeTimeoutMs, DEFAULT_CLOSE_TIMEOUT_MS, "closeTimeoutMs");
    this.secrets = (options.secrets ?? []).filter((secret): secret is string => Boolean(secret));
  }

  private assertOpen(): void {
    if (this.closed) throw new NatsTransportClosedError();
  }

  private assertAllowed(action: PermissionAction, subject: string): void {
    if (!isSubjectAllowed(this.permissions, action, subject)) {
      throw new NatsSubjectNotAllowedError(action, subject);
    }
  }

  async publish(message: BridgeMessage): Promise<void> {
    this.assertOpen();
    this.assertAllowed("publish", message.subject);
    let data: Uint8Array;
    try {
      data = new TextEncoder().encode(JSON.stringify(message.payload));
    } catch (cause) {
      throw new NatsTransportError(`payload for ${message.subject} is not JSON encodable`, { cause });
    }
    try {
      await withTimeout(
        this.port.publish(message.subject, data, { timeoutMs: this.publishTimeoutMs }),
        "publish",
        this.publishTimeoutMs,
      );
    } catch (cause) {
      if (cause instanceof NatsTransportTimeoutError) throw cause;
      throw new NatsTransportError(
        `publish failed for ${message.subject}: ${causeMessage(cause, this.secrets)}`,
        { cause },
      );
    }
  }

  /**
   * Pulls one message from a declared durable consumer. Returns null when the
   * consumer window elapses with no message. Malformed messages are nak-ed
   * (never acked) and rejected with the bridge inbound error.
   */
  async receive(consumer: string, options?: { expiresMs?: number }): Promise<ReceivedAgentMessage | null> {
    this.assertOpen();
    const consumerName = assertSafeToken(consumer, "consumer");
    const stream = this.permissions.streamName;
    this.assertAllowed("publish", `$JS.API.CONSUMER.MSG.NEXT.${stream}.${consumerName}`);
    const expiresMs = validTimeout(options?.expiresMs, DEFAULT_RECEIVE_EXPIRES_MS, "expiresMs");
    const guardMs = Math.max(this.receiveTimeoutMs, expiresMs + 2_000);
    try {
      const consumerPort = await withTimeout(this.port.consumer(stream, consumerName), "receive", guardMs);
      const msg = await withTimeout(consumerPort.next({ expiresMs }), "receive", guardMs);
      if (msg === null) return null;

      let payload: unknown;
      try {
        payload = JSON.parse(new TextDecoder().decode(msg.data)) as unknown;
      } catch {
        payload = undefined;
      }
      let envelope: BridgeEnvelope;
      try {
        envelope = decodeAgentMessage(this.organizationId, { subject: msg.subject, payload });
      } catch (error) {
        try {
          await msg.nak();
        } catch {
          // Best effort: the message stays unacked either way.
        }
        throw error;
      }

      let settled = false;
      const settle = async (kind: "ack" | "nak"): Promise<void> => {
        if (settled) return;
        settled = true;
        if (kind === "ack" && msg.ackSubject) this.assertAllowed("publish", msg.ackSubject);
        try {
          await withTimeout(kind === "ack" ? msg.ack() : msg.nak(), kind, this.ackTimeoutMs);
        } catch (cause) {
          if (cause instanceof NatsTransportTimeoutError || cause instanceof NatsSubjectNotAllowedError) throw cause;
          throw new NatsTransportError(
            `${kind} failed for ${msg.subject}: ${causeMessage(cause, this.secrets)}`,
            { cause },
          );
        }
      };
      return {
        envelope,
        subject: msg.subject,
        ack: () => settle("ack"),
        nak: () => settle("nak"),
      };
    } catch (cause) {
      if (cause instanceof NatsTransportError || cause instanceof InvalidInboundMessageError) {
        throw cause;
      }
      throw new NatsTransportError(`receive failed: ${causeMessage(cause, this.secrets)}`, { cause });
    }
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    try {
      await withTimeout(this.port.close(), "close", this.closeTimeoutMs);
    } catch (cause) {
      if (cause instanceof NatsTransportTimeoutError) throw cause;
      throw new NatsTransportError(`close failed: ${causeMessage(cause, this.secrets)}`, { cause });
    }
  }
}

/**
 * Connects a real JetStream client and returns a ready transport. The
 * underlying connect runs under the same timeout: a connect that settles
 * after the timeout is closed immediately so no socket leaks.
 */
export async function createNatsAgentBusTransport(
  options: NatsTransportOptions,
  connectPort: TransportConnectFn = connectNatsPort,
): Promise<NatsAgentBusTransport> {
  const permissions = buildOrganizationPermissions(options.organizationId, options.consumers ?? []);
  const connectTimeoutMs = validTimeout(options.connectTimeoutMs, DEFAULT_CONNECT_TIMEOUT_MS, "connectTimeoutMs");
  const servers = (typeof options.servers === "string" ? [options.servers] : [...options.servers]).filter(Boolean);
  if (servers.length === 0) throw new NatsTransportError("at least one NATS server is required");
  const secrets = collectSecrets(options);
  const pending = connectPort({
    organizationId: permissions.organizationId,
    servers,
    user: options.user,
    password: options.password,
    token: options.token,
    name: options.name,
    connectTimeoutMs,
  });
  let timedOut = false;
  pending.then(
    (port) => {
      if (timedOut) void port.close().catch(() => undefined);
    },
    () => undefined,
  );
  let port: TransportPort;
  try {
    port = await withTimeout(pending, "connect", connectTimeoutMs);
  } catch (cause) {
    timedOut = cause instanceof NatsTransportTimeoutError;
    if (cause instanceof NatsTransportTimeoutError) throw cause;
    throw new NatsTransportError(`connect failed: ${causeMessage(cause, secrets)}`, { cause });
  }
  return new NatsAgentBusTransport(port, {
    organizationId: permissions.organizationId,
    consumers: options.consumers,
    publishTimeoutMs: options.publishTimeoutMs,
    receiveTimeoutMs: options.receiveTimeoutMs,
    ackTimeoutMs: options.ackTimeoutMs,
    closeTimeoutMs: options.closeTimeoutMs,
    secrets,
  });
}