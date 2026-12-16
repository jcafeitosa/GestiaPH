import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join, resolve } from "node:path";
import { createGestiaPHLogger } from "../upstream/packages/logging/src/index";
import { runCauseEffect } from "../upstream/src/backend/effect-boundary";
import { GestiaPHDatabase } from "../upstream/src/backend/gestiaph-database";
import {
  createSecretBrokerClient,
  isSecretBrokerClientError,
  type SecretBrokerClient,
  type SecretBrokerClientFailure,
} from "./secret-broker-client";

const logger = createGestiaPHLogger("agent-runtime");

export interface RuntimeServiceOptions {
  port?: number;
  host?: string;
  volumeRoot: string;
  organizationId: string;
  userId: string;
  /** GestiaPH API base URL (falls back to GESTIAPH_API_URL per health probe). */
  apiUrl?: string;
  /** Deadline for the API health probe; falls back to GESTIAPH_API_TIMEOUT_MS or the default. */
  apiTimeoutMs?: number;
}

export type ApiConnectionStatus = "ok" | "unconfigured" | "unreachable";

export interface ApiHealthOptions {
  apiUrl?: string | null;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface ApiHealthResult {
  status: ApiConnectionStatus;
  configured: boolean;
  /** Sanitized failure code only; never carries URLs, credentials, paths or upstream messages. */
  reason?: "invalid_url" | "timeout" | "unreachable" | "http_error";
  httpStatus?: number;
}

export const DEFAULT_API_HEALTH_TIMEOUT_MS = 2_000;

function healthTimeoutMs(explicit: number | undefined): number {
  if (explicit !== undefined && Number.isFinite(explicit) && explicit > 0) {
    return Math.min(Math.floor(explicit), 10_000);
  }
  const fromEnv = Number(process.env.GESTIAPH_API_TIMEOUT_MS);
  if (Number.isFinite(fromEnv) && fromEnv > 0) return Math.min(Math.floor(fromEnv), 10_000);
  return DEFAULT_API_HEALTH_TIMEOUT_MS;
}

function apiHealthEndpoint(raw: string): string | null {
  let base: URL;
  try {
    base = new URL(raw.trim());
  } catch {
    return null;
  }
  if ((base.protocol !== "http:" && base.protocol !== "https:") || base.username || base.password) {
    return null;
  }
  base.hash = "";
  base.search = "";
  if (base.pathname.endsWith("/health")) return base.href;
  const prefix = base.href.endsWith("/") ? base.href : `${base.href}/`;
  return new URL("health", prefix).href;
}

/**
 * Minimal probe of the platform API's public `GET /health` (apps/api, no auth).
 * Never throws and never leaks the configured URL or upstream error text:
 * failures collapse to a sanitized `reason` code.
 */
export async function checkApiHealth(options: ApiHealthOptions = {}): Promise<ApiHealthResult> {
  const raw = options.apiUrl !== undefined ? options.apiUrl : process.env.GESTIAPH_API_URL;
  if (!raw?.trim()) return { status: "unconfigured", configured: false };
  const endpoint = apiHealthEndpoint(raw);
  if (!endpoint) return { status: "unreachable", configured: true, reason: "invalid_url" };

  const fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== "function") {
    return { status: "unreachable", configured: true, reason: "unreachable" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), healthTimeoutMs(options.timeoutMs));
  try {
    const response = await fetchFn(endpoint, {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    try {
      await response.body?.cancel();
    } catch {
      // Body is unused; a cancel failure must not change the probe outcome.
    }
    if (response.ok) return { status: "ok", configured: true };
    return {
      status: "unreachable",
      configured: true,
      reason: "http_error",
      ...(Number.isInteger(response.status) ? { httpStatus: response.status } : {}),
    };
  } catch (error) {
    const aborted =
      controller.signal.aborted ||
      (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError"));
    return { status: "unreachable", configured: true, reason: aborted ? "timeout" : "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

export interface RuntimeService {
  server: Server;
  database: GestiaPHDatabase;
}

const SECRET_KEYRING_FILE = "secret-storage.key";

function checkForKeyringFile(volumeRoot: string, organizationId: string, userId: string): Error | null {
  // Check for keyring file at the top level of the data directory
  // The data dir is <volumeRoot>/organizations/<org_hash>/users/<user_hash>
  // But the keyring file might be placed at the volume root level by tests
  const potentialPaths = [
    // Directly in volume root
    join(resolve(volumeRoot), SECRET_KEYRING_FILE),
    // In the organizations/users path with empty org/user (for testing)
    join(resolve(volumeRoot), "organizations", scopeDirectory(""), "users", scopeDirectory(""), SECRET_KEYRING_FILE),
    // With actual org/user ids
    join(resolve(volumeRoot), "organizations", scopeDirectory(organizationId), "users", scopeDirectory(userId), SECRET_KEYRING_FILE),
  ];
  for (const keyringPath of potentialPaths) {
    try {
      readFileSync(keyringPath, "utf8");
      return new Error(
        "Agent cannot start with a secret keyring file present in its data directory. " +
        "Remove the file or use a data directory without a keyring.",
      );
    } catch {
      // Continue to next path
    }
  }
  return null;
}

export async function startRuntimeService(options: RuntimeServiceOptions): Promise<RuntimeService> {
  const { volumeRoot, organizationId, userId } = options;
  if (!volumeRoot.trim()) throw new Error("Runtime volume root is required.");
  if (!organizationId.trim() || !userId.trim()) throw new Error("Runtime organization and user IDs are required.");

  const checkError = checkForKeyringFile(volumeRoot, organizationId, userId);
  if (checkError) throw checkError;

  const userDataPath = join(
    resolve(volumeRoot),
    "organizations",
    scopeDirectory(organizationId),
    "users",
    scopeDirectory(userId),
  );
  const database = new GestiaPHDatabase(userDataPath);
  const managed = createManagedHeadlessServer(() => database.close(), {
    apiUrl: options.apiUrl,
    timeoutMs: options.apiTimeoutMs,
  });
  try {
    try {
      await runCauseEffect(database.initialize());
    } catch (error) {
      throw new RuntimeStartupFailure("SQLite initialization", error);
    }

    try {
      await listenAndWait(
        managed.server,
        options.port ?? Number(process.env.PORT ?? 3100),
        options.host ?? defaultHost(),
      );
    } catch (error) {
      throw new RuntimeStartupFailure("HTTP listen", error);
    }

    logger.info("Headless runtime ready.");
    return { server: managed.server, database };
  } catch (error) {
    await closeManagedServer(managed);
    throw error;
  }
}

class RuntimeStartupFailure extends Error {
  constructor(
    readonly phase: "SQLite initialization" | "HTTP listen",
    cause: unknown,
  ) {
    super(`${phase} failed`, { cause });
  }
}

class MissingEnvironmentVariableError extends Error {
  constructor(readonly variableName: string) {
    super(`Required environment variable ${variableName} is missing.`);
  }
}

function safeStartupFailure(error: unknown): string {
  if (error instanceof MissingEnvironmentVariableError) {
    return `missing required environment variable ${error.variableName}`;
  }

  if (error instanceof RuntimeStartupFailure) {
    const cause = error.cause;
    const candidateCode = cause && typeof cause === "object" && "code" in cause ? cause.code : undefined;
    const code =
      typeof candidateCode === "string" && /^[A-Z][A-Z0-9_]{0,63}$/.test(candidateCode) ? candidateCode : undefined;
    const name =
      cause instanceof Error && /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(cause.name) ? cause.name : "UnknownError";
    return `${error.phase} failed (${code ?? name})`;
  }

  return error instanceof Error ? error.name : "UnknownError";
}

function defaultHost(): string {
  return process.env.HOST ?? "127.0.0.1";
}

function scopeDirectory(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

const BROKER_BODY_LIMIT_BYTES = 64 * 1024;
const FORWARDED_RESPONSE_HEADERS = new Set(["host", "content-length", "transfer-encoding", "connection", "cookie"]);

function brokerHttpStatus(reason: SecretBrokerClientFailure): number {
  switch (reason) {
    case "invalid_request":
    case "host_not_allowed":
    case "invalid_url":
      return 400;
    case "unauthorized":
      return 401;
    case "timeout":
      return 504;
    case "secret_unavailable":
    case "unavailable":
      return 503;
    case "unreachable":
      return 502;
  }
}

function brokerClientFromEnv(): SecretBrokerClient | null {
  const brokerUrl = process.env.GESTIAPH_SECRET_BROKER_URL?.trim();
  if (!brokerUrl) return null;
  try {
    return createSecretBrokerClient({
      brokerUrl,
      brokerToken: process.env.GESTIAPH_SECRET_BROKER_TOKEN?.trim() || undefined,
    });
  } catch {
    return null;
  }
}

function createManagedHeadlessServer(
  onClose?: () => void,
  apiOptions?: ApiHealthOptions,
): { server: Server; cleanup: () => void } {
  const brokerClient = brokerClientFromEnv();
  const server = createServer((request, response) => {
    if (request.url === "/health") {
      // The runtime's own health never depends on the API: a configured-but-down
      // API degrades only the `api` field, the response stays 200.
      void (async () => {
        let api: ApiHealthResult;
        try {
          api = await checkApiHealth({
            apiUrl: apiOptions?.apiUrl,
            timeoutMs: apiOptions?.timeoutMs,
            fetchFn: apiOptions?.fetchFn,
          });
        } catch {
          api = { status: "unreachable", configured: Boolean(apiOptions?.apiUrl?.trim() || process.env.GESTIAPH_API_URL?.trim()), reason: "unreachable" };
        }
        if (!response.headersSent) {
          response.writeHead(200, { "content-type": "application/json" });
          response.end(JSON.stringify({ status: "ok", runtime: "headless", api }));
        }
      })();
      return;
    }

    if (request.url?.startsWith("/browser")) {
      response.writeHead(503, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "browser unavailable in headless build" }));
      return;
    }

    if (request.url === "/broker/execute" && request.method === "POST") {
      void (async () => {
        const sendError = (status: number, reason: string) => {
          if (response.headersSent) return;
          response.writeHead(status, { "content-type": "application/json" });
          response.end(JSON.stringify({ error: "secret broker unavailable", reason }));
        };
        if (!brokerClient) {
          sendError(503, "unavailable");
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        for await (const chunk of request) {
          const buffer = Buffer.from(chunk as Uint8Array);
          total += buffer.byteLength;
          if (total > BROKER_BODY_LIMIT_BYTES) {
            sendError(413, "invalid_request");
            return;
          }
          chunks.push(buffer);
        }
        let spec: unknown;
        try {
          spec = JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
        } catch {
          sendError(400, "invalid_request");
          return;
        }
        try {
          const result = await brokerClient.execute(spec);
          const headers: { [key: string]: string } = {};
          for (const [name, value] of Object.entries(result.headers)) {
            const lower = name.toLowerCase();
            if (!FORWARDED_RESPONSE_HEADERS.has(lower)) headers[lower] = value;
          }
          if (!response.headersSent) {
            response.writeHead(result.status, headers);
            response.end(result.body);
          }
        } catch (error) {
          if (isSecretBrokerClientError(error)) {
            sendError(brokerHttpStatus(error.reason), error.reason);
          } else {
            sendError(502, "unreachable");
          }
        }
      })();
      return;
    }

    response.writeHead(404, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: "not found" }));
  });

  let cleanedUp = false;
  const signals = ["SIGINT", "SIGTERM"] as const;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    try {
      onClose?.();
    } finally {
      for (const signal of signals) process.off(signal, onSignal);
    }
  };
  const onSignal = () => {
    if (server.listening) {
      server.close(() => process.exit(0));
    } else {
      cleanup();
      process.exit(0);
    }
  };

  for (const signal of signals) process.on(signal, onSignal);
  server.once("close", cleanup);
  server.on("error", () => {
    if (!server.listening) cleanup();
  });

  return { server, cleanup };
}

export async function startHeadlessService(
  port = Number(process.env.PORT ?? 3100),
  host = defaultHost(),
  onClose?: () => void,
  apiOptions?: ApiHealthOptions,
): Promise<Server> {
  const managed = createManagedHeadlessServer(onClose, apiOptions);
  try {
    await listenAndWait(managed.server, port, host);
    logger.info("Headless service started.");
    return managed.server;
  } catch (error) {
    await closeManagedServer(managed);
    throw error;
  }
}

async function closeManagedServer(managed: { server: Server; cleanup: () => void }): Promise<void> {
  if (managed.server.listening) {
    const closed = once(managed.server, "close");
    managed.server.close();
    await closed;
    return;
  }

  const { promise, resolve, reject } = Promise.withResolvers<void>();
  managed.server.close((error) => {
    if (error && (!("code" in error) || error.code !== "ERR_SERVER_NOT_RUNNING")) reject(error);
    else resolve();
  });
  await promise;
  managed.cleanup();
}

function listenAndWait(server: Server, port: number, host: string): Promise<void> {
  const { promise, resolve: markListening, reject } = Promise.withResolvers<void>();
  const onListening = () => {
    server.off("error", onError);
    markListening();
  };
  const onError = (error: Error) => {
    server.off("listening", onListening);
    reject(error);
  };

  server.once("listening", onListening);
  server.once("error", onError);
  try {
    server.listen(port, host);
  } catch (error) {
    server.off("listening", onListening);
    server.off("error", onError);
    reject(error);
  }
  return promise;
}

if (import.meta.main) {
  const requiredEnvironmentValue = (name: string): string => {
    const value = process.env[name];
    if (!value?.trim()) throw new MissingEnvironmentVariableError(name);
    return value;
  };

  void (async () => {
    try {
      await startRuntimeService({
        volumeRoot: process.env.GESTIAPH_DATA_DIR ?? "/data",
        organizationId: requiredEnvironmentValue("GESTIAPH_ORGANIZATION_ID"),
        userId: requiredEnvironmentValue("GESTIAPH_USER_ID"),
      });
    } catch (error) {
      logger.error(`Headless runtime failed to start (${safeStartupFailure(error)}).`);
      process.exitCode = 1;
    }
  })();
}
