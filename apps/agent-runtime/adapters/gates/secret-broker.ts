/**
 * Server-side secret broker (#581, ADR-055).
 *
 * The agent asks for an action that needs a credential; the broker resolves
 * the secret from the host vault, applies it to the outbound call and returns
 * only the result. The secret value never crosses back to the agent: it is
 * not in the response, not in an error, and not in any log line (this module
 * logs nothing). Credentials echoed back by the upstream are redacted from
 * the body and headers before the result leaves the broker.
 *
 * This module runs on the host next to the vault. It is not copied into the
 * agent container; the container only carries `src/secret-broker-client.ts`,
 * which knows the broker URL and secret refs, never secret values.
 */

import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import {
  assertSecretRef,
  InvalidSecretRefError,
  SecretVaultUnavailableError,
  type HostSecretVault,
  type SecretRef,
} from "./secret-vault.ts";

export type BrokeredAuthScheme = "bearer" | "raw";

export interface BrokeredRequestSpec {
  /** Namespaced vault ref, for example `model:openai`. Never a secret value. */
  ref: SecretRef;
  method?: string;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  /** Header that receives the credential. Defaults to `authorization`. */
  authHeader?: string;
  /** How the credential is formatted. Defaults to `bearer`. */
  authScheme?: BrokeredAuthScheme;
}

export interface BrokeredRequestResult {
  status: number;
  headers: Record<string, string>;
  body: string;
  truncated?: boolean;
}

export type BrokeredFailureReason =
  | "invalid_request"
  | "host_not_allowed"
  | "secret_unavailable"
  | "timeout"
  | "unreachable";

/** Sanitized failure: the message and reason never carry secrets or URLs. */
export class BrokeredRequestError extends Error {
  readonly reason: BrokeredFailureReason;

  constructor(reason: BrokeredFailureReason) {
    super("brokered request failed");
    this.name = "BrokeredRequestError";
    this.reason = reason;
  }
}

export interface SecretBrokerOptions {
  vault: HostSecretVault;
  /** Exact hostnames the broker may call. Empty denies every host. */
  allowedHosts: readonly string[];
  timeoutMs?: number;
  maxResponseBytes?: number;
  fetchFn?: typeof fetch;
}

export interface SecretBroker {
  execute(spec: BrokeredRequestSpec): Promise<BrokeredRequestResult>;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_RESPONSE_BYTES = 256 * 1024;
const MAX_REQUEST_BODY_BYTES = 64 * 1024;
const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]);
const FORBIDDEN_AUTH_HEADERS = new Set(["host", "content-length", "transfer-encoding", "connection", "cookie"]);
const HEADER_NAME_PATTERN = /^[a-z0-9-]+$/i;
const SECRET_FIELD_PATTERN = /secret|password|passwd|api[-_]?key|access[-_]?token|authorization|credential/i;

function scrubSecret(text: string, secret: string): string {
  return secret ? text.split(secret).join("[redacted]") : text;
}

interface ValidatedSpec {
  ref: SecretRef;
  method: string;
  url: URL;
  headers: Record<string, string>;
  body?: string;
  authHeader: string;
  authScheme: BrokeredAuthScheme;
}

