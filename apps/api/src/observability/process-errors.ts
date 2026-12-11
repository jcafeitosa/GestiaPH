/**
 * Process-level fault handlers. An uncaught exception or an unhandled promise rejection leaves the
 * process in an unknown state: it is logged as one structured line and the process exits with code 1,
 * so the supervisor (compose, systemd) restarts it. Without this, the failure prints unstructured text.
 */
import { logError } from "./logger.ts";

type ProcessLike = {
  on: (event: "uncaughtException" | "unhandledRejection", listener: (reason: unknown) => void) => unknown;
};

export function installProcessErrorHandlers(
  proc: ProcessLike = process,
  exit: (code: number) => void = (code) => process.exit(code),
  /**
   * Graceful drain (stop admitting requests, finish in-flight ones such as Wompi webhooks, close the pool).
   * Used for an unhandled rejection, where the process is still able to run it. An uncaught exception leaves
   * the process in an unknown state, so it exits at once.
   */
  drain?: () => Promise<unknown>,
): void {
  let failing = false;
  const fatal = (msg: string, graceful: boolean) => (reason: unknown) => {
    // A second fault while exiting must not loop.
    if (failing) return;
    failing = true;
    logError(msg, {}, reason);
    if (graceful && drain) {
      // Exit 1 whether the drain succeeds or fails: the fault itself is the failure.
      void Promise.resolve()
        .then(drain)
        .catch((err: unknown) => logError("fault_drain_failed", {}, err))
        .finally(() => exit(1));
      return;
    }
    exit(1);
  };
  proc.on("uncaughtException", fatal("uncaught_exception", false));
  proc.on("unhandledRejection", fatal("unhandled_rejection", true));
}
