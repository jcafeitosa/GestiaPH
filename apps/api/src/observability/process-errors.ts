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
): void {
  let failing = false;
  const fatal = (msg: string) => (reason: unknown) => {
    // A second fault while exiting must not loop.
    if (failing) return;
    failing = true;
    logError(msg, {}, reason);
    exit(1);
  };
  proc.on("uncaughtException", fatal("uncaught_exception"));
  proc.on("unhandledRejection", fatal("unhandled_rejection"));
}
