import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { hasAnyRole, Role } from "../../auth/roles.ts";
import {
  answerPqrs,
  assignPqrs,
  changePqrsStatus,
  createPqrs,
  escalatePqrs,
  getPqrsAccess,
  listPqrsEvents,
  createReservation,
  createSecurityIncident,
  listReservationsForUnits,
  transitionReservation,
  listCommonAreas,
  listObligations,
  listParcels,
  listPqrs,
  listReservations,
  addSacTicketComment,
  assignSacTicket,
  changeSacTicketPriority,
  changeSacTicketStatus,
  createSacTicket,
  escalateSacTicket,
  getSacTicket,
  listSacTicketEvents,
  listSacTickets,
  listSecurityIncidents,
  listVisitors,
  changeWorkTaskStatus,
  createTaskFromPqrs,
  listWorkTasks,
} from "./store.ts";
import { normalizePqrsTypeCode } from "./routing.ts";
import { isPqrsStatus } from "./pqrs-status.ts";
import {
  canAssignPqrs,
  canAuthorFinalResponse,
  canChangePqrsStatus,
  canCreatePqrs,
  canEscalatePqrs,
  canReadPqrs,
  isEscalationTarget,
  planPqrsEscalation,
  pqrsReadScope,
  storedRoutedTo,
} from "./pqrs-policy.ts";
import {
  isWorkTaskStatus,
  WORK_TASK_PRIORITIES,
  workTaskScope,
  type WorkTaskPriority,
} from "./work-order-policy.ts";
import { OBLIGATION_READ_ROLES } from "./obligation-rules.ts";
import {
  canAssignInTier,
  canSetPriority,
  canViewTier,
  isSacPriority,
  openTierFor,
  SAC_STATUSES,
  type SacStatus,
} from "./sac-policy.ts";
import { unitsOfUser } from "../directorio/service.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Roles that book and cancel for any unit of the coproperty. A resident with only resident roles is limited to own units. */
const UNIT_WIDE_ROLES: string[] = [Role.ADMIN_PH, Role.DIRECTOR];

function pqrsNotFound(): Response {
  return Response.json(
    { error: "pqrs_not_found", message: "PQRS no encontrada." },
    { status: 404 },
  );
}

function pqrsClosed(): Response {
  return Response.json(
    { error: "pqrs_closed", message: "La PQRS está cerrada." },
    { status: 409 },
  );
}

export async function handleListObligations(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!hasAnyRole(ctxOrErr.roles, OBLIGATION_READ_ROLES)) return errorResponse("forbiddenRole");

  // D-4 (CEO, 2026-12-10): optional due-date range, inclusive, as plain dates (YYYY-MM-DD).
  const range = parseObligationRange(new URL(request.url).searchParams);
  if (!range.ok) {
    return errorResponse(
      range.code === "invalid_date" ? "obligationInvalidDate" : "obligationInvalidRange",
    );
  }

  return Response.json({ items: await listObligations(ctxOrErr, range.range) });
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** A YYYY-MM-DD string that names a real calendar day: Date.parse rolls 2026-02-30 over, so compare the round trip. */
function isRealIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Parses `from` and `to` (YYYY-MM-DD, inclusive). Both are optional; an invalid date or from > to is rejected. */
export function parseObligationRange(
  params: URLSearchParams,
):
  | { ok: true; range: { from: string | null; to: string | null } }
  | { ok: false; code: "invalid_date" | "invalid_range" } {
  const from = params.get("from");
  const to = params.get("to");
  for (const value of [from, to]) {
    if (value !== null && !isRealIsoDate(value)) {
      return { ok: false, code: "invalid_date" };
    }
  }
  if (from !== null && to !== null && from > to) {
    return { ok: false, code: "invalid_range" };
  }
  return { ok: true, range: { from, to } };
}

