// M19 AI service (PR 1): budget gate, PII minimization, provider call, run ledger.
// One tenant transaction per run. The ai_budget row is locked FOR UPDATE before the budget is read, so two concurrent
// runs of one tenant run one after the other and cannot both pass a budget with room for one.
import { createHash } from "node:crypto";
import { env } from "../../env.ts";
import { resolveLlmProvider } from "../../integrations/ai/registry.ts";
import type { LlmProvider, LlmRequest, LlmResponse } from "../../integrations/ai/provider.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  type AskInput,
  type AskResultStatus,
  type PiiKind,
  budgetDayStart,
  budgetDecision,
  DEFAULT_MODEL_BY_PURPOSE,
  FRAUD_RISK_PURPOSE,
  MAX_OUTPUT_TOKENS,
  minimizePii,
  resultStatusFor,
} from "./ai-rules.ts";
import {
  type DecisionInputError,
  type DecisionSupportOutput,
  type DecisionSupportRequest,
  DECISION_SYSTEM_PROMPT,
  MAX_DECISION_OUTPUT_TOKENS,
  parseDecisionSupportOutput,
  validateDecisionSupportInput,
} from "./decision-support.ts";
import {
  dailyTokenLimitOf,
  insertRun,
  lockDailyTokenLimit,
  lockFraudRiskDailyTokenLimit,
  runsSince,
  tokensUsedSince,
} from "./store.ts";

/** Internal instruction sent with every request. Not a substitute for grounding (RN-1, not implemented in PR 1). */
export const AI_SYSTEM_PROMPT =
  "You assist a Colombian property administration (propiedad horizontal). Reply in es-CO. Use only the text of this " +
  "conversation. If the answer is not in it, say that a human administrator must answer. Do not state legal effects, " +
  "deadlines or validity.";

/** Shown with every draft. Copy in es-CO; the draft is never sent by this module. */
export const AI_DRAFT_DISCLAIMER_ES_CO = "Borrador generado por IA. Un administrador debe revisarlo y aprobarlo antes de enviarse.";

export type AiRunResult = {
  runId: string;
  status: AskResultStatus;
  text: string;
  modelId: string;
  promptTokens: number;
  completionTokens: number;
  redactions: Record<PiiKind, number>;
};

export type AiRunError = "ai_disabled" | "budget_exhausted" | "ai_provider_unavailable";
export type AiRunOutcome = { ok: true; value: AiRunResult } | { ok: false; error: AiRunError };

/** Bounds the provider call: the budget row lock is held until the run is recorded, so a slow provider must not hold it. */
const AI_ASK_TIMEOUT_MS = 30_000;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("ai_timeout")), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/**
 * Runs one assistant call for the caller's coproperty. Refuses before the provider is touched when the budget is
 * missing, NULL or used up. The provider receives only minimized text. Any provider failure is recorded as a failed
 * run with zero tokens and returns aiProviderUnavailable. The ledger entry is written in the same transaction.
 */
export function runAi(ctx: TenantContext, input: AskInput, provider: LlmProvider, now: Date): Promise<AiRunOutcome> {
  return withTenantContext(ctx, async (tx): Promise<AiRunOutcome> => {
    const limit = await lockDailyTokenLimit(tx, ctx.copropertyId);
    const used = await tokensUsedSince(tx, ctx.copropertyId, budgetDayStart(now));
    const gate = budgetDecision(limit, used);
    if (!gate.ok) return { ok: false, error: gate.error };

    const minimized = minimizePii(input.question);
    const modelId = DEFAULT_MODEL_BY_PURPOSE[input.purpose];
    // The hash covers the minimized text only. Hashing the raw question would let a document number be recovered by
    // enumeration; the minimized text no longer contains one.
    const inputHash = sha256Hex(minimized.text);
    const request: LlmRequest = {
      modelId,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      messages: [
        { role: "system", content: AI_SYSTEM_PROMPT },
        { role: "user", content: minimized.text },
      ],
    };

    // [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] Ley 1581/2012 basis for sending data to a provider is open
    // (spec M19 RN-5, Q-1). NO PERSONAL DATA MAY LEAVE THE SYSTEM WHILE GATE G-IA IS OPEN. This call sends minimized text
    // only, and PR 1 wires no real provider: production answers 503 aiNotConfigured before this line is reached.
    let response: LlmResponse;
    try {
      response = await withTimeout(provider.complete(request), AI_ASK_TIMEOUT_MS);
    } catch (error) {
      // Log the provider key and the error class only: an upstream message may echo the prompt.
      console.error("[ai] provider call failed", provider.key, error instanceof Error ? error.name : "unknown");
      await insertRun(tx, {
        copropertyId: ctx.copropertyId,
        actorUserId: ctx.userId,
        purpose: input.purpose,
        modelId,
        status: "failed",
        promptTokens: 0,
        completionTokens: 0,
        inputHash,
      });
      return { ok: false, error: "ai_provider_unavailable" };
    }

    const promptTokens = response.usage.promptTokens;
    const completionTokens = response.usage.completionTokens;
    const runId = await insertRun(tx, {
      copropertyId: ctx.copropertyId,
      actorUserId: ctx.userId,
      purpose: input.purpose,
      modelId,
      status: "completed",
      promptTokens,
      completionTokens,
      inputHash,
    });
    return {
      ok: true,
      value: {
        runId,
        status: resultStatusFor(input.purpose),
        text: response.text,
        modelId,
        promptTokens,
        completionTokens,
        redactions: minimized.redactions,
      },
    };
  });
}

