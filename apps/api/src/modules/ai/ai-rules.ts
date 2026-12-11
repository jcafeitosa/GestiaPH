// M19 IA PR 1: pure rules. No I/O, no database; the clock enters only through the `now` argument.
// Scope: provider seam, run ledger, per-tenant daily budget, PII minimizer, draft-only outbound results.
import { Role, type RoleId } from "../../auth/roles.ts";
import { LLM_MODELS, type LlmModelId } from "../../integrations/ai/models.ts";

export const AI_PURPOSES = ["reply", "classify", "summarize", "portero", "fraud_risk_assessment"] as const;
export type AiPurpose = (typeof AI_PURPOSES)[number];

/** Purpose of the M53 anti-fraud decision support (structured output, no tools). Has its own budget column. */
export const FRAUD_RISK_PURPOSE = "fraud_risk_assessment" as const;

/** Purposes reachable through POST /v1/ai/ask. The fraud purpose is reached only through runDecisionSupport. */
export const ASK_PURPOSES = AI_PURPOSES.filter((p): p is Exclude<AiPurpose, typeof FRAUD_RISK_PURPOSE> => p !== FRAUD_RISK_PURPOSE);
export type AskPurpose = (typeof ASK_PURPOSES)[number];

/**
 * Which ai_budget column and which ai_run rows a budget counts. "ask" is the general budget (daily_token_limit, every
 * purpose except fraud_risk_assessment). "fraud_risk" is the decision-support budget (fraud_risk_daily_token_limit,
 * only fraud_risk_assessment rows). The two budgets never share tokens.
 */
export type BudgetScope = "ask" | "fraud_risk";

// Who may ask the assistant (PR 1 scope). Usage metadata is admin only.
export const AI_ASK_ROLES: readonly RoleId[] = [Role.ADMIN_PH, Role.PRESIDENTE_CONSEJO];
export const AI_USAGE_ROLES: readonly RoleId[] = [Role.ADMIN_PH];

export const MAX_QUESTION_LENGTH = 2000;
export const MAX_OUTPUT_TOKENS = 1024;

// Day boundary for the daily token budget. Value of the CO package (spec M19 §8). A per-tenant zone comes with
// jurisdiction_rule, which is not in PR 1.
export const BUDGET_TIME_ZONE = "America/Bogota";

export const DEFAULT_MODEL_BY_PURPOSE: Record<AiPurpose, LlmModelId> = {
  reply: LLM_MODELS.sonnet,
  classify: LLM_MODELS.haiku,
  summarize: LLM_MODELS.sonnet,
  portero: LLM_MODELS.haiku,
  fraud_risk_assessment: LLM_MODELS.haiku,
};

// ---------------------------------------------------------------------------------------------------------------------
// Budget guard (spec M19 ADR-013 quota, T-12). Fail closed.
// ---------------------------------------------------------------------------------------------------------------------

export type BudgetDecision = { ok: true } | { ok: false; error: "ai_disabled" | "budget_exhausted" };

/**
 * `dailyTokenLimit` is the ai_budget value for the tenant: null or undefined when the row is missing or the limit is
 * NULL. Without a configured limit no call is allowed (aiDisabled). With a limit, the run is refused once the tokens
 * already used today reach it (budgetExhausted).
 */
export function budgetDecision(dailyTokenLimit: number | null | undefined, tokensUsedToday: number): BudgetDecision {
  if (dailyTokenLimit === null || dailyTokenLimit === undefined || !Number.isInteger(dailyTokenLimit) || dailyTokenLimit < 0) {
    return { ok: false, error: "ai_disabled" };
  }
  if (tokensUsedToday >= dailyTokenLimit) return { ok: false, error: "budget_exhausted" };
  return { ok: true };
}

/**
 * Instant at which the budget day starts in `timeZone` (local midnight). Computed from Intl, with no offset constant,
 * so it stays right across offset changes. Two passes resolve the offset at the start instant itself.
 */
export function budgetDayStart(now: Date, timeZone: string = BUDGET_TIME_ZONE): Date {
  const dayParts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  const [year = 1970, month = 1, day = 1] = dayParts;
  const wallFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  // Wall-clock reading of `instant` in the zone, expressed as if it were UTC.
  const wallAsUtc = (instant: number): number => {
    const parts: Record<string, number> = {};
    for (const p of wallFormatter.formatToParts(new Date(instant))) {
      if (p.type !== "literal") parts[p.type] = Number(p.value);
    }
    return Date.UTC(parts.year ?? 0, (parts.month ?? 1) - 1, parts.day ?? 1, parts.hour ?? 0, parts.minute ?? 0, parts.second ?? 0);
  };
  const localMidnight = Date.UTC(year, month - 1, day);
  const firstGuess = localMidnight - (wallAsUtc(localMidnight) - localMidnight);
  return new Date(localMidnight - (wallAsUtc(firstGuess) - firstGuess));
}

