// Frame loop for MRZ capture, as a pure state machine. Every timestamp is passed in (injected clock), so the tests
// use a simulated clock and no timers. A frame that fails is retried with the next frame until the attempt budget
// or the time budget runs out. Only the outcome code is kept in the state, never the OCR text or the image.
import type { IdDocumentErrorCode, IdDocumentResult } from "@gestiaph/contracts/id-document";

/** Frames tried before the user is told to try again. */
export const MRZ_MAX_ATTEMPTS = 12;
/** Wall-clock budget for one "Leer cédula digital" action. */
export const MRZ_TIMEOUT_MS = 15_000;

export type MrzLoopState =
  | { phase: "reading"; attempts: number; startedAt: number; lastError: IdDocumentErrorCode | null }
  | { phase: "done"; attempts: number }
  | { phase: "failed"; attempts: number; reason: "timeout" | "max_attempts"; lastError: IdDocumentErrorCode | null };

export type MrzLoopLimits = { maxAttempts: number; timeoutMs: number };

export const DEFAULT_MRZ_LIMITS: MrzLoopLimits = { maxAttempts: MRZ_MAX_ATTEMPTS, timeoutMs: MRZ_TIMEOUT_MS };

export function startMrzLoop(now: number): MrzLoopState {
  return { phase: "reading", attempts: 0, startedAt: now, lastError: null };
}

/** True when another frame should be captured and recognized. */
export function shouldCaptureFrame(
  state: MrzLoopState,
  now: number,
  limits: MrzLoopLimits = DEFAULT_MRZ_LIMITS,
): boolean {
  return state.phase === "reading" && now - state.startedAt < limits.timeoutMs && state.attempts < limits.maxAttempts;
}

/**
 * Applies the outcome of one frame. A result that arrives after the time budget is not accepted: the loop has
 * already failed by timeout. Once done or failed the state does not change.
 */
export function applyMrzFrame(
  state: MrzLoopState,
  result: IdDocumentResult,
  now: number,
  limits: MrzLoopLimits = DEFAULT_MRZ_LIMITS,
): MrzLoopState {
  if (state.phase !== "reading") return state;
  if (now - state.startedAt >= limits.timeoutMs) {
    return { phase: "failed", attempts: state.attempts, reason: "timeout", lastError: state.lastError };
  }
  const attempts = state.attempts + 1;
  if (result.ok) return { phase: "done", attempts };
  const lastError = result.error;
  if (attempts >= limits.maxAttempts) {
    return { phase: "failed", attempts, reason: "max_attempts", lastError };
  }
  return { phase: "reading", attempts, startedAt: state.startedAt, lastError };
}

/** Marks the loop failed by timeout when no frame arrived in time (a tick with no OCR result). */
export function expireMrzLoop(
  state: MrzLoopState,
  now: number,
  limits: MrzLoopLimits = DEFAULT_MRZ_LIMITS,
): MrzLoopState {
  if (state.phase !== "reading" || now - state.startedAt < limits.timeoutMs) return state;
  return { phase: "failed", attempts: state.attempts, reason: "timeout", lastError: state.lastError };
}