export type AiUsageView = {
  day_start: string;
  daily_token_limit: number | null;
  budget_configured: boolean;
  tokens_used_today: number;
  runs_today: number;
};

/** Budget and usage counters for the caller's coproperty. Metadata only, no run content. */
export function aiUsage(ctx: TenantContext, now: Date): Promise<AiUsageView> {
  return withTenantContext(ctx, async (tx) => {
    const since = budgetDayStart(now);
    const limit = await dailyTokenLimitOf(tx, ctx.copropertyId);
    return {
      day_start: since.toISOString(),
      daily_token_limit: limit,
      budget_configured: limit !== null,
      tokens_used_today: await tokensUsedSince(tx, ctx.copropertyId, since),
      runs_today: await runsSince(tx, ctx.copropertyId, since),
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Decision support (M53 anti-fraud, mode decision_support). Never throws and never blocks the caller's flow: every
// unavailable state returns ai_unavailable with a reason, and the caller continues with its deterministic rules.
// The result is structured data only: no free-text draft and no outbound-message content.
// ---------------------------------------------------------------------------------------------------------------------

export type DecisionUnavailableReason =
  | "gate_closed"
  | "no_provider"
  | "ai_disabled"
  | "budget_exhausted"
  | "timeout"
  | "invalid_output"
  | "provider_unavailable"
  | "service_error"
  | DecisionInputError;

export type DecisionSupportResult =
  | { status: "ai_unavailable"; reason: DecisionUnavailableReason }
  | { status: "ok"; output: DecisionSupportOutput };

type Completion = { kind: "response"; response: LlmResponse } | { kind: "timeout" } | { kind: "error"; name: string };

/** Races the provider against the timeout. A rejection or a synchronous throw becomes kind "error"; nothing escapes. */
async function completeWithin(provider: LlmProvider, request: LlmRequest, timeoutMs: number): Promise<Completion> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<Completion>((resolve) => {
    timer = setTimeout(() => resolve({ kind: "timeout" }), timeoutMs);
  });
  const call = (async (): Promise<Completion> => ({ kind: "response", response: await provider.complete(request) }))().catch(
    (error: unknown): Completion => ({ kind: "error", name: error instanceof Error ? error.name : "unknown" }),
  );
  try {
    return await Promise.race([call, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs one fraud-risk assessment for the caller's coproperty. Order: gate (no provider call, no database) -> provider
 * present -> request validation (no ledger row: nothing executed) -> budget of fraud_risk_assessment (its own column,
 * fail closed on NULL) -> provider call under timeoutMs -> strict parse. Every execution that reaches the provider is
 * recorded in ai_run in the same transaction, with status completed only when the output is valid.
 */
export async function runDecisionSupport(ctx: TenantContext, request: DecisionSupportRequest): Promise<DecisionSupportResult> {
  try {
    if (!env.AI_DECISION_SUPPORT_ENABLED) return { status: "ai_unavailable", reason: "gate_closed" };
    const provider = resolveLlmProvider();
    if (!provider) return { status: "ai_unavailable", reason: "no_provider" };
    const parsed = validateDecisionSupportInput(request);
    if (!parsed.ok) return { status: "ai_unavailable", reason: parsed.error };
    const input = parsed.value;

    return await withTenantContext(ctx, async (tx): Promise<DecisionSupportResult> => {
      const now = new Date();
      const limit = await lockFraudRiskDailyTokenLimit(tx, ctx.copropertyId);
      const used = await tokensUsedSince(tx, ctx.copropertyId, budgetDayStart(now), "fraud_risk");
      const gate = budgetDecision(limit, used);
      if (!gate.ok) return { status: "ai_unavailable", reason: gate.error };

      // The payload is the validated, minimal request. Only the hash of it is stored.
      const payload = JSON.stringify({ subjectId: input.subjectId, features: input.features });
      const modelId = DEFAULT_MODEL_BY_PURPOSE[FRAUD_RISK_PURPOSE];
      const llmRequest: LlmRequest = {
        modelId,
        maxOutputTokens: MAX_DECISION_OUTPUT_TOKENS,
        messages: [
          { role: "system", content: DECISION_SYSTEM_PROMPT },
          { role: "user", content: payload },
        ],
      };
      const inputHash = sha256Hex(payload);
      const record = (status: "completed" | "failed", promptTokens: number, completionTokens: number) =>
        insertRun(tx, {
          copropertyId: ctx.copropertyId,
          actorUserId: ctx.userId,
          purpose: FRAUD_RISK_PURPOSE,
          modelId,
          status,
          promptTokens,
          completionTokens,
          inputHash,
        });

      const completion = await completeWithin(provider, llmRequest, input.timeoutMs);
      if (completion.kind === "timeout") {
        await record("failed", 0, 0);
        return { status: "ai_unavailable", reason: "timeout" };
      }
      if (completion.kind === "error") {
        // Log the class only: an upstream message may echo the payload.
        console.error("[ai] decision support provider call failed", provider.key, completion.name);
        await record("failed", 0, 0);
        return { status: "ai_unavailable", reason: "provider_unavailable" };
      }

      const { promptTokens, completionTokens } = completion.response.usage;
      const output = parseDecisionSupportOutput(completion.response.text);
      if (!output.ok) {
        // The tokens were spent, so they count against the budget even though the output is refused.
        await record("failed", promptTokens, completionTokens);
        return { status: "ai_unavailable", reason: output.error };
      }
      await record("completed", promptTokens, completionTokens);
      return { status: "ok", output: output.value };
    });
  } catch (error) {
    console.error("[ai] decision support failed", error instanceof Error ? error.name : "unknown");
    return { status: "ai_unavailable", reason: "service_error" };
  }
}