// ---------------------------------------------------------------------------------------------------------------------
// PII minimizer for provider payloads (spec M19 RN-6, T-6). Pattern based: removes e-mails, Colombian phone numbers and
// document numbers (CC, CE, TI, passport, NIT, cédula keywords, plus bare 7 to 10 digit runs). Over-redaction is
// preferred to a leak. Names are not detected by pattern; they are out of scope for PR 1.
// ---------------------------------------------------------------------------------------------------------------------

export const PII_KINDS = ["email", "phone", "document"] as const;
export type PiiKind = (typeof PII_KINDS)[number];

export type MinimizeResult = { text: string; redactions: Record<PiiKind, number> };

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
// Colombian mobile numbers: 10 digits starting with 3, optional +57 or 57 prefix, spaces, dots or dashes allowed.
const PHONE_RE = /(?<!\d)(?:\+?57[\s.-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g;
// Keyword followed by a number: CC, CE, TI, cédula (de ciudadanía / de extranjería), pasaporte, documento,
// identificación, NIT. The keyword is kept; only the number is replaced.
const DOCUMENT_KEYWORD_RE =
  /(?<![A-Za-z])(?:C\.?\s?C\.?|C\.?\s?E\.?|T\.?\s?I\.?|c[eé]dula(?:\s+de\s+(?:ciudadan[ií]a|extranjer[ií]a))?|pasaporte|documento|identificaci[oó]n|NIT)\.?\s*(?:n[º°o]\.?\s*|#\s*|:\s*)?\d[\d.-]*\d?/gi;
// Dotted thousands groups of 8 to 10 digits (e.g. 1.020.304.050). Amounts such as $1.500.000 are left alone.
const DOTTED_NUMBER_RE = /(?<![\d.,]|\$\s?)\d{1,3}(?:\.\d{3}){2,3}(?![\d]|[.,]\d)/g;
const BARE_NUMBER_RE = /(?<![\d.,])\d{7,10}(?!\d)(?![.,]\d)/g;

export const REDACTED_TOKEN: Record<PiiKind, string> = {
  email: "[REDACTED:email]",
  phone: "[REDACTED:phone]",
  document: "[REDACTED:document]",
};

export function minimizePii(input: string): MinimizeResult {
  const redactions: Record<PiiKind, number> = { email: 0, phone: 0, document: 0 };
  let text = input;

  text = text.replace(EMAIL_RE, () => {
    redactions.email += 1;
    return REDACTED_TOKEN.email;
  });
  text = text.replace(PHONE_RE, () => {
    redactions.phone += 1;
    return REDACTED_TOKEN.phone;
  });
  text = text.replace(DOCUMENT_KEYWORD_RE, (match) => {
    redactions.document += 1;
    return match.replace(/\d[\d.-]*\d?/, REDACTED_TOKEN.document);
  });
  text = text.replace(DOTTED_NUMBER_RE, (match) => {
    const digits = match.replace(/\./g, "").length;
    if (digits < 8 || digits > 10) return match;
    redactions.document += 1;
    return REDACTED_TOKEN.document;
  });
  text = text.replace(BARE_NUMBER_RE, () => {
    redactions.document += 1;
    return REDACTED_TOKEN.document;
  });

  return { text, redactions };
}

// ---------------------------------------------------------------------------------------------------------------------
// Approval rule (spec M19 RN-4). Outbound text is only a draft until a human accepts it. PR 1 writes no sending code.
// ---------------------------------------------------------------------------------------------------------------------

export type AskResultStatus = "draft_pending_approval" | "completed";

export function resultStatusFor(purpose: AiPurpose): AskResultStatus {
  // Replies and portero output are addressed to people, so they are drafts. Classify, summarize and fraud risk stay
  // internal (the fraud result is structured data for the caller, never text for a person).
  return purpose === "reply" || purpose === "portero" ? "draft_pending_approval" : "completed";
}

// ---------------------------------------------------------------------------------------------------------------------
// Request validation for POST /v1/ai/ask.
// ---------------------------------------------------------------------------------------------------------------------

export type AskInput = { purpose: AskPurpose; question: string };
export type AskInputError = "invalid_body" | "invalid_purpose" | "invalid_question";

export function validateAskInput(body: unknown): { ok: true; value: AskInput } | { ok: false; error: AskInputError } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false, error: "invalid_body" };
  const raw = body as Record<string, unknown>;
  const purpose = raw.purpose === undefined ? "reply" : raw.purpose;
  if (typeof purpose !== "string" || !(ASK_PURPOSES as readonly string[]).includes(purpose)) {
    return { ok: false, error: "invalid_purpose" };
  }
  if (typeof raw.question !== "string") return { ok: false, error: "invalid_question" };
  const question = raw.question.trim();
  if (question.length === 0 || question.length > MAX_QUESTION_LENGTH) return { ok: false, error: "invalid_question" };
  return { ok: true, value: { purpose: purpose as AskPurpose, question } };
}
