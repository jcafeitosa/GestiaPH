import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { join, resolve } from "node:path";
import { createGestiaPHLogger } from "../upstream/packages/logging/src/index";
import { runCauseEffect } from "../upstream/src/backend/effect-boundary";
import { GestiaPHDatabase } from "../upstream/src/backend/gestiaph-database";

const logger = createGestiaPHLogger("agent-runtime");

export interface RuntimeServiceOptions {
  port?: number;
  host?: string;
  volumeRoot: string;
  organizationId: string;
  userId: string;
}

export interface RuntimeService {
  server: Server;
  database: GestiaPHDatabase;
}

export async function startRuntimeService(options: RuntimeServiceOptions): Promise<RuntimeService> {
  const { volumeRoot, organizationId, userId } = options;
  if (!volumeRoot.trim()) throw new Error("Runtime volume root is required.");
  if (!organizationId.trim() || !userId.trim()) throw new Error("Runtime organization and user IDs are required.");

  const userDataPath = join(
    resolve(volumeRoot),
    "organizations",
    scopeDirectory(organizationId),
    "users",
    scopeDirectory(userId),
  );
  const database = new GestiaPHDatabase(userDataPath);
  const managed = createManagedHeadlessServer(() => database.close());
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

function createManagedHeadlessServer(onClose?: () => void): { server: Server; cleanup: () => void } {
  const server = createServer((request, response) => {
    if (request.url === "/health") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ status: "ok", runtime: "headless" }));
      return;
    }

    if (request.url?.startsWith("/browser")) {
      response.writeHead(503, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "browser unavailable in headless build" }));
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
): Promise<Server> {
  const managed = createManagedHeadlessServer(onClose);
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
