// M19 decision support for the M53 anti-fraud module (pure rules, no I/O). The model returns structured JSON only:
// a score, a severity and at most five coded reasons. Anything else is refused (fail closed), never partially kept.
// The request carries an opaque subject id and minimal features; it has no tools and no free text.
import { minimizePii } from "./ai-rules.ts";

export const DECISION_SEVERITIES = ["low", "medium", "high"] as const;
export type DecisionSeverity = (typeof DECISION_SEVERITIES)[number];

export const MAX_DECISION_REASONS = 5;
export const MAX_REASON_SUMMARY_LENGTH = 160;
export const REASON_CODE_RE = /^[a-z0-9_]{3,40}$/;
export const MAX_FEATURE_STRING_LENGTH = 40;
export const MAX_FEATURES = 50;
export const MAX_DECISION_OUTPUT_TOKENS = 512;

export const DECISION_TIMEOUT_DEFAULT_MS = 8000;
export const DECISION_TIMEOUT_MAX_MS = 30000;

/** Internal instruction for the fraud purpose. Asks for JSON only; the parser enforces the schema on the reply. */
export const DECISION_SYSTEM_PROMPT =
  "You support an anti-fraud review for a Colombian property administration. Use only the features in the user message. " +
  "Reply with one JSON object and nothing else, with exactly the keys score (number 0 to 1), severity (low, medium or " +
  "high) and reasons (at most 5 objects, each with exactly code matching ^[a-z0-9_]{3,40}$ and summary of at most 160 " +
  "characters, with no personal data). Do not state a legal conclusion.";

export type DecisionSupportOutput = {
  score: number;
  severity: DecisionSeverity;
  reasons: Array<{ code: string; summary: string }>;
};

export type DecisionFeatureValue = number | string;

export type DecisionSupportRequest = {
  /** Opaque id of the subject under review (a UUID chosen by the caller, never a document number). */
  subjectId: string;
  features: Record<string, DecisionFeatureValue>;
  /** Milliseconds; default DECISION_TIMEOUT_DEFAULT_MS, at most DECISION_TIMEOUT_MAX_MS. */
  timeoutMs?: number;
};

export type DecisionInputError =
  | "invalid_body"
  | "invalid_subject_id"
  | "invalid_features"
  | "features_not_minimized"
  | "invalid_timeout";

export type DecisionInput = {
  subjectId: string;
  features: Record<string, DecisionFeatureValue>;
  timeoutMs: number;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}

/** True only when the object has exactly the allowed keys: no missing key and no extra key. */
function hasExactKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = Object.keys(value);
  return keys.length === allowed.length && allowed.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

/** True when the PII minimizer finds nothing to redact (e-mail, celular, document number). */
function isMinimized(text: string): boolean {
  return Object.values(minimizePii(text).redactions).every((n) => n === 0);
}

function codePoints(text: string): number {
  return Array.from(text).length;
}

/** Resolves the timeout for a request: default when absent, refused when not an integer in 1..30000. */
export function resolveDecisionTimeoutMs(value: unknown): { ok: true; value: number } | { ok: false; error: "invalid_timeout" } {
  if (value === undefined) return { ok: true, value: DECISION_TIMEOUT_DEFAULT_MS };
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > DECISION_TIMEOUT_MAX_MS) {
    return { ok: false, error: "invalid_timeout" };
  }
  return { ok: true, value };
}

/**
 * Validates a decision-support request before any provider call. String features and keys longer than 40 characters
 * or carrying PII are refused with featuresNotMinimized; the values are never redacted and sent on.
 */
export function validateDecisionSupportInput(
  body: unknown,
): { ok: true; value: DecisionInput } | { ok: false; error: DecisionInputError } {
  if (!isPlainObject(body)) return { ok: false, error: "invalid_body" };
  const { subjectId, features, timeoutMs } = body;
  if (typeof subjectId !== "string" || !UUID_RE.test(subjectId)) return { ok: false, error: "invalid_subject_id" };
  if (!isPlainObject(features)) return { ok: false, error: "invalid_features" };
  const entries = Object.entries(features);
  if (entries.length > MAX_FEATURES) return { ok: false, error: "invalid_features" };

  const clean: Record<string, DecisionFeatureValue> = {};
  for (const [key, value] of entries) {
    if (codePoints(key) > MAX_FEATURE_STRING_LENGTH || !isMinimized(key)) return { ok: false, error: "features_not_minimized" };
    if (typeof value === "number") {
      if (!Number.isFinite(value)) return { ok: false, error: "invalid_features" };
      // A number can carry a document or phone number too: reject long digit runs and anything the minimizer flags.
      const digits = String(value);
      if (!isMinimized(digits) || /\d{6,}/.test(digits)) return { ok: false, error: "features_not_minimized" };
    } else if (typeof value === "string") {
      if (codePoints(value) > MAX_FEATURE_STRING_LENGTH || !isMinimized(value)) return { ok: false, error: "features_not_minimized" };
    } else {
      return { ok: false, error: "invalid_features" };
    }
    clean[key] = value;
  }

  const timeout = resolveDecisionTimeoutMs(timeoutMs);
  if (!timeout.ok) return { ok: false, error: timeout.error };
  return { ok: true, value: { subjectId, features: clean, timeoutMs: timeout.value } };
}

export type DecisionParseResult = { ok: true; value: DecisionSupportOutput } | { ok: false; error: "invalid_output" };

const INVALID_OUTPUT: DecisionParseResult = { ok: false, error: "invalid_output" };

/**
 * Parses the provider text against the decision schema. Fail closed: malformed JSON, extra or missing keys, a score
 * outside 0..1, an unknown severity, more than five reasons, a code outside ^[a-z0-9_]{3,40}$, a summary over 160
 * characters or with PII-like content (e-mail, 7+ digit run, Colombian celular) all return invalidOutput. The value
 * returned is rebuilt field by field, so no extra property survives.
 */
export function parseDecisionSupportOutput(text: string): DecisionParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return INVALID_OUTPUT;
  }
  if (!isPlainObject(raw) || !hasExactKeys(raw, ["score", "severity", "reasons"])) return INVALID_OUTPUT;

  const { score, severity, reasons } = raw;
  if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 1) return INVALID_OUTPUT;
  if (typeof severity !== "string" || !(DECISION_SEVERITIES as readonly string[]).includes(severity)) return INVALID_OUTPUT;
  if (!Array.isArray(reasons) || reasons.length > MAX_DECISION_REASONS) return INVALID_OUTPUT;

  const parsedReasons: Array<{ code: string; summary: string }> = [];
  for (const item of reasons) {
    if (!isPlainObject(item) || !hasExactKeys(item, ["code", "summary"])) return INVALID_OUTPUT;
    const { code, summary } = item;
    if (typeof code !== "string" || !REASON_CODE_RE.test(code) || !isMinimized(code)) return INVALID_OUTPUT;
    if (typeof summary !== "string" || codePoints(summary) > MAX_REASON_SUMMARY_LENGTH || !isMinimized(summary)) {
      return INVALID_OUTPUT;
    }
    parsedReasons.push({ code, summary });
  }

  return { ok: true, value: { score, severity: severity as DecisionSeverity, reasons: parsedReasons } };
}