function validateSpec(spec: unknown, allowedHosts: ReadonlySet<string>): ValidatedSpec {
  if (spec === null || typeof spec !== "object" || Array.isArray(spec)) {
    throw new BrokeredRequestError("invalid_request");
  }
  const record = spec as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (SECRET_FIELD_PATTERN.test(key)) throw new BrokeredRequestError("invalid_request");
  }

  let ref: SecretRef;
  try {
    ref = assertSecretRef(record.ref);
  } catch (error) {
    if (error instanceof InvalidSecretRefError) throw new BrokeredRequestError("invalid_request");
    throw error;
  }

  if (typeof record.url !== "string" || record.url.length === 0 || record.url.length > 8_192) {
    throw new BrokeredRequestError("invalid_request");
  }
  let url: URL;
  try {
    url = new URL(record.url);
  } catch {
    throw new BrokeredRequestError("invalid_request");
  }
  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) {
    throw new BrokeredRequestError("invalid_request");
  }
  if (!allowedHosts.has(url.hostname.toLowerCase())) {
    throw new BrokeredRequestError("host_not_allowed");
  }

  const method = typeof record.method === "string" ? record.method.toUpperCase() : "GET";
  if (!ALLOWED_METHODS.has(method)) throw new BrokeredRequestError("invalid_request");

  const headers: Record<string, string> = {};
  if (record.headers !== undefined) {
    if (record.headers === null || typeof record.headers !== "object" || Array.isArray(record.headers)) {
      throw new BrokeredRequestError("invalid_request");
    }
    const entries = Object.entries(record.headers as Record<string, unknown>);
    if (entries.length > 32) throw new BrokeredRequestError("invalid_request");
    for (const [name, value] of entries) {
      if (!HEADER_NAME_PATTERN.test(name) || typeof value !== "string" || value.length > 8_192) {
        throw new BrokeredRequestError("invalid_request");
      }
      headers[name.toLowerCase()] = value;
    }
  }

  const authHeader = typeof record.authHeader === "string" ? record.authHeader.toLowerCase() : "authorization";
  if (!HEADER_NAME_PATTERN.test(authHeader) || FORBIDDEN_AUTH_HEADERS.has(authHeader)) {
    throw new BrokeredRequestError("invalid_request");
  }
  const authScheme: BrokeredAuthScheme = record.authScheme === "raw" ? "raw" : "bearer";
  if (record.authScheme !== undefined && record.authScheme !== "bearer" && record.authScheme !== "raw") {
    throw new BrokeredRequestError("invalid_request");
  }

  if (record.body !== undefined && typeof record.body !== "string") {
    throw new BrokeredRequestError("invalid_request");
  }
  if (typeof record.body === "string" && record.body.length > MAX_REQUEST_BODY_BYTES) {
    throw new BrokeredRequestError("invalid_request");
  }
  if (typeof record.body === "string" && (method === "GET" || method === "HEAD")) {
    throw new BrokeredRequestError("invalid_request");
  }

  return { ref, method, url, headers, body: record.body as string | undefined, authHeader, authScheme };
}

async function readBodyCapped(response: Response, maxBytes: number): Promise<{ text: string; truncated: boolean }> {
  const reader = response.body?.getReader();
  if (!reader) return { text: "", truncated: false };
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      truncated = true;
      const keep = Math.max(0, maxBytes - (total - value.byteLength));
      if (keep > 0) chunks.push(value.subarray(0, keep));
      break;
    }
    chunks.push(value);
  }
  if (truncated) {
    try {
      await reader.cancel();
    } catch {
      // The body is cut either way; a cancel failure changes nothing.
    }
  }
  const merged = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return { text: merged.toString("utf8"), truncated };
}

/**
 * Creates the host-side broker. The vault callback receives the secret only
 * inside the broker, applies it to the outbound request, and every value that
 * leaves the callback is scrubbed of the secret first.
 */
