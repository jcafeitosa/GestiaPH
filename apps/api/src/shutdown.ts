// Graceful shutdown for the HTTP process. On the first SIGTERM or SIGINT the server stops accepting connections and
// waits for in-flight requests (Wompi webhooks included) to finish, then the database pool is closed.
// Order: stopServer -> drain (bounded by timeoutMs) -> closePool. Exit 0 when both steps finish; exit 1 when the drain
// exceeds timeoutMs or any step fails. Compose sends SIGKILL after stop_grace_period, which is the hard backstop.
// Dependencies are injected so the sequence is testable without a server, a database or a real process.

export type ShutdownDeps = {
  /**
   * Stops accepting connections and resolves once in-flight requests have finished. On Bun, Elysia's app.stop()
   * does both: the returned promise settles only after the active requests complete.
   */
  stopServer: () => Promise<unknown>;
  /** Closes the database pool. Called after the drain finishes, or after the drain times out. */
  closePool: () => Promise<unknown>;
  exit: (code: number) => void;
  log: (message: string) => void;
  /** Drain budget in milliseconds, from SHUTDOWN_TIMEOUT_MS. */
  timeoutMs: number;
};

/** Runs the shutdown once for the process and resolves with the exit code it used. */
export type Shutdown = (signal: string) => Promise<number>;

type DrainOutcome = "drained" | "timeout";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function drain(stopping: Promise<unknown>, timeoutMs: number): Promise<DrainOutcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<DrainOutcome>((resolve) => {
    timer = setTimeout(() => resolve("timeout"), timeoutMs);
  });
  const drained = stopping.then((): DrainOutcome => "drained");
  try {
    return await Promise.race([drained, timedOut]);
  } finally {
    clearTimeout(timer);
  }
}

async function execute(deps: ShutdownDeps, signal: string): Promise<number> {
  deps.log(`${signal} received: stopping the server, draining in-flight requests (budget ${deps.timeoutMs} ms)`);
  let code = 0;

  // A stopServer that throws synchronously becomes a rejected step, handled below like any other failure.
  const stopping = Promise.resolve().then(() => deps.stopServer());
  try {
    const outcome = await drain(stopping, deps.timeoutMs);
    if (outcome === "timeout") {
      deps.log(`in-flight requests did not drain within ${deps.timeoutMs} ms: closing the pool and exiting with 1`);
      code = 1;
    } else {
      deps.log("in-flight requests drained");
    }
  } catch (error) {
    deps.log(`stopping the server failed: ${errorMessage(error)}`);
    code = 1;
  }

  try {
    await deps.closePool();
    deps.log("database pool closed");
  } catch (error) {
    deps.log(`closing the database pool failed: ${errorMessage(error)}`);
    code = 1;
  }

  return code;
}

/**
 * Returns the shutdown handler. The first call runs the sequence and exits the process through deps.exit; every later
 * call (a second signal, or SIGINT after SIGTERM) returns the first run's result and does nothing else.
 */
export function createShutdown(deps: ShutdownDeps): Shutdown {
  let run: Promise<number> | undefined;
  return (signal) => {
    run ??= execute(deps, signal).then((code) => {
      deps.exit(code);
      return code;
    });
    return run;
  };
}

/** Minimal process surface needed to receive termination signals. */
export type SignalSource = {
  on(event: "SIGTERM" | "SIGINT", listener: () => void): unknown;
};

/** Routes SIGTERM and SIGINT to the shutdown handler. Repeated signals are absorbed by createShutdown. */
export function installShutdownHandlers(shutdown: Shutdown, source: SignalSource): void {
  source.on("SIGTERM", () => void shutdown("SIGTERM"));
  source.on("SIGINT", () => void shutdown("SIGINT"));
}
