import { z } from "zod";

// M19 IA y canales (PR 1). Shapes match apps/api/src/modules/ai/handlers.ts and service.ts.

/** POST /v1/ai/ask. The question is trimmed and capped at 2000 characters. The fraud purpose is not reachable here. */
export const aiAskBodySchema = z.object({
  purpose: z.enum(["reply", "classify", "summarize", "portero"]),
  question: z.string().trim().min(1).max(2000),
});

export const aiAskResponseSchema = z.object({
  run_id: z.string().uuid(),
  status: z.enum(["draft_pending_approval", "completed"]),
  text: z.string(),
  model_id: z.string(),
  usage: z.object({
    prompt_tokens: z.number().int().nonnegative(),
    completion_tokens: z.number().int().nonnegative(),
  }),
  redactions: z.record(z.enum(["email", "phone", "document"]), z.number().int().nonnegative()),
  disclaimer: z.string(),
});

/** GET /v1/ai/usage. Admin only. Metadata about the budget and counters, never run content. */
export const aiUsageResponseSchema = z.object({
  usage: z.object({
    day_start: z.string().datetime({ offset: true }),
    daily_token_limit: z.number().int().nullable(),
    budget_configured: z.boolean(),
    tokens_used_today: z.number().int().nonnegative(),
    runs_today: z.number().int().nonnegative(),
  }),
});
