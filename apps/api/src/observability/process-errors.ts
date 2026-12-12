/**
 * Process-level fault handlers. An uncaught exception or an unhandled promise rejection leaves the
 * process in an unknown state: it is logged as one structured line and the process exits with code 1,
 * so the supervisor (compose, systemd) restarts it. Without this, the failure prints unstructured text.
 */
/**
 * Process-level fault handlers. An uncaught exception or unhandled rejection leaves the process in an unknown state.
 */
import { logError } from "./logger.ts";

type ProcessLike = {
  on: (event: "uncaughtException" | "unhandledRejection", listener: (reason: unknown) => void) => unknown;
};

function safeLog(message: string, reason?: unknown): void {
  try {
    logError(message, {}, reason);
  } catch {
    // Logging must never prevent termination after a fatal process error.
  }
}

export function installProcessErrorHandlers(
  proc: ProcessLike = process,
  exit: (code: number) => void = (code) => process.exit(code),
  drain?: () => Promise<unknown>,
): void {
  let failing = false;
  const fatal = (msg: string, graceful: boolean) => (reason: unknown) => {
    if (failing) return;
    failing = true;
    safeLog(msg, reason);
    if (graceful && drain) {
      void Promise.resolve()
        .then(drain)
        .catch((err: unknown) => safeLog("fault_drain_failed", err))
        .finally(() => exit(1));
      return;
    }
    exit(1);
  };
  proc.on("uncaughtException", fatal("uncaught_exception", false));
  proc.on("unhandledRejection", fatal("unhandled_rejection", true));
}
