// M18 HTTP handlers (PR 1, move core). Roles per spec M18 §3. Errors carry stable codes and es-CO messages.
import { env } from "../../env.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  hashPlate,
  isUuid,
  MIN_PLATE_KEY_LENGTH,
  MOVE_DECIDE_ROLES,
  MOVE_POLICY_READ_ROLES,
  MOVE_POLICY_WRITE_ROLES,
  MOVE_READ_ROLES,
  MOVE_REQUEST_ROLES,
  validateDecisionReason,
  validateMoveRequestInput,
  validateMovePolicyInput,
} from "./move-rules.ts";
import {
  createMoveRequest,
  getMovePolicy,
  listHeldMoveUnits,
  listMoveRequests,
  putMovePolicy,
  transitionMoveRequest,
} from "./store.ts";

const MESSAGES: Record<string, { status: number; message: string }> = {
  invalid_body: { status: 400, message: "Cuerpo de la solicitud inválido." },
  forbidden_role: { status: 403, message: "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto." },
  invalid_unit_id: { status: 400, message: "La unidad indicada no es válida." },
  invalid_direction: { status: 400, message: "El tipo de mudanza debe ser de entrada o de salida." },
  invalid_window: { status: 400, message: "La ventana debe tener fechas ISO-8601 con zona horaria y terminar después de empezar." },
  window_crosses_day: { status: 400, message: "La ventana debe estar dentro de un mismo día (hora de Bogotá)." },
  window_in_past: { status: 422, message: "La ventana ya pasó. Solicita una fecha futura." },
  invalid_company: { status: 400, message: "El nombre de la empresa de mudanzas es obligatorio y admite hasta 120 caracteres." },
  invalid_plate: { status: 400, message: "La placa del camión no tiene un formato válido." },
  invalid_client_event_id: { status: 400, message: "Falta el identificador de la solicitud (clientEventId)." },
  client_event_conflict: { status: 409, message: "Ese identificador ya se usó con otros datos de mudanza." },
  lead_time: { status: 422, message: "La mudanza debe solicitarse con la antelación mínima configurada por la administración." },
  blackout_date: { status: 409, message: "La fecha está bloqueada por la administración para mudanzas." },
  outside_allowed_hours: { status: 422, message: "La ventana está fuera del horario permitido para mudanzas." },
  quota_exceeded: { status: 409, message: "Se alcanzó el cupo diario de mudanzas para esa fecha." },
  no_unit_held: { status: 403, message: "No tienes una unidad vigente en esta copropiedad." },
  unit_not_held: { status: 403, message: "No tienes vigente la unidad indicada." },
  move_not_found: { status: 404, message: "Solicitud de mudanza no encontrada." },
  invalid_transition: { status: 409, message: "Esa transición de estado no está permitida." },
  reason_required: { status: 400, message: "El motivo del rechazo es obligatorio y admite hasta 500 caracteres." },
  invalid_max_moves_per_day: { status: 400, message: "El cupo diario debe ser un entero entre 1 y 1000, o vacío para desactivarlo." },
  invalid_lead_time_days: { status: 400, message: "La antelación debe ser un entero entre 0 y 365 días, o vacía." },
  invalid_hours: { status: 400, message: "El horario requiere inicio y fin en formato HH:MM, con inicio menor que fin." },
  invalid_blackout_dates: { status: 400, message: "Las fechas bloqueadas deben ser fechas válidas AAAA-MM-DD, sin repetir (máximo 366)." },
  plate_hash_unavailable: { status: 503, message: "El registro de placas no está configurado en el servidor." },
  invalid_id: { status: 400, message: "Identificador no válido." },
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

function hasAny(ctx: TenantContext, allowed: readonly string[]): boolean {
  return ctx.roles.some((r) => allowed.includes(r));
}

export async function handleCreateMoveRequest(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, MOVE_REQUEST_ROLES)) return errorResponse("forbiddenRole");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const parsed = validateMoveRequestInput(body);
  if (!parsed.ok) return fail(parsed.error);

  // The clear plate is hashed here and dropped; the store only ever receives the HMAC.
  let plateHash: string | null = null;
  if (parsed.value.plate !== null) {
    const key = env.MOVE_PLATE_HMAC_KEY;
    if (!key || key.length < MIN_PLATE_KEY_LENGTH) return fail("plate_hash_unavailable");
    plateHash = hashPlate(parsed.value.plate, key);
  }

  const result = await createMoveRequest(ctx, parsed.value, plateHash, new Date());
  if (!result.ok) return fail(result.error);
  return Response.json(
    { move_request: result.value.record, replayed: result.value.replayed },
    { status: result.value.replayed ? 200 : 201 },
  );
}

export async function handleListHeldMoveUnits(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, MOVE_REQUEST_ROLES)) return errorResponse("forbiddenRole");
  return Response.json({ items: await listHeldMoveUnits(ctx) });
}

export async function handleListMoveRequests(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, MOVE_READ_ROLES)) return errorResponse("forbiddenRole");
  const isAdmin = hasAny(ctx, MOVE_DECIDE_ROLES);
  const items = await listMoveRequests(ctx, isAdmin);
  return Response.json({ items });
}

async function decisionHandler(
  request: Request,
  id: string,
  action: "approve" | "reject" | "cancel",
): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (action === "cancel") {
    // The requester may cancel their own request; the store checks ownership.
    if (!hasAny(ctx, [...MOVE_DECIDE_ROLES, ...MOVE_REQUEST_ROLES])) return errorResponse("forbiddenRole");
  } else if (!hasAny(ctx, MOVE_DECIDE_ROLES)) {
    return errorResponse("forbiddenRole");
  }
  if (!isUuid(id)) return fail("invalid_id");

  const now = new Date();
  if (action === "approve") {
    const result = await transitionMoveRequest(ctx, id, "approved", {}, now);
    if (!result.ok) return fail(result.error);
    // The gate token is shown once here; only its hash is stored.
    return Response.json({
      move_request: result.value.record,
      gate_token: result.value.gateToken,
      gate_token_message: "Guarda este código de ingreso: no volveremos a mostrarlo.",
    });
  }
  if (action === "reject") {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const reason = validateDecisionReason(body);
    if (!reason.ok) return fail(reason.error);
    const result = await transitionMoveRequest(ctx, id, "rejected", { reason: reason.value }, now);
    if (!result.ok) return fail(result.error);
    return Response.json({ move_request: result.value.record });
  }
  const result = await transitionMoveRequest(ctx, id, "cancelled", {}, now);
  if (!result.ok) return fail(result.error);
  return Response.json({ move_request: result.value.record });
}

export const handleApproveMoveRequest = (request: Request, id: string) => decisionHandler(request, id, "approve");
export const handleRejectMoveRequest = (request: Request, id: string) => decisionHandler(request, id, "reject");
export const handleCancelMoveRequest = (request: Request, id: string) => decisionHandler(request, id, "cancel");

export async function handleGetMovePolicy(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, MOVE_POLICY_READ_ROLES)) return errorResponse("forbiddenRole");
  return Response.json({ policy: await getMovePolicy(ctx) });
}

export async function handlePutMovePolicy(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, MOVE_POLICY_WRITE_ROLES)) return errorResponse("forbiddenRole");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const parsed = validateMovePolicyInput(body);
  if (!parsed.ok) return fail(parsed.error);
  return Response.json({ policy: await putMovePolicy(ctx, parsed.value, new Date()) });
}
