/**
 * Structured server log (PLAT-20/22): one redacted JSON line per event.
 *
 * Every non-request log in the API goes through here so that operators can parse one format and so that
 * personal data never reaches a log. Fields pass through `redactForLog`; error causes are reduced to
 * name, redacted message and a short redacted stack.
 */
import { redactForLog, redactText } from "./redact.ts";

export type LogLevel = "info" | "warn" | "error";

const STACK_LINES = 8;

/** Reduces any thrown value to loggable fields. Never includes the raw error object. */
export function errorFields(error: unknown): { error_name: string; error_message: string; error_stack?: string } {
  if (error instanceof Error) {
    const stack = error.stack
      ?.split("\n")
      .slice(0, STACK_LINES)
      .map((line) => redactText(line))
      .join("\n");
    return { error_name: error.name, error_message: redactText(error.message), ...(stack ? { error_stack: stack } : {}) };
  }
  return { error_name: "NonError", error_message: redactText(String(error)) };
}

export function logLine(level: LogLevel, msg: string, fields: Record<string, unknown> = {}, now: Date = new Date()): string {
  // Reserved keys come last so a caller cannot overwrite them.
  return JSON.stringify({ ...(redactForLog(fields) as Record<string, unknown>), ts: now.toISOString(), level, msg });
}

function emit(level: LogLevel, msg: string, fields?: Record<string, unknown>): void {
  // info goes to stdout, warn and error to stderr (the console methods); the container runtime collects both.
  const line = logLine(level, msg, fields);
  if (level === "info") console.info(line);
  else if (level === "warn") console.warn(line);
  else console.error(line);
}

export const logInfo = (msg: string, fields?: Record<string, unknown>) => emit("info", msg, fields);
export const logWarn = (msg: string, fields?: Record<string, unknown>) => emit("warn", msg, fields);
/** `cause` (when given) is expanded with `errorFields`. */
export const logError = (msg: string, fields?: Record<string, unknown>, cause?: unknown) =>
  emit("error", msg, cause === undefined ? fields : { ...fields, ...errorFields(cause) });
