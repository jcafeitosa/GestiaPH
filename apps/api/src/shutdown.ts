// Graceful shutdown with one deadline covering server drain and database-pool closure.
import { errorFields } from "./observability/logger.ts";

export type ShutdownDeps = {
  stopServer: () => Promise<unknown>;
  closePool: () => Promise<unknown>;
  exit: (code: number) => void;
  log: (event: string, fields?: Record<string, unknown>) => void;
  timeoutMs: number;
};

export type Shutdown = (signal: string, fatal?: boolean) => Promise<number>;

type Step = { ok: true } | { ok: false; timeout: boolean; error?: unknown };

function withinDeadline(action: () => Promise<unknown>, deadline: number): Promise<Step> {
  const remaining = Math.max(0, deadline - Date.now());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<Step>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, timeout: true }), remaining);
  });
  const running = Promise.resolve().then(action).then(
    () => ({ ok: true }) as Step,
    (error: unknown) => ({ ok: false, timeout: false, error }),
  );
  return Promise.race([running, timedOut]).finally(() => clearTimeout(timer));
}

export function createShutdown(deps: ShutdownDeps): Shutdown {
  let run: Promise<number> | undefined;
  let fatalFailure = false;
  return (signal, fatal = false) => {
    fatalFailure ||= fatal;
    run ??= (async () => {
      const deadline = Date.now() + deps.timeoutMs;
      deps.log("shutdown_started", { signal, timeout_ms: deps.timeoutMs });
      let code = 0;
      const stopped = await withinDeadline(deps.stopServer, deadline);
      if (!stopped.ok) {
        code = 1;
        deps.log(stopped.timeout ? "shutdown_drain_timeout" : "shutdown_server_failed",
          stopped.timeout ? { timeout_ms: deps.timeoutMs } : errorFields(stopped.error));
      } else {
        deps.log("shutdown_server_drained");
      }

      const closed = await withinDeadline(deps.closePool, deadline);
      if (!closed.ok) {
        code = 1;
        deps.log(closed.timeout ? "shutdown_pool_timeout" : "shutdown_pool_failed",
          closed.timeout ? { timeout_ms: deps.timeoutMs } : errorFields(closed.error));
      } else {
        deps.log("shutdown_pool_closed");
      }
      if (fatalFailure) code = 1;
      if (!fatalFailure) deps.exit(code);
      return code;
    })();
    return run;
  };
}

export type SignalSource = {
  on(event: "SIGTERM" | "SIGINT", listener: () => void): unknown;
};

export function installShutdownHandlers(shutdown: Shutdown, source: SignalSource): void {
  source.on("SIGTERM", () => void shutdown("SIGTERM"));
  source.on("SIGINT", () => void shutdown("SIGINT"));
}
