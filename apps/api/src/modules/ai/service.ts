// M19 AI service (PR 1): budget gate, PII minimization, provider call, run ledger.
// One tenant transaction per run. The ai_budget row is locked FOR UPDATE before the budget is read, so two concurrent
// runs of one tenant run one after the other and cannot both pass a budget with room for one.
import { createHash } from "node:crypto";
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
  MAX_OUTPUT_TOKENS,
  minimizePii,
  resultStatusFor,
} from "./ai-rules.ts";
import { dailyTokenLimitOf, insertRun, lockDailyTokenLimit, runsSince, tokensUsedSince } from "./store.ts";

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

export type AiRunError = "aiDisabled" | "budgetExhausted" | "aiProviderUnavailable";
export type AiRunOutcome = { ok: true; value: AiRunResult } | { ok: false; error: AiRunError };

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
      response = await provider.complete(request);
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
      return { ok: false, error: "aiProviderUnavailable" };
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
