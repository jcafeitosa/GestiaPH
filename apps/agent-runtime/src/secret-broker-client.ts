/**
 * Agent-side client for the server-side secret broker (#581, ADR-055).
 *
 * This file ships inside the agent container. It knows the broker URL and
 * namespaced secret refs only. It never receives, reads or stores a secret
 * value: credentials are applied by the broker on the host, and this client
 * returns only the brokered result. There is no filesystem credential read
 * anywhere in this module.
 */

export type BrokeredAuthScheme = "bearer" | "raw";

export interface BrokeredActionSpec {
  ref: string;
  method?: string;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  authHeader?: string;
  authScheme?: BrokeredAuthScheme;
}

export interface BrokeredActionResult {
  status: number;
  headers: Record<string, string>;
  body: string;
  truncated?: boolean;
}

export type SecretBrokerClientFailure =
  | "invalid_url"
  | "invalid_request"
  | "host_not_allowed"
  | "secret_unavailable"
  | "timeout"
  | "unreachable"
  | "unauthorized"
  | "unavailable";

/** Sanitized failure: never carries the broker URL, a ref value or a secret. */
export class SecretBrokerClientError extends Error {
  readonly reason: SecretBrokerClientFailure;

  constructor(reason: SecretBrokerClientFailure) {
    super("secret broker unavailable");
    this.name = "SecretBrokerClientError";
    this.reason = reason;
  }
}

export interface SecretBrokerClient {
  execute(spec: unknown): Promise<BrokeredActionResult>;
}

export interface SecretBrokerClientOptions {
  /** Broker origin, for example `http://broker:3101`. Must carry no credentials. */
  brokerUrl: string;
  /** Optional broker-access token (infrastructure credential, not a product secret). */
  brokerToken?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

const SECRET_REF_PATTERN = /^[a-z][a-z0-9_-]*:[a-z][a-z0-9_.-]*$/;
const KNOWN_REASONS = new Set<string>([
  "invalid_request",
  "host_not_allowed",
  "secret_unavailable",
  "timeout",
  "unreachable",
]);

function brokerBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new SecretBrokerClientError("invalid_url");
  }
  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) {
    throw new SecretBrokerClientError("invalid_url");
  }
  url.hash = "";
  url.search = "";
  const path = url.pathname.endsWith("/") ? url.pathname.slice(0, -1) : url.pathname;
  return `${url.origin}${path === "/" ? "" : path}`;
}

function reasonFrom(payload: unknown, status: number): SecretBrokerClientFailure {
  if (status === 401) return "unauthorized";
  if (payload !== null && typeof payload === "object" && "reason" in payload) {
    const reason = (payload as { reason: unknown }).reason;
    if (typeof reason === "string" && KNOWN_REASONS.has(reason)) {
      return reason as SecretBrokerClientFailure;
    }
  }
  return "unavailable";
}

function assertActionSpec(spec: unknown): BrokeredActionSpec {
  if (spec === null || typeof spec !== "object") throw new SecretBrokerClientError("invalid_request");
  if (!("ref" in spec) || typeof spec.ref !== "string" || !SECRET_REF_PATTERN.test(spec.ref) || spec.ref.length > 128) {
    throw new SecretBrokerClientError("invalid_request");
  }
  if (!("url" in spec) || typeof spec.url !== "string" || spec.url.length === 0) {
    throw new SecretBrokerClientError("invalid_request");
  }
  // Ref and URL are validated above; remaining fields pass through untouched
  // so the broker can reject specs that try to smuggle a secret value.
  return spec as BrokeredActionSpec;
}

/**
 * Creates the agent-side broker client. Every failure collapses to a
 * sanitized `SecretBrokerClientError`; upstream messages are never forwarded.
 */
export function createSecretBrokerClient(options: SecretBrokerClientOptions): SecretBrokerClient {
  const base = brokerBaseUrl(options.brokerUrl);
  const timeoutMs =
    options.timeoutMs !== undefined && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
      ? Math.min(Math.floor(options.timeoutMs), 30_000)
      : 15_000;
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  return {
    async execute(spec: unknown): Promise<BrokeredActionResult> {
      const validated = assertActionSpec(spec);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let response: Response;
      try {
        response = await fetchFn(`${base}/broker/execute`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(options.brokerToken ? { authorization: `Bearer ${options.brokerToken}` } : {}),
          },
          body: JSON.stringify(validated),
          signal: controller.signal,
        });
      } catch (error) {
        const aborted =
          controller.signal.aborted ||
          (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError"));
        throw new SecretBrokerClientError(aborted ? "timeout" : "unreachable");
      } finally {
        clearTimeout(timer);
      }

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok) throw new SecretBrokerClientError(reasonFrom(payload, response.status));
      if (payload === null || typeof payload !== "object") {
        throw new SecretBrokerClientError("unavailable");
      }
      const result = payload as Partial<BrokeredActionResult>;
      if (typeof result.status !== "number" || typeof result.body !== "string") {
        throw new SecretBrokerClientError("unavailable");
      }
      return {
        status: result.status,
        headers:
          result.headers !== null && typeof result.headers === "object"
            ? (result.headers as Record<string, string>)
            : {},
        body: result.body,
        ...(result.truncated === true ? { truncated: true } : {}),
      };
    },
  };
}

export function isSecretBrokerClientError(error: unknown): error is SecretBrokerClientError {
  return error instanceof SecretBrokerClientError;
}
