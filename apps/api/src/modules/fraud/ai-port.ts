// Port to the AI decision-support provider (F6, branch claude/m19-ia-pr1, apps/api/src/modules/ai/service.ts exporting
// runDecisionSupport(ctx, request)). This module does not build the provider. The shape below mirrors that contract, and the
// default adapter is fail-closed: every call answers ai_unavailable, so each act is held until the real adapter is wired.
//
// Contract rules enforced here, whatever the adapter returns:
// - The AI sees only numbers and short enum words (no free text, no PII). assertNoFreeText checks it before the call.
// - A deadline (timeoutMs) is enforced here too. A timeout, a thrown error, an unavailable answer or an invalid output all
//   become a non-ok outcome, and a non-ok outcome holds the act (M53 RN-29). The AI never releases.
// - The AI output is data. Nothing in this module lets it approve, release or execute an act.
import { z } from "zod";

export type DecisionSupportContext = {
  userId: string;
  copropertyId: string;
  managementCompanyId: string;
};

/** Numbers and short enum words only. Strings must look like an identifier (a-z, 0-9, dot, underscore; max 40). */
export type DecisionSupportFeatures = Record<string, number | string>;

export type DecisionSupportRequest = {
  purpose: "fraud_risk_assessment";
  subjectId: string;
  features: DecisionSupportFeatures;
  timeoutMs: number;
};

export type AiRiskOutput = {
  score: number;
  severity: "low" | "medium" | "high";
  reasons: { code: string; summary: string }[];
};

export type DecisionSupportResult =
  | { status: "ok"; output: AiRiskOutput }
  | { status: "ai_unavailable"; reason: string };

export interface DecisionSupportPort {
  runDecisionSupport(ctx: DecisionSupportContext, request: DecisionSupportRequest): Promise<DecisionSupportResult>;
}

/** The outcome M53 records. Every status other than "ok" holds the act. */
export type AiOutcome =
  | { status: "ok"; output: AiRiskOutput }
  | { status: "ai_unavailable"; reason: string }
  | { status: "timeout" }
  | { status: "invalid_output" }
  | { status: "ai_quota_exceeded" };

/** Output validation. Score in [0, 1], at most five reasons, short readable text. Anything else is invalid_output. */
export const aiRiskOutputSchema = z.object({
  score: z.number().min(0).max(1),
  severity: z.enum(["low", "medium", "high"]),
  reasons: z
    .array(
      z.object({
        code: z.string().regex(/^[a-z0-9_.-]{1,64}$/),
        summary: z.string().min(1).max(240),
      }),
    )
    .max(5),
});

const FEATURE_WORD = /^[a-z][a-z0-9_.]{0,39}$/;

/** Throws when a feature is not a finite number or a short enum word. Keeps free text and identifiers out of the AI call. */
export function assertNoFreeText(features: DecisionSupportFeatures): void {
  for (const [name, value] of Object.entries(features)) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(name)) throw new Error(`feature name is not an enum key: ${name}`);
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new Error(`feature ${name} is not finite`);
      continue;
    }
    if (typeof value === "string") {
      if (!FEATURE_WORD.test(value)) throw new Error(`feature ${name} is not a short enum word`);
      continue;
    }
    throw new Error(`feature ${name} must be a number or an enum word`);
  }
}

/** Default adapter: no provider is wired, so every assessment is unavailable and therefore held (fail-closed). */
export const unwiredDecisionSupport: DecisionSupportPort = {
  // TODO(F6 integrator): replace with the real adapter over runDecisionSupport from branch claude/m19-ia-pr1
  // (apps/api/src/modules/ai/service.ts). Keep the same DecisionSupportPort shape; the service does not change.
  async runDecisionSupport() {
    return { status: "ai_unavailable", reason: "ai_provider_not_wired" };
  },
};

/**
 * Calls the port under a deadline and normalises the answer. Never throws: a provider error is ai_unavailable, a slow
 * provider is timeout, an output that fails the schema is invalid_output. Only a validated ok answer reaches the caller as ok.
 */
export async function callDecisionSupport(
  port: DecisionSupportPort,
  ctx: DecisionSupportContext,
  request: DecisionSupportRequest,
): Promise<AiOutcome> {
  assertNoFreeText(request.features);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), request.timeoutMs);
  });
  try {
    // Promise.resolve().then(...) turns a synchronous throw into a rejection, so it is caught by the .catch below and
    // cannot escape the race or the deadline (a port that throws before it returns a promise is still a provider error).
    const provider = Promise.resolve()
      .then(() => port.runDecisionSupport(ctx, request))
      .catch(() => ({ status: "ai_unavailable", reason: "provider_error" }) as const);
    const answer = await Promise.race([provider, deadline]);
    if (answer === "timeout") return { status: "timeout" };
    if (answer.status !== "ok") return { status: "ai_unavailable", reason: answer.reason };
    const parsed = aiRiskOutputSchema.safeParse(answer.output);
    if (!parsed.success) return { status: "invalid_output" };
    return { status: "ok", output: parsed.data };
  } finally {
    clearTimeout(timer);
  }
}
