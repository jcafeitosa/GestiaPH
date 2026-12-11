// M17 HTTP handlers. Roles per spec M17 §3. Errors carry stable codes and es-CO messages.
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import {
  POLL_CLOSE_ROLES,
  POLL_DISCLAIMER_ES_CO,
  POLL_EXPORT_ROLES,
  POLL_MANAGE_ROLES,
  POLL_RESULTS_ROLES,
  POLL_VOTE_ROLES,
  resultsToCsv,
  validatePollInput,
} from "./poll-rules.ts";
import {
  castVote,
  closePoll,
  createPoll,
  getPoll,
  listPolls,
  pollExportRows,
  pollResults,
  publishPoll,
} from "./store.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MESSAGES: Record<string, { status: number; message: string }> = {
  invalidBody: { status: 400, message: "Cuerpo de la solicitud inválido." },
  invalidTitle: { status: 400, message: "El título es obligatorio y admite hasta 160 caracteres." },
  invalidKind: { status: 400, message: "Tipo de encuesta no válido." },
  invalidDates: { status: 400, message: "Las fechas deben ser ISO-8601 con zona horaria." },
  closesBeforeOpens: { status: 400, message: "El cierre debe ser posterior a la apertura." },
  invalidOptions: { status: 400, message: "Se requieren entre 2 y 12 opciones distintas." },
  invalidMaxChoices: { status: 400, message: "El máximo de opciones por voto no es válido." },
  anonymousIncompatible: {
    status: 400,
    message: "Una encuesta anónima no puede permitir cambiar el voto ni mostrar resultados en vivo.",
  },
  pollNotFound: { status: 404, message: "Encuesta no encontrada." },
  invalidTransition: { status: 409, message: "Esa transición de estado no está permitida." },
  pollNotOpen: { status: 409, message: "La encuesta no está abierta para votar." },
  pollNotClosed: { status: 409, message: "La encuesta aún no está cerrada. El reporte solo está disponible al cierre." },
  forbiddenRole: { status: 403, message: "Tu rol no puede realizar esta acción." },
  alreadyVoted: { status: 409, message: "Esta unidad ya votó en la encuesta." },
  noOptionSelected: { status: 400, message: "Selecciona al menos una opción." },
  duplicateOption: { status: 400, message: "Hay opciones repetidas en el voto." },
  unknownOption: { status: 400, message: "Alguna opción no pertenece a la encuesta." },
  tooManyChoices: { status: 400, message: "Seleccionaste más opciones de las permitidas." },
  noUnitForVoter: { status: 403, message: "No tienes una unidad vigente en esta copropiedad." },
  unitNotHeld: { status: 403, message: "No tienes vigente la unidad indicada." },
  unitRequired: { status: 400, message: "Tienes varias unidades para votar. Indica cuál quieres usar." },
  invalidId: { status: 400, message: "Identificador no válido." },
};

/** Accepts the camelCase key of MESSAGES or its snake_case code; the body always carries the snake_case code. */
function fail(code: string): Response {
  const key = code.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  const entry = MESSAGES[key] ?? { status: 400, message: "Solicitud no válida." };
  const snake = key.replace(/([A-Z])/g, (c) => `_${c.toLowerCase()}`);
  return Response.json({ error: snake, message: entry.message }, { status: entry.status });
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

export async function handleCreatePoll(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, POLL_MANAGE_ROLES)) return errorResponse("forbiddenRole");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const parsed = validatePollInput(body);
  if (!parsed.ok) return fail(parsed.error);
  const created = await createPoll(ctx, parsed.value, new Date());
  return Response.json({ poll: created, disclaimer: POLL_DISCLAIMER_ES_CO }, { status: 201 });
}

export async function handleListPolls(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, [...POLL_MANAGE_ROLES, ...POLL_RESULTS_ROLES, ...POLL_VOTE_ROLES])) {
    return errorResponse("forbiddenRole");
  }
  const items = await listPolls(ctx, new Date());
  // Voters only see polls that were published; drafts stay with the managers.
  const canSeeDrafts = hasAny(ctx.roles, POLL_MANAGE_ROLES);
  return Response.json({
    items: canSeeDrafts ? items : items.filter((p) => p.status !== "draft"),
    disclaimer: POLL_DISCLAIMER_ES_CO,
  });
}

async function transitionHandler(
  request: Request,
  id: string,
  allowed: readonly string[],
  action: typeof publishPoll,
): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, allowed)) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return fail("invalid_id");
  const result = await action(ctx, id, new Date());
  if (!result.ok) return fail(result.error);
  return Response.json({ poll: result.value });
}

export const handlePublishPoll = (request: Request, id: string) =>
  transitionHandler(request, id, POLL_MANAGE_ROLES, publishPoll);
export const handleClosePoll = (request: Request, id: string) =>
  transitionHandler(request, id, POLL_CLOSE_ROLES, closePoll);

export async function handleVote(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, POLL_VOTE_ROLES)) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return fail("invalid_id");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const raw = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const optionIds = raw.optionIds;
  if (!Array.isArray(optionIds) || optionIds.some((o) => typeof o !== "string" || !UUID_RE.test(o))) {
    return fail("unknown_option");
  }
  const unitId = raw.unitId === undefined || raw.unitId === null ? null : raw.unitId;
  if (unitId !== null && (typeof unitId !== "string" || !UUID_RE.test(unitId))) return fail("invalid_id");
  const result = await castVote(ctx, id, optionIds as string[], unitId as string | null, new Date());
  if (!result.ok) return fail(result.error);
  return Response.json({ voted: true, changed: result.value.changed }, { status: result.value.changed ? 200 : 201 });
}

export async function handleGetPoll(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, [...POLL_MANAGE_ROLES, ...POLL_RESULTS_ROLES, ...POLL_VOTE_ROLES])) {
    return errorResponse("forbiddenRole");
  }
  if (!UUID_RE.test(id)) return fail("invalid_id");
  const found = await getPoll(ctx, id, new Date());
  if (!found) return fail("poll_not_found");
  if (found.status === "draft" && !hasAny(ctx.roles, POLL_MANAGE_ROLES)) return fail("poll_not_found");
  return Response.json({ poll: found, disclaimer: POLL_DISCLAIMER_ES_CO });
}

export async function handlePollResults(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, POLL_RESULTS_ROLES)) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return fail("invalid_id");
  const view = await pollResults(ctx, id, new Date());
  if (!view) return fail("poll_not_found");
  return Response.json({ results: view, disclaimer: POLL_DISCLAIMER_ES_CO });
}

/** GET /v1/polls/:id/export: aggregate CSV after close, admin only. No unit or person data. */
export async function handlePollExport(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx.roles, POLL_EXPORT_ROLES)) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return fail("invalid_id");
  const result = await pollExportRows(ctx, id, new Date());
  if (!result.ok) return fail(result.error);
  return new Response(resultsToCsv(result.value), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="encuesta-${id}.csv"`,
    },
  });
}
