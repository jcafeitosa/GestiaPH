// M19 AI HTTP handlers (PR 1). Roles per ai-rules (AI_ASK_ROLES, AI_USAGE_ROLES). Errors carry stable codes and es-CO messages.
import { resolveLlmProvider } from "../../integrations/ai/registry.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { AI_ASK_ROLES, AI_USAGE_ROLES, validateAskInput } from "./ai-rules.ts";
import { AI_DRAFT_DISCLAIMER_ES_CO, aiUsage, runAi } from "./service.ts";

const MESSAGES: Record<string, { status: number; message: string }> = {
  invalid_body: { status: 400, message: "Cuerpo de la solicitud inválido." },
  invalid_purpose: { status: 400, message: "Tipo de consulta no válido." },
  invalid_question: { status: 400, message: "La pregunta es obligatoria y admite hasta 2000 caracteres." },
  ai_not_configured: { status: 503, message: "El asistente de IA no está disponible en este momento." },
  ai_disabled: { status: 403, message: "El asistente de IA no está habilitado para esta copropiedad." },
  budget_exhausted: { status: 429, message: "Se agotó el presupuesto diario de IA de esta copropiedad. Intenta mañana." },
  ai_provider_unavailable: { status: 503, message: "El asistente de IA no respondió. Intenta de nuevo más tarde." },
};

function fail(code: string): Response {
  const entry = MESSAGES[code] ?? { status: 400, message: "Solicitud no válida." };
  return Response.json({ error: code, message: entry.message }, { status: entry.status });
}

async function readJson(request: Request): Promise<unknown | Response> {
  try {
    return await request.json();
  } catch {
    return fail("invalid_body");
  }
}

function hasAny(roles: readonly string[], allowed: readonly string[]): boolean {
  return roles.some((r) => allowed.includes(r));
}

/** POST /v1/ai/ask: one assistant call. The result is a draft for replies and portero; nothing is sent. */
export async function handleAiAsk(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, AI_ASK_ROLES)) return errorResponse("forbiddenRole");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const parsed = validateAskInput(body);
  if (!parsed.ok) return fail(parsed.error);
  // PR 1 configures no real provider. Production answers here, before any budget is read or any text is minimized.
  const provider = resolveLlmProvider();
  if (!provider) return fail("ai_not_configured");
  const outcome = await runAi(ctx, parsed.value, provider, new Date());
  if (!outcome.ok) return fail(outcome.error);
  const v = outcome.value;
  return Response.json(
    {
      run_id: v.runId,
      status: v.status,
      text: v.text,
      model_id: v.modelId,
      usage: { prompt_tokens: v.promptTokens, completion_tokens: v.completionTokens },
      redactions: v.redactions,
      disclaimer: AI_DRAFT_DISCLAIMER_ES_CO,
    },
    { status: 201 },
  );
}

/** GET /v1/ai/usage: budget and counters for the caller's coproperty. Admin only. Metadata, never run content. */
export async function handleAiUsage(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, AI_USAGE_ROLES)) return errorResponse("forbiddenRole");
  return Response.json({ usage: await aiUsage(ctx, new Date()) });
}