export async function handleListPqrs(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const scope = pqrsReadScope(ctxOrErr.roles);
  if (scope === "none") return errorResponse("forbiddenRole");
  const items = await listPqrs(
    ctxOrErr,
    scope === "own" ? { requesterUserId: ctxOrErr.userId } : {},
  );
  return Response.json({ items });
}

export async function handleGetPqrs(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (pqrsReadScope(ctxOrErr.roles) === "none") return errorResponse("forbiddenRole");

  const found = await getPqrsAccess(ctxOrErr, id);
  if (!found) return pqrsNotFound();
  if (!canReadPqrs(ctxOrErr.roles, ctxOrErr.userId, found.requesterUserId)) {
    return errorResponse("forbiddenRole");
  }
  return Response.json({ pqrs: found.record, events: await listPqrsEvents(ctxOrErr, id) });
}

export async function handleChangePqrsStatus(
  request: Request,
  id: string,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canChangePqrsStatus(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  let body: { to_status?: unknown };
  try {
    body = (await request.json()) as { to_status?: unknown };
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  if (typeof body !== "object" || body === null) {
    return Response.json(
      { error: "invalid_payload", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  if (!isPqrsStatus(body.to_status)) {
    return Response.json(
      { error: "invalid_status", message: "Estado de PQRS inválido." },
      { status: 400 },
    );
  }

  const result = await changePqrsStatus(ctxOrErr, id, body.to_status);
  if (!result.ok) {
    if (result.code === "not_found") return pqrsNotFound();
    return Response.json(
      {
        error: "invalid_transition",
        message: "La PQRS no puede pasar a ese estado desde su estado actual.",
      },
      { status: 409 },
    );
  }
  return Response.json({ pqrs: result.pqrs });
}

export async function handleCreatePqrs(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canCreatePqrs(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  let body: { subject?: string; type_code?: string; unit_id?: unknown };
  try {
    body = (await request.json()) as { subject?: string; type_code?: string; unit_id?: unknown };
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }

  if (typeof body !== "object" || body === null) {
    return Response.json(
      { error: "invalid_payload", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  if (!subject || subject.length < 3) {
    return Response.json(
      {
        error: "invalid_subject",
        message: "El asunto debe tener al menos 3 caracteres.",
      },
      { status: 400 },
    );
  }

  const type_code = normalizePqrsTypeCode(body.type_code);
  if (!type_code) {
    return Response.json(
      { error: "invalid_type_code", message: "Tipo de PQRS inválido." },
      { status: 400 },
    );
  }
  // Optional unit. A resident may name only a unit they live in (M1 user -> unit link); admin_ph may name any unit of
  // the coproperty, which the composite FK (unit_id, coproperty_id) enforces.
  let unitId: string | null = null;
  if (body.unit_id !== undefined && body.unit_id !== null) {
    if (typeof body.unit_id !== "string" || !UUID_RE.test(body.unit_id)) {
      return Response.json({ error: "invalid_unit", message: "Unidad inválida." }, { status: 400 });
    }
    const isAdmin = ctxOrErr.roles.includes(Role.ADMIN_PH);
    if (!isAdmin) {
      const linked = await unitsOfUser(ctxOrErr.userId, ctxOrErr.copropertyId);
      if (!linked.includes(body.unit_id)) {
        return Response.json(
          { error: "unit_not_linked", message: "La unidad no está vinculada a su usuario." },
          { status: 403 },
        );
      }
    }
    unitId = body.unit_id;
  }

  const plan = planPqrsEscalation({ typeCode: type_code, subject });
  const row = await createPqrs(ctxOrErr, subject, type_code, storedRoutedTo(plan), {
    requesterUserId: ctxOrErr.userId,
    unitId,
  });
  return Response.json({ pqrs: row }, { status: 201 });
}

/** POST /v1/pqrs/:id/assign  { assignee_user_id }. admin_ph and staff (spec section 3). */
export async function handleAssignPqrs(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canAssignPqrs(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  let body: { assignee_user_id?: unknown };
  try {
    body = (await request.json()) as { assignee_user_id?: unknown };
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (typeof body.assignee_user_id !== "string" || body.assignee_user_id.length === 0) {
    return Response.json({ error: "invalid_assignee", message: "Responsable inválido." }, { status: 400 });
  }

  const result = await assignPqrs(ctxOrErr, id, body.assignee_user_id);
  if (!result.ok) {
    if (result.code === "not_found") return pqrsNotFound();
    if (result.code === "closed") return pqrsClosed();
    return Response.json(
      { error: "assignee_not_eligible", message: "El responsable no es personal de la copropiedad." },
      { status: 422 },
    );
  }
  return Response.json({ pqrs: result.pqrs });
}

/**
 * POST /v1/pqrs/:id/answer  { answer }. The final answer is written by a human admin_ph (D-12, RN-8). It closes the case.
 */
export async function handleAnswerPqrs(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const author = canAuthorFinalResponse({ kind: "human", roles: ctxOrErr.roles });
  if (!author.ok) return errorResponse("forbiddenRole");

  let body: { answer?: unknown };
  try {
    body = (await request.json()) as { answer?: unknown };
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  const answer = typeof body.answer === "string" ? body.answer.trim() : "";
  if (answer.length < 1 || answer.length > 10000) {
    return Response.json(
      { error: "invalid_answer", message: "La respuesta debe tener entre 1 y 10000 caracteres." },
      { status: 400 },
    );
  }

  const result = await answerPqrs(ctxOrErr, id, answer);
  if (!result.ok) {
    if (result.code === "not_found") return pqrsNotFound();
    return pqrsClosed();
  }
  return Response.json({ pqrs: result.pqrs });
}

/** POST /v1/pqrs/:id/escalate  { target_module }. Target is one of M11, M21, M25, M33; M5 keeps the radicado. */
export async function handleEscalatePqrs(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canEscalatePqrs(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  let body: { target_module?: unknown };
  try {
    body = (await request.json()) as { target_module?: unknown };
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (!isEscalationTarget(body.target_module)) {
    return Response.json({ error: "invalid_target", message: "Módulo de destino inválido." }, { status: 400 });
  }

  const result = await escalatePqrs(ctxOrErr, id, body.target_module);
  if (!result.ok) {
    if (result.code === "not_found") return pqrsNotFound();
    if (result.code === "closed") return pqrsClosed();
    return Response.json(
      { error: "already_escalated", message: "La PQRS ya fue escalada." },
      { status: 409 },
    );
  }
  return Response.json({ pqrs: result.pqrs });
}

export async function handleListCommonAreas(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  // CEO decision 2026-12-10: director reads and writes common areas' operations (reservations, tasks).
  const allowed: string[] = [
    Role.ADMIN_PH,
    Role.DIRECTOR,
    Role.RESIDENTE,
    Role.COPROPIETARIO,
    Role.PORTERIA,
    Role.STAFF,
  ];
  if (!ctxOrErr.roles.some((r) => allowed.includes(r))) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listCommonAreas(ctxOrErr) });
}

/** GET /v1/reservations/mine: the reservations of the units the resident holds (M1 user link). */
export async function handleListMyReservations(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => r === Role.RESIDENTE || r === Role.COPROPIETARIO)) {
    return errorResponse("forbiddenRole");
  }
  const units = await unitsOfUser(ctxOrErr.userId, ctxOrErr.copropertyId);
  return Response.json({ items: await listReservationsForUnits(ctxOrErr, units) });
}

export async function handleListReservations(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  // Residentes and copropietarios have no user→unit link, so a list would expose every unit's reservations.
  // CEO decision 2026-12-10: director reads all reservations and staff reads them too (read-only).
  const allowed: string[] = [
    Role.ADMIN_PH,
    Role.DIRECTOR,
    Role.PORTERIA,
    Role.STAFF,
  ];
  if (!ctxOrErr.roles.some((r) => allowed.includes(r))) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listReservations(ctxOrErr) });
}

export async function handleCreateReservation(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const allowed: string[] = [
    Role.ADMIN_PH,
    Role.DIRECTOR,
    Role.RESIDENTE,
    Role.COPROPIETARIO,
  ];
  if (!ctxOrErr.roles.some((r) => allowed.includes(r))) {
    return errorResponse("forbiddenRole");
  }

  let body: {
    area_id?: string;
    unit_id?: string;
    starts_at?: string;
    ends_at?: string;
    guest_count?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }

  if (typeof body !== "object" || body === null) {
    return Response.json(
      { error: "invalid_payload", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  if (
    !body.area_id ||
    !body.unit_id ||
    !body.starts_at ||
    !body.ends_at ||
    body.guest_count === undefined
  ) {
    return Response.json(
      { error: "invalid_payload", message: "Faltan campos de reserva." },
      { status: 400 },
    );
  }
  if (!Number.isInteger(body.guest_count) || body.guest_count < 1) {
    return Response.json(
      { error: "invalid_payload", message: "El número de invitados debe ser un entero mayor o igual a 1." },
      { status: 400 },
    );
  }

  // RN-3 is a pure rule: answered before any database access, as the reservation range test expects.
  if (!(Date.parse(body.starts_at) < Date.parse(body.ends_at))) {
    return Response.json(
      { error: "invalid_range", message: "Fechas inválidas: la fecha de fin debe ser posterior a la de inicio." },
      { status: 400 },
    );
  }
  if (!UUID_RE.test(body.unit_id)) {
    return Response.json(
      { error: "unknown_unit", message: "Unidad no encontrada." },
      { status: 400 },
    );
  }
  // Residents book only for units they hold (M1 user link); admin_ph and director book for any unit of the coproperty.
  if (!ctxOrErr.roles.some((r) => UNIT_WIDE_ROLES.includes(r))) {
    const mine = await unitsOfUser(ctxOrErr.userId, ctxOrErr.copropertyId);
    if (!mine.includes(body.unit_id)) {
      return Response.json(
        { error: "unit_not_held", message: "Solo puede reservar en unidades de las que es titular o residente." },
        { status: 403 },
      );
    }
  }

  const result = await createReservation(ctxOrErr, {
    area_id: body.area_id,
    unit_id: body.unit_id,
    starts_at: body.starts_at,
    ends_at: body.ends_at,
    guest_count: body.guest_count,
  });

  if (!result.ok) {
    const messages: Record<string, string> = {
      invalid_range:
        "Fechas inválidas: la fecha de fin debe ser posterior a la de inicio.",
      overlap: "Este horario ya no está disponible.",
      capacity: "El número de invitados supera el aforo de la zona.",
      unknown_area: "Zona común no encontrada.",
      too_long: "La reserva supera la duración máxima de la zona.",
      too_soon: "La reserva debe hacerse con al menos 24 horas de anticipación.",
      too_far: "La reserva no puede hacerse con más de 90 días de anticipación.",
      active_limit: "La unidad ya tiene el máximo de reservas activas.",
      unknown_unit: "Unidad no encontrada.",
    };
    const status =
      result.code === "invalid_range" || result.code.startsWith("too_") || result.code === "unknown_unit"
        ? 400
        : 409;
    return Response.json(
      { error: result.code, message: messages[result.code] },
      { status },
    );
  }

  return Response.json({ reservation: result.reservation }, { status: 201 });
}

// M7 RN-4b / RN-5: approve and reject are admin only. Cancel is admin, or the holder of the reservation's unit
// (resident or copropietario whose unit_membership covers it). A non-holder gets forbidden, whether or not the id exists.
const RESERVATION_ACTION_ROLES: string[] = [Role.ADMIN_PH];
const HOLDER_ROLES: string[] = [Role.RESIDENTE, Role.COPROPIETARIO];

async function handleReservationAction(
  request: Request,
  id: string,
  to: "confirmed" | "rejected" | "cancelled",
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const isAdmin = ctxOrErr.roles.some((r) => RESERVATION_ACTION_ROLES.includes(r));
  const isHolder = to === "cancelled" && ctxOrErr.roles.some((r) => HOLDER_ROLES.includes(r));
  if (!isAdmin && !isHolder) {
    return errorResponse("forbiddenRole");
  }

  const result = await transitionReservation(ctxOrErr, id, to, isAdmin ? "admin" : "holder");
  if (!result.ok) {
    if (result.code === "not_found") {
      return Response.json({ error: "not_found", message: "Reserva no encontrada." }, { status: 404 });
    }
    if (result.code === "forbidden") return errorResponse("forbiddenRole");
    return Response.json(
      { error: "invalid_transition", message: "La reserva no puede cambiar a ese estado." },
      { status: 409 },
    );
  }
  return Response.json({ reservation: result.reservation });
}

export function handleApproveReservation(request: Request, id: string): Promise<Response> {
  return handleReservationAction(request, id, "confirmed");
}

export function handleRejectReservation(request: Request, id: string): Promise<Response> {
  return handleReservationAction(request, id, "rejected");
}

export function handleCancelReservation(request: Request, id: string): Promise<Response> {
  return handleReservationAction(request, id, "cancelled");
}

export async function handleListWorkTasks(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const allowed: string[] = [Role.ADMIN_PH, Role.DIRECTOR, Role.STAFF, Role.PORTERIA];
  if (!ctxOrErr.roles.some((r) => allowed.includes(r))) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listWorkTasks(ctxOrErr) });
}

export async function handlePatchWorkTask(
  request: Request,
  taskId: string,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  // Role gate first (work-order-policy.ts): porteria, accountant and residentes are refused before the body is read.
  if (!workTaskScope(ctxOrErr.roles, false).ok) return errorResponse("forbiddenRole");

  let body: { status?: unknown; assignee_user_id?: unknown };
  try {
    body = (await request.json()) as { status?: unknown; assignee_user_id?: unknown };
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  if (typeof body !== "object" || body === null) {
    return Response.json(
      { error: "invalid_payload", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }

  if (!isWorkTaskStatus(body.status)) {
    return Response.json(
      { error: "invalid_status", message: "Estado de tarea inválido." },
      { status: 400 },
    );
  }

  let assigneeUserId: string | null | undefined;
  if (body.assignee_user_id !== undefined) {
    // Only admin_ph and director assign (CEO decision 2026-12-10); staff gets 403 here.
    const assign = workTaskScope(ctxOrErr.roles, true);
    if (!assign.ok) return errorResponse("forbiddenRole");
    if (body.assignee_user_id !== null && typeof body.assignee_user_id !== "string") {
      return Response.json(
        { error: "invalid_payload", message: "Asignado inválido." },
        { status: 400 },
      );
    }
    assigneeUserId = body.assignee_user_id;
  }

  const scope = workTaskScope(ctxOrErr.roles, assigneeUserId !== undefined);
  if (!scope.ok) return errorResponse("forbiddenRole");

  const result = await changeWorkTaskStatus(
    ctxOrErr,
    taskId,
    { status: body.status, ...(assigneeUserId !== undefined ? { assigneeUserId } : {}) },
    scope.scope,
  );
  if (!result.ok) {
    if (result.code === "not_found") {
      return Response.json({ error: "not_found", message: "Tarea no encontrada." }, { status: 404 });
    }
    if (result.code === "invalid_transition") {
      return Response.json(
        { error: "invalid_transition", message: "La tarea no puede pasar a ese estado desde su estado actual." },
        { status: 409 },
      );
    }
    if (result.code === "invalid_assignee") {
      return Response.json(
        { error: "invalid_assignee", message: "El responsable no es miembro de esta copropiedad." },
        { status: 400 },
      );
    }
    return Response.json(
      { error: "conflict", message: "La tarea cambió mientras se actualizaba. Recargue e intente de nuevo." },
      { status: 409 },
    );
  }

  return Response.json({ task: result.task });
}

/**
 * D-3: POST /v1/pqrs/:id/work-task. Creates the maintenance task of a case routed to M11 (201), or returns the task the
 * case already has (200, RN-10). Creating and prioritising work is a manager act: the gate is the same as assigning
 * (workTaskScope with changesAssignee), so admin_ph and director pass and staff, porteria and residents get 403.
 */
export async function handleCreateWorkTaskFromPqrs(
  request: Request,
  pqrsId: string,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!workTaskScope(ctxOrErr.roles, true).ok) return errorResponse("forbiddenRole");

  let body: { priority?: unknown };
  try {
    body = (await request.json()) as { priority?: unknown };
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  if (typeof body !== "object" || body === null) {
    return Response.json(
      { error: "invalid_payload", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  if (!(WORK_TASK_PRIORITIES as readonly unknown[]).includes(body.priority)) {
    return Response.json(
      { error: "invalid_priority", message: "Prioridad de tarea inválida." },
      { status: 400 },
    );
  }

  const result = await createTaskFromPqrs(ctxOrErr, pqrsId, {
    priority: body.priority as WorkTaskPriority,
  });
  if (!result.ok) {
    if (result.code === "pqrs_not_found") return pqrsNotFound();
    if (result.code === "not_maintenance") {
      return Response.json(
        { error: "not_maintenance", message: "La PQRS no está dirigida a mantenimiento." },
        { status: 422 },
      );
    }
    if (result.code === "pqrs_closed") {
      return Response.json(
        { error: "pqrs_closed", message: "La PQRS está cerrada y no puede generar una tarea nueva." },
        { status: 409 },
      );
    }
    return Response.json(
      { error: "conflict", message: "La solicitud cambió mientras se procesaba. Recargue e intente de nuevo." },
      { status: 409 },
    );
  }
  return Response.json({ task: result.task, created: result.created }, { status: result.created ? 201 : 200 });
}

export async function handleListSecurityIncidents(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const allowed: string[] = [
    Role.ADMIN_PH,
    Role.PORTERIA,
    Role.STAFF,
    Role.PRESIDENTE_CONSEJO,
    Role.CONSEJERO,
  ];
  if (!ctxOrErr.roles.some((r) => allowed.includes(r))) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listSecurityIncidents(ctxOrErr) });
}

export async function handleCreateSecurityIncident(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  const allowed: string[] = [Role.ADMIN_PH, Role.PORTERIA, Role.STAFF];
  if (!ctxOrErr.roles.some((r) => allowed.includes(r))) {
    return errorResponse("forbiddenRole");
  }

  let body: {
    kind?: string;
    severity?: string;
    summary?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }

  if (typeof body !== "object" || body === null) {
    return Response.json(
      { error: "invalid_payload", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  const summary = typeof body.summary === "string" ? body.summary.trim() : "";
  if (!summary || summary.length < 5) {
    return Response.json(
      {
        error: "invalid_summary",
        message: "La descripción debe tener al menos 5 caracteres.",
      },
      { status: 400 },
    );
  }

  const kinds = ["novedad", "incidente", "hallazgo", "entrega_turno"] as const;
  const severities = ["low", "medium", "high", "critical"] as const;
  const kind = kinds.find((k) => k === body.kind);
  if (!kind) {
    return Response.json(
      { error: "invalid_kind", message: "Tipo de novedad inválido." },
      { status: 400 },
    );
  }
  const severity = severities.find((s) => s === body.severity);
  if (!severity) {
    return Response.json(
      { error: "invalid_severity", message: "Severidad inválida." },
      { status: 400 },
    );
  }

  const row = await createSecurityIncident(ctxOrErr, {
    kind,
    severity,
    summary,
  });
  return Response.json({ incident: row }, { status: 201 });
}

export async function handleListSacTickets(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canViewTier(ctxOrErr.roles, "L2")) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listSacTickets(ctxOrErr) });
}

// M33: the tenant routes serve only the L2 queue. L0 is the platform desk and never reaches a tenant route (sac-policy.ts).
function sacTicketNotFound(): Response {
  return Response.json(
    { error: "sac_ticket_not_found", message: "Ticket no encontrado." },
    { status: 404 },
  );
}

export async function handleGetSacTicket(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canViewTier(ctxOrErr.roles, "L2")) {
    return errorResponse("forbiddenRole");
  }

  const row = await getSacTicket(ctxOrErr, id);
  if (!row) return sacTicketNotFound();
  return Response.json({ ticket: row, events: await listSacTicketEvents(ctxOrErr, id) });
}

/** RN-1 / US-1 / US-2: a residente or admin_ph opens an L2 ticket. The tier comes from the actor, never from the body. */
export async function handleCreateSacTicket(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (openTierFor(ctxOrErr.roles) === null) {
    return errorResponse("forbiddenRole");
  }

  let body: { subject?: unknown };
  try {
    body = (await request.json()) as { subject?: unknown };
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  if (typeof body !== "object" || body === null) {
    return Response.json(
      { error: "invalid_payload", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  if (subject.length < 3) {
    return Response.json(
      { error: "invalid_subject", message: "El asunto debe tener al menos 3 caracteres." },
      { status: 400 },
    );
  }

  const row = await createSacTicket(ctxOrErr, subject);
  return Response.json({ ticket: row }, { status: 201 });
}

/** Parses a JSON object body; answers the es-CO 400 otherwise. */
async function readJsonObject(request: Request): Promise<Record<string, unknown> | Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "invalid_payload", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  return body as Record<string, unknown>;
}

/** Status, assign and comment are agent actions (sac-policy canAssignInTier at L2). Requester moves wait for own-ticket reads. */
function sacChangeConflict(code: string): Response {
  if (code === "ticket_closed") {
    return Response.json({ error: "ticket_closed", message: "El ticket está cerrado." }, { status: 409 });
  }
  return Response.json(
    { error: "invalid_transition", message: "La transición de estado no está permitida." },
    { status: 409 },
  );
}

/** PATCH /v1/sac/tickets/:id/status. Body { status }. Edges come from sac-policy checkSacTransition. */
export async function handleChangeSacStatus(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canAssignInTier(ctxOrErr.roles, "L2")) return errorResponse("forbiddenRole");

  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const status = body.status;
  if (typeof status !== "string" || !(SAC_STATUSES as readonly string[]).includes(status)) {
    return Response.json({ error: "invalid_status", message: "Estado de ticket no válido." }, { status: 400 });
  }

  const result = await changeSacTicketStatus(ctxOrErr, id, status as SacStatus);
  if (!result.ok) {
    if (result.code === "not_found") return sacTicketNotFound();
    return sacChangeConflict(result.code);
  }
  return Response.json({ ticket: result.ticket });
}

/** POST /v1/sac/tickets/:id/assign. Body { assignee_user_id }. The assignee is not checked against memberships yet (report). */
export async function handleAssignSacTicket(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canAssignInTier(ctxOrErr.roles, "L2")) return errorResponse("forbiddenRole");

  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const assignee = typeof body.assignee_user_id === "string" ? body.assignee_user_id.trim() : "";
  if (assignee.length < 1 || assignee.length > 128) {
    return Response.json(
      { error: "invalid_assignee", message: "El responsable no es válido." },
      { status: 400 },
    );
  }

  const result = await assignSacTicket(ctxOrErr, id, assignee);
  if (!result.ok) {
    if (result.code === "not_found") return sacTicketNotFound();
    return sacChangeConflict(result.code);
  }
  return Response.json({ ticket: result.ticket });
}

/** POST /v1/sac/tickets/:id/comments. Body { body }, 1 to 2000 characters after trimming. */
export async function handleCommentSacTicket(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canAssignInTier(ctxOrErr.roles, "L2")) return errorResponse("forbiddenRole");

  const parsed = await readJsonObject(request);
  if (parsed instanceof Response) return parsed;
  const text = typeof parsed.body === "string" ? parsed.body.trim() : "";
  if (text.length < 1 || text.length > 2000) {
    return Response.json(
      { error: "invalid_comment", message: "El comentario debe tener entre 1 y 2000 caracteres." },
      { status: 400 },
    );
  }

  const result = await addSacTicketComment(ctxOrErr, id, text);
  if (!result.ok) {
    if (result.code === "not_found") return sacTicketNotFound();
    return sacChangeConflict(result.code);
  }
  return Response.json({ event: result.event }, { status: 201 });
}

/** PATCH /v1/sac/tickets/:id/priority. Body { priority: "P0" | "P1" | "P2" | "P3" }. Agents only (sac-policy canSetPriority). */
export async function handleChangeSacPriority(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canSetPriority(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  if (!isSacPriority(body.priority)) {
    return Response.json({ error: "invalid_priority", message: "La prioridad debe ser P0, P1, P2 o P3." }, { status: 400 });
  }

  const result = await changeSacTicketPriority(ctxOrErr, id, body.priority);
  if (!result.ok) {
    if (result.code === "not_found") return sacTicketNotFound();
    return sacChangeConflict(result.code);
  }
  return Response.json({ ticket: result.ticket });
}

/** Escalation answers: the category rules (RN-3, RN-5) are 400 and 422, a path or state conflict is 409. */
const SAC_ESCALATION_ERRORS: Readonly<Record<string, { status: number; message: string }>> = {
  category_required: { status: 400, message: "El escalamiento exige una categoría." },
  category_not_found: { status: 400, message: "La categoría no existe para este conjunto." },
  category_wrong_tier: { status: 422, message: "La categoría no pertenece al nivel de origen." },
  category_not_escalable: { status: 422, message: "La categoría no es escalable a la plataforma." },
  invalid_path: { status: 409, message: "El escalamiento no es un paso válido de nivel." },
};

/** POST /v1/sac/tickets/:id/escalate. Body { category_id }. Keeps the ticket and its history (RN-4). */
export async function handleEscalateSacTicket(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canAssignInTier(ctxOrErr.roles, "L2") && !canAssignInTier(ctxOrErr.roles, "L1")) return errorResponse("forbiddenRole");

  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const categoryId = typeof body.category_id === "string" && body.category_id.trim() !== "" ? body.category_id.trim() : null;

  const result = await escalateSacTicket(ctxOrErr, id, categoryId);
  if (result.ok) return Response.json({ ticket: result.ticket });
  if (result.code === "not_found") return sacTicketNotFound();
  if (result.code === "forbidden") return errorResponse("forbiddenRole");
  if (result.code === "ticket_closed" || result.code === "invalid_transition") return sacChangeConflict(result.code);
  const mapped = SAC_ESCALATION_ERRORS[result.code] ?? { status: 409, message: "El escalamiento no está permitido." };
  return Response.json({ error: result.code, message: mapped.message }, { status: mapped.status });
}

export async function handleListVisitors(
  request: Request,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!ctxOrErr.roles.includes(Role.PORTERIA) && !ctxOrErr.roles.includes(Role.ADMIN_PH)) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listVisitors(ctxOrErr) });
}

export async function handleListParcels(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!ctxOrErr.roles.includes(Role.PORTERIA) && !ctxOrErr.roles.includes(Role.ADMIN_PH)) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listParcels(ctxOrErr) });
}