export function createSecretBroker(options: SecretBrokerOptions): SecretBroker {
  if (!options?.vault) throw new SecretVaultUnavailableError();
  const allowedHosts = new Set(options.allowedHosts.map((host) => host.toLowerCase()));
  const timeoutMs =
    options.timeoutMs !== undefined && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
      ? Math.min(Math.floor(options.timeoutMs), 30_000)
      : DEFAULT_TIMEOUT_MS;
  const maxResponseBytes =
    options.maxResponseBytes !== undefined && Number.isFinite(options.maxResponseBytes) && options.maxResponseBytes > 0
      ? Math.floor(options.maxResponseBytes)
      : DEFAULT_MAX_RESPONSE_BYTES;
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  return {
    async execute(spec: BrokeredRequestSpec): Promise<BrokeredRequestResult> {
      const validated = validateSpec(spec, allowedHosts);
      try {
        return await options.vault.withSecret(validated.ref, async (secret) => {
          const headers: Record<string, string> = { ...validated.headers };
          // The agent can never choose the credential header value: the
          // broker always overwrites it with the vault secret.
          delete headers.authorization;
          delete headers[validated.authHeader];
          headers[validated.authHeader] =
            validated.authScheme === "bearer" ? `Bearer ${secret}` : secret;

          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), timeoutMs);
          let response: Response;
          try {
            response = await fetchFn(validated.url.href, {
              method: validated.method,
              headers,
              body: validated.body,
              signal: controller.signal,
              redirect: "manual",
            });
          } catch (error) {
            const aborted =
              controller.signal.aborted ||
              (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError"));
            throw new BrokeredRequestError(aborted ? "timeout" : "unreachable");
          } finally {
            clearTimeout(timer);
          }

          const { text, truncated } = await readBodyCapped(response, maxResponseBytes);
          const responseHeaders: Record<string, string> = {};
          response.headers.forEach((value, name) => {
            responseHeaders[name] = scrubSecret(value, secret);
          });
          const result: BrokeredRequestResult = {
            status: response.status,
            headers: responseHeaders,
            body: scrubSecret(text, secret),
          };
          if (truncated) result.truncated = true;
          return result;
        });
      } catch (error) {
        if (error instanceof BrokeredRequestError) throw error;
        if (error instanceof SecretVaultUnavailableError) {
          throw new BrokeredRequestError("secret_unavailable");
        }
        throw new BrokeredRequestError("unreachable");
      }
    },
  };
}

export interface SecretBrokerServerOptions extends SecretBrokerOptions {
  /**
   * Optional shared token the agent must present. When configured, requests
   * without it answer 401. This gates broker access; it is not a product
   * secret and the broker never returns it.
   */
  brokerToken?: string;
}

function statusForReason(reason: BrokeredFailureReason): number {
  switch (reason) {
    case "invalid_request":
    case "host_not_allowed":
      return 400;
    case "secret_unavailable":
      return 503;
    case "timeout":
      return 504;
    case "unreachable":
      return 502;
  }
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function tokenMatches(request: IncomingMessage, expected: string | undefined): boolean {
  if (!expected) return true;
  const header = request.headers.authorization;
  const presented = typeof header === "string" && header.startsWith("Bearer ") ? header.slice(7) : "";
  return timingSafeEqual(digest(presented), digest(expected));
}

async function readRequestBody(request: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk as Uint8Array);
    total += buffer.byteLength;
    if (total > MAX_REQUEST_BODY_BYTES) return null;
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  if (response.headersSent) return;
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(payload));
}

/**
 * HTTP server for the broker: `POST /broker/execute` accepts a brokered
 * action spec (a ref, never a secret value) and returns only the scrubbed
 * result. Errors are sanitized `{ error, reason }` payloads.
 */
export function createSecretBrokerServer(options: SecretBrokerServerOptions): Server {
  const broker = createSecretBroker(options);
  const server = createServer((request, response) => {
    void (async () => {
      try {
        if (request.method === "GET" && request.url === "/health") {
          sendJson(response, 200, { status: "ok", broker: "secret" });
          return;
        }
        if (request.method !== "POST" || request.url !== "/broker/execute") {
          sendJson(response, 404, { error: "not found" });
          return;
        }
        if (!tokenMatches(request, options.brokerToken)) {
          sendJson(response, 401, { error: "unauthorized" });
          return;
        }
        const text = await readRequestBody(request);
        if (text === null) {
          sendJson(response, 413, { error: "brokered request failed", reason: "invalid_request" });
          return;
        }
        let spec: unknown;
        try {
          spec = JSON.parse(text) as unknown;
        } catch {
          sendJson(response, 400, { error: "brokered request failed", reason: "invalid_request" });
          return;
        }
        const result = await broker.execute(spec as BrokeredRequestSpec);
        sendJson(response, 200, result);
      } catch (error) {
        if (error instanceof BrokeredRequestError) {
          sendJson(response, statusForReason(error.reason), { error: error.message, reason: error.reason });
          return;
        }
        sendJson(response, 502, { error: "brokered request failed", reason: "unreachable" });
      }
    })();
  });
  return server;
}

/** True when a parsed request body tries to carry a secret value. */
export function hasSecretField(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  return Object.keys(value as Record<string, unknown>).some((key) => SECRET_FIELD_PATTERN.test(key));
}
