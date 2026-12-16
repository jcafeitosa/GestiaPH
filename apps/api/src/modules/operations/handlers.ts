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
  createReservationBlackout,
  createSecurityIncident,
  emitDueReservationReminders,
  listReservationBlackouts,
  listReservationsForUnits,
  removeReservationBlackout,
  transitionReservation,
  listCommonAreas,
  listObligations,
  listParcels,
  listPqrs,
  listReservations,
  InvalidCursorError,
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
import {
  checkOutPreAuthorized,
  checkOutWalkIn,
  createPreAuthorization,
  listOpenVisits,
  registerWalkIn,
  UnknownUnitError,
} from "./porteria-store.ts";
import { DocumentKeyUnavailableError } from "./visitor-document-crypto.ts";
import {
  checkAnticipation,
  checkDuration,
  validateMotivo,
  MAX_MOTIVO_LENGTH,
} from "./reservation-policy.ts";
import { MAX_IDENTIFIER_LENGTH, reservationBodyError, reservationBodySchema } from "./input-limits.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  canPreAuthorize,
  canRegisterEntry,
  checkAuthorizationWindow,
  checkClientEventId,
  checkPreAuthorizationFields,
  checkWalkInFields,
  checkWalkInIdentity,
} from "./visitor-policy.ts";
import { normalizeManualDocumentNumber } from "@gestiaph/contracts/id-document";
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
  isSacPriority,
  openTierFor,
  SAC_STATUSES,
  tenantViewableTiers,
  type SacStatus,
} from "./sac-policy.ts";
import { unitsOfUser } from "../directorio/service.ts";
import { personalDataIntakeResponse, resolvePersonalDataIntakeMode } from "../../compliance/personal-data-gate.ts";

/** Mensagens de erro de reserva, por código de regra (store e checagens de borda). */
const RESERVATION_ERROR_MESSAGES: Record<string, string> = {
  invalid_range: "Fechas inválidas: la fecha de fin debe ser posterior a la de inicio.",
  overlap: "Este horario ya no está disponible.",
  capacity: "El número de invitados supera el aforo de la zona.",
  unknown_area: "Zona común no encontrada.",
  too_long: "La reserva supera la duración máxima de la zona.",
  too_soon: "La reserva debe hacerse con al menos 24 horas de anticipación.",
  too_far: "La reserva no puede hacerse con más de 90 días de anticipación.",
  active_limit: "La unidad ya tiene el máximo de reservas activas.",
  unknown_unit: "Unidad no encontrada.",
  blackout: "Este horario está bloqueado por mantenimiento o por una orden de trabajo vigente.",
};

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

  // D-10: an unknown code is rejected, never folded into PQRS-PET silently; the UI offers "Otro" for PQRS-PET.
  const type_code = normalizePqrsTypeCode(body.type_code);
  if (!type_code) {
    return Response.json(
      { error: "unknown_type_code", message: "Tipo de PQRS desconocido." },
      { status: 422 },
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
    autoWorkTask: workTaskScope(ctxOrErr.roles, true).ok,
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
  const params = new URL(request.url).searchParams;
  const limitRaw = params.get("limit");
  const limit = limitRaw === null ? 50 : /^(?:[1-9]\d?|100)$/.test(limitRaw) ? Number(limitRaw) : Number.NaN;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return errorResponse("validationFailed");
  try {
    return Response.json(await listReservationsForUnits(ctxOrErr, units, { limit, cursor: params.get("cursor") ?? undefined }));
  } catch (err) {
    if (err instanceof InvalidCursorError) return errorResponse("validationFailed");
    throw err;
  }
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

  const params = new URL(request.url).searchParams;
  const limitRaw = params.get("limit");
  const limit = limitRaw === null ? 50 : /^(?:[1-9]\d?|100)$/.test(limitRaw) ? Number(limitRaw) : Number.NaN;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return errorResponse("validationFailed");
  try {
    return Response.json(await listReservations(ctxOrErr, { limit, cursor: params.get("cursor") ?? undefined }));
  } catch (err) {
    if (err instanceof InvalidCursorError) return errorResponse("validationFailed");
    throw err;
  }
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

  // RF-077: type, format and limits are checked here, at the edge, before any database access.
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  const parsed = reservationBodySchema.safeParse(raw);
  if (!parsed.success) return reservationBodyError(parsed.error);
  const body = parsed.data;

  // RN-3 is a pure rule: answered before any database access, as the reservation range test expects.
  if (!(Date.parse(body.starts_at) < Date.parse(body.ends_at))) {
    return Response.json(
      { error: "invalid_range", message: "Fechas inválidas: la fecha de fin debe ser posterior a la de inicio." },
      { status: 400 },
    );
  }
  // RF-077: the RN-9 window and the D-4 duration cap are checked at the edge too, before the unit lookup hits the database.
  const slot = { startsAt: new Date(body.starts_at), endsAt: new Date(body.ends_at) };
  for (const check of [checkAnticipation(slot, new Date()), checkDuration(slot)]) {
    if (!check.ok) {
      return Response.json(
        { error: check.code, message: RESERVATION_ERROR_MESSAGES[check.code] },
        { status: 400 },
      );
    }
  }
  // Residents book only for units they hold (M1 user link); admin_ph and director book for any unit of the coproperty.
  // RN-6 (US-5): when a unit-wide actor books for a unit they do not hold, the reservation is on
  // behalf of the holder: a motivo in es-CO is required, the creation is audited in its event
  // stream (store), and the titular is notified (M6 consumer of reservation.booking.created.v1).
  const unitWide = ctxOrErr.roles.some((r) => UNIT_WIDE_ROLES.includes(r));
  const heldUnits = await unitsOfUser(ctxOrErr.userId, ctxOrErr.copropertyId);
  const onBehalf = unitWide && !heldUnits.includes(body.unit_id);
  if (!unitWide && !heldUnits.includes(body.unit_id)) {
    return Response.json(
      { error: "unit_not_held", message: "Solo puede reservar en unidades de las que es titular o residente." },
      { status: 403 },
    );
  }
  let motivo: string | null = null;
  if (onBehalf) {
    const checked = validateMotivo(body.motivo);
    if (!checked.ok) {
      return Response.json(
        {
          error: checked.code,
          message:
            checked.code === "motivo_required"
              ? "Indique el motivo de la reserva en nombre del titular."
              : "El motivo no puede superar los " + MAX_MOTIVO_LENGTH + " caracteres.",
        },
        { status: 400 },
      );
    }
    motivo = checked.motivo;
  }

  const result = await createReservation(ctxOrErr, {
    area_id: body.area_id,
    unit_id: body.unit_id,
    starts_at: body.starts_at,
    ends_at: body.ends_at,
    guest_count: body.guest_count,
    motivo,
    onBehalf,
  });

  if (!result.ok) {
    const status =
      result.code === "invalid_range" || result.code.startsWith("too_") || result.code === "unknown_unit"
        ? 400
        : 409;
    return Response.json(
      { error: result.code, message: RESERVATION_ERROR_MESSAGES[result.code] },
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
    if (result.code === "blackout") {
      return Response.json(
        { error: "blackout", message: "Este horario está bloqueado por mantenimiento o por una orden de trabajo vigente." },
        { status: 409 },
      );
    }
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

// M7 RN-7 (US-6): blackout windows are admin/director data. Reads also open to porteria and staff,
// who see the blocked slots; writes stay with the two roles that manage common areas.
const BLACKOUT_READ_ROLES: string[] = [Role.ADMIN_PH, Role.DIRECTOR, Role.PORTERIA, Role.STAFF];
const BLACKOUT_WRITE_ROLES: string[] = [Role.ADMIN_PH, Role.DIRECTOR];

export async function handleListReservationBlackouts(request: Request, areaId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!hasAnyRole(ctxOrErr.roles, BLACKOUT_READ_ROLES)) return errorResponse("forbiddenRole");
  return Response.json({ items: await listReservationBlackouts(ctxOrErr, areaId) });
}

export async function handleCreateReservationBlackout(request: Request, areaId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!hasAnyRole(ctxOrErr.roles, BLACKOUT_WRITE_ROLES)) return errorResponse("forbiddenRole");

  let body: { starts_at?: unknown; ends_at?: unknown; reason?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "invalid_payload", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (typeof body.starts_at !== "string" || typeof body.ends_at !== "string" || !body.starts_at || !body.ends_at) {
    return Response.json({ error: "invalid_payload", message: "Faltan las fechas del bloqueo." }, { status: 400 });
  }
  if (
    body.reason !== undefined &&
    (typeof body.reason !== "string" || body.reason.trim().length === 0 || body.reason.trim().length > MAX_MOTIVO_LENGTH)
  ) {
    return Response.json(
      { error: "invalid_reason", message: "El motivo debe tener entre 1 y " + MAX_MOTIVO_LENGTH + " caracteres." },
      { status: 400 },
    );
  }

  const result = await createReservationBlackout(ctxOrErr, areaId, {
    starts_at: body.starts_at,
    ends_at: body.ends_at,
    reason: typeof body.reason === "string" ? body.reason : null,
  });
  if (!result.ok) {
    if (result.code === "invalid_range") {
      return Response.json(
        { error: "invalid_range", message: "Fechas inválidas: la fecha de fin debe ser posterior a la de inicio." },
        { status: 400 },
      );
    }
    if (result.code === "unknown_area") {
      return Response.json({ error: "unknown_area", message: "Zona común no encontrada." }, { status: 404 });
    }
    return Response.json(
      { error: "blackout_overlap", message: "Ya existe un bloqueo que se cruza con ese horario." },
      { status: 409 },
    );
  }
  return Response.json({ blackout: result.blackout }, { status: 201 });
}

export async function handleRemoveReservationBlackout(
  request: Request,
  areaId: string,
  blackoutId: string,
): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!hasAnyRole(ctxOrErr.roles, BLACKOUT_WRITE_ROLES)) return errorResponse("forbiddenRole");

  const result = await removeReservationBlackout(ctxOrErr, areaId, blackoutId);
  if (!result.ok) {
    return Response.json({ error: "not_found", message: "Bloqueo no encontrado." }, { status: 404 });
  }
  return Response.json({ removed: true });
}

// M7 RN-8 (US-7): per-tenant entry point for the scheduler. The scheduler host (one call per tenant)
// is external to this API, so the route is what actually calls emitDueReservationReminders.
export async function handleEmitReservationReminders(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!hasAnyRole(ctxOrErr.roles, [Role.ADMIN_PH])) return errorResponse("forbiddenRole");
  return Response.json(await emitDueReservationReminders(ctxOrErr));
}

type WorkOrderWindowParse =
  | { areaId?: string | null; startsAt?: Date | null; endsAt?: Date | null }
  | Response;

/**
 * #867: parses the optional area window (area_id, starts_at, ends_at) of a M11 work order from a
 * request body. An absent field stays undefined (the store keeps the stored value on PATCH);
 * null clears it. A non-string/non-null field answers 400 invalid_window here; the atomicity and
 * range rules are the store's call (checkWorkOrderWindow), which also answers invalid_window.
 */
function parseWorkOrderWindow(body: {
  area_id?: unknown;
  starts_at?: unknown;
  ends_at?: unknown;
}): WorkOrderWindowParse {
  const window: { areaId?: string | null; startsAt?: Date | null; endsAt?: Date | null } = {};
  const invalid = () =>
    Response.json(
      { error: "invalid_window", message: "La ventana de la orden de trabajo es inválida." },
      { status: 400 },
    );
  if (body.area_id !== undefined) {
    if (body.area_id !== null && (typeof body.area_id !== "string" || body.area_id.length > MAX_IDENTIFIER_LENGTH)) {
      return invalid();
    }
    window.areaId = body.area_id as string | null;
  }
  for (const [field, key] of [
    ["starts_at", "startsAt"],
    ["ends_at", "endsAt"],
  ] as const) {
    const value = body[field];
    if (value === undefined) continue;
    if (value === null) {
      window[key] = null;
      continue;
    }
    // RF-077: an unparseable date is refused here; an Invalid Date would otherwise reach the store.
    const date = typeof value === "string" ? new Date(value) : null;
    if (date === null || !Number.isFinite(date.getTime())) return invalid();
    window[key] = date;
  }
  return window;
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

  let body: { status?: unknown; assignee_user_id?: unknown; area_id?: unknown; starts_at?: unknown; ends_at?: unknown };
  try {
    body = (await request.json()) as {
      status?: unknown;
      assignee_user_id?: unknown;
      area_id?: unknown;
      starts_at?: unknown;
      ends_at?: unknown;
    };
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
    // RF-077: a string that is not a member id is refused here; membership itself is checked by the store.
    if (typeof body.assignee_user_id === "string" && !UUID_RE.test(body.assignee_user_id)) {
      return Response.json(
        { error: "invalid_assignee", message: "El responsable no es miembro de esta copropiedad." },
        { status: 400 },
      );
    }
    assigneeUserId = body.assignee_user_id;
  }

  const scope = workTaskScope(ctxOrErr.roles, assigneeUserId !== undefined);
  if (!scope.ok) return errorResponse("forbiddenRole");

  // #867: the optional area window travels with the status change; the store syncs the blackout.
  const window = parseWorkOrderWindow(body);
  if (window instanceof Response) return window;

  const result = await changeWorkTaskStatus(
    ctxOrErr,
    taskId,
    { status: body.status, ...(assigneeUserId !== undefined ? { assigneeUserId } : {}), ...window },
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
    if (result.code === "invalid_window") {
      return Response.json(
        { error: "invalid_window", message: "La ventana de la orden de trabajo es inválida." },
        { status: 400 },
      );
    }
    if (result.code === "unknown_area") {
      return Response.json({ error: "unknown_area", message: "Zona común no encontrada." }, { status: 404 });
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

  let body: { priority?: unknown; area_id?: unknown; starts_at?: unknown; ends_at?: unknown };
  try {
    body = (await request.json()) as { priority?: unknown; area_id?: unknown; starts_at?: unknown; ends_at?: unknown };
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

  // #867: an optional area window makes the new order block reservations from creation.
  const window = parseWorkOrderWindow(body);
  if (window instanceof Response) return window;

  const result = await createTaskFromPqrs(ctxOrErr, pqrsId, {
    priority: body.priority as WorkTaskPriority,
    ...window,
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
    if (result.code === "invalid_window") {
      return Response.json(
        { error: "invalid_window", message: "La ventana de la orden de trabajo es inválida." },
        { status: 400 },
      );
    }
    if (result.code === "unknown_area") {
      return Response.json({ error: "unknown_area", message: "Zona común no encontrada." }, { status: 404 });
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

  // Tier separation (#304): the tenant route serves only the tiers the caller may view (L1/L2 for customer
  // roles, never L0, which belongs to the platform queue behind a support session).
  const viewable = tenantViewableTiers(ctxOrErr.roles);
  if (viewable.length === 0) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listSacTickets(ctxOrErr, viewable) });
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

  // Tier separation (#304): a role outside every tier queue gets 403 before any lookup; a role that
  // may see some tier but not this ticket's tier gets the same 404 as a missing ticket.
  const viewable = tenantViewableTiers(ctxOrErr.roles);
  if (viewable.length === 0) return errorResponse("forbiddenRole");
  const row = await getSacTicket(ctxOrErr, id);
  if (!row || !viewable.includes(row.tier)) return sacTicketNotFound();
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

/** POST /v1/sac/tickets/:id/assign. Body { assignee_user_id }. The store requires the assignee to be a member of this coproperty (RF-166). */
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
    if (result.code === "invalid_assignee") {
      return Response.json(
        { error: "invalid_assignee", message: "El responsable no es miembro de esta copropiedad." },
        { status: 400 },
      );
    }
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

const VISITOR_IDENTITY_MESSAGES: Record<string, string> = {
  name_required: "El nombre del visitante es obligatorio.",
  document_required: "El documento del visitante es obligatorio.",
  invalid_client_event_id: "El identificador del evento no es válido.",
  invalid_field: "La solicitud contiene campos no permitidos.",
  invalid_document_number: "El número de documento no tiene un formato válido.",
};

const PRE_AUTH_WINDOW_MESSAGES: Record<string, string> = {
  invalid_range: "El rango de fechas de la visita no es válido.",
  window_in_past: "La visita ya terminó. Indique una fecha futura.",
  too_long: "La autorización supera el plazo máximo permitido.",
};

const PRE_AUTH_FORBIDDEN_NO_LINK =
  "Solo administración o portería pueden pre-autorizar visitas. Los residentes podrán hacerlo cuando su usuario quede vinculado a su unidad.";

/**
 * POST /v1/porteria/visits. Walk-in entries (RN-1) are registered by portería and admin, and the document number is
 * sealed before it is stored. A pre-authorization (kind pre_registered) is created by admin, portería, or a resident
 * for a unit they are linked to (M1 membership). A repeated client_event_id answers 200 with the original (RN-6).
 */
export async function handleRegisterVisit(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: "invalid_json", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json(
      { error: "invalid_payload", message: "Cuerpo JSON inválido." },
      { status: 400 },
    );
  }

  const kind = body.kind ?? "walk_in";
  if (kind !== "walk_in" && kind !== "pre_registered") {
    return Response.json(
      { error: "invalid_kind", message: "Tipo de visita inválido." },
      { status: 400 },
    );
  }

  // RF-149 (#421): visitor intake with real personal data stays blocked until the legal opinion.
  // Development/test synthetic intake stays allowed (minimised: document optional, photo never taken).
  const intakeMode = await resolvePersonalDataIntakeMode(ctxOrErr);
  const intakeBlocked = personalDataIntakeResponse(intakeMode);
  if (intakeBlocked) return intakeBlocked;

  // J1 offline queue: an offline client may send its stable event id as the Idempotency-Key
  // header instead of the body field. The header only fills an absent body value; the existing
  // checkClientEventId validation below still decides validity (400 invalid_client_event_id).
  if (body.client_event_id === undefined) {
    const headerKey = request.headers.get("idempotency-key");
    if (headerKey !== null) body.client_event_id = headerKey;
  }

  // Strict schema first (CISO review P1): any key outside the allow-list is refused before anything else runs.
  // The answer names no key and no value, so a raw scan sent by mistake is never echoed.
  const fields =
    kind === "pre_registered"
      ? checkPreAuthorizationFields(body)
      : checkWalkInFields(body);
  if (!fields.ok) {
    return Response.json(
      { error: "invalid_field", message: VISITOR_IDENTITY_MESSAGES.invalid_field },
      { status: 400 },
    );
  }

  if (kind === "pre_registered") return handlePreAuthorization(ctxOrErr, body);

  if (!canRegisterEntry(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  const identity = checkWalkInIdentity(body, { documentOptional: intakeMode === "synthetic" });
  if (!identity.ok) {
    return Response.json(
      {
        error: identity.code,
        message: VISITOR_IDENTITY_MESSAGES[identity.code] ?? "Datos del visitante inválidos.",
      },
      { status: 400 },
    );
  }
  // Typed by hand: format only (same rule as the scan parser). Only the normalized number is sealed.
  // Absent/blank reaches here only in synthetic intake, where the document is optional (#421).
  const hasDocument = typeof body.document_number === "string" && body.document_number.trim().length > 0;
  const documentNumber = hasDocument ? normalizeManualDocumentNumber(body.document_number) : null;
  if (hasDocument && documentNumber === null) {
    return Response.json(
      { error: "invalid_document_number", message: VISITOR_IDENTITY_MESSAGES.invalid_document_number },
      { status: 400 },
    );
  }
  // Optional offline idempotency key (RN-6).
  const eventId = checkClientEventId(body.client_event_id);
  if (!eventId.ok) {
    return Response.json(
      { error: eventId.code, message: VISITOR_IDENTITY_MESSAGES[eventId.code] },
      { status: 400 },
    );
  }
  // Optional unit that receives the visitor, and the desk note. Both are checked against the tenant in the store.
  const unitId = typeof body.unit_id === "string" ? body.unit_id : null;
  const destination =
    typeof body.destination === "string" && body.destination.trim().length > 0 ? body.destination.trim() : null;

  try {
    const { row, replayed } = await registerWalkIn(ctxOrErr, {
      visitorName: body.visitor_name as string,
      documentType: hasDocument ? "CC" : null,
      documentNumber,
      clientEventId: typeof body.client_event_id === "string" ? body.client_event_id : null,
      unitId,
      destination,
    });
    return Response.json(
      {
        visit: {
          id: row.id,
          kind: "walk_in",
          status: "checked_in",
          visitor_name: row.visitor_name,
          checked_in_at: row.checked_in_at,
        },
      },
      { status: replayed ? 200 : 201 },
    );
  } catch (err) {
    if (err instanceof UnknownUnitError) {
      return Response.json({ error: "not_found", message: "Unidad no encontrada." }, { status: 404 });
    }
    if (err instanceof DocumentKeyUnavailableError) {
      return Response.json(
        { error: "document_storage_unavailable", message: "El registro del documento no está disponible en este momento." },
        { status: 503 },
      );
    }
    throw err;
  }
}

async function handlePreAuthorization(ctx: TenantContext, body: Record<string, unknown>): Promise<Response> {
  const staff = hasAnyRole(ctx.roles, [Role.ADMIN_PH, Role.PORTERIA]);
  const resident = hasAnyRole(ctx.roles, [Role.RESIDENTE, Role.COPROPIETARIO]);
  if (!staff && !resident) {
    return Response.json(
      { error: "pre_authorization_forbidden", message: PRE_AUTH_FORBIDDEN_NO_LINK },
      { status: 403 },
    );
  }

  // A resident may pre-authorize only for a unit they are linked to (M1 membership, valid today).
  const units = staff ? [] : await unitsOfUser(ctx.userId, ctx.copropertyId);
  if (!staff && units.length === 0) {
    return Response.json(
      { error: "pre_authorization_forbidden", message: PRE_AUTH_FORBIDDEN_NO_LINK },
      { status: 403 },
    );
  }

  const unitId = typeof body.unit_id === "string" ? body.unit_id : null;
  if (unitId === null || !UUID_RE.test(unitId)) {
    return Response.json(
      { error: "unit_required", message: "Indique la unidad que recibe la visita." },
      { status: 400 },
    );
  }
  const gate = canPreAuthorize({ roles: ctx.roles, hasUnitLink: units.length > 0, unitIsOwn: units.includes(unitId) });
  if (!gate.ok) {
    return Response.json(
      { error: "pre_authorization_forbidden", message: "Solo puede pre-autorizar visitas para su propia unidad." },
      { status: 403 },
    );
  }

  if (typeof body.visitor_name !== "string" || body.visitor_name.trim().length === 0) {
    return Response.json(
      { error: "name_required", message: VISITOR_IDENTITY_MESSAGES.name_required },
      { status: 400 },
    );
  }

  const validFrom = typeof body.valid_from === "string" ? new Date(body.valid_from) : null;
  const validTo = typeof body.valid_to === "string" ? new Date(body.valid_to) : null;
  if (validFrom === null || validTo === null) {
    return Response.json({ error: "invalid_range", message: PRE_AUTH_WINDOW_MESSAGES.invalid_range }, { status: 400 });
  }
  const window = checkAuthorizationWindow({ validFrom, validTo }, new Date());
  if (!window.ok) {
    return Response.json(
      { error: window.code, message: PRE_AUTH_WINDOW_MESSAGES[window.code] ?? PRE_AUTH_WINDOW_MESSAGES.invalid_range },
      { status: 400 },
    );
  }

  const eventId = checkClientEventId(body.client_event_id);
  if (!eventId.ok) {
    return Response.json(
      { error: eventId.code, message: VISITOR_IDENTITY_MESSAGES[eventId.code] },
      { status: 400 },
    );
  }

  const result = await createPreAuthorization(ctx, {
    unitId,
    visitorName: body.visitor_name,
    validFrom,
    validTo,
    clientEventId: typeof body.client_event_id === "string" ? body.client_event_id : null,
    hostUserId: ctx.userId,
  });
  if (!result.ok) {
    return Response.json({ error: "not_found", message: "Unidad no encontrada." }, { status: 404 });
  }
  return Response.json(
    { visit: { ...result.visit, kind: "pre_registered" } },
    { status: result.replayed ? 200 : 201 },
  );
}

export async function handleListParcels(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!ctxOrErr.roles.includes(Role.PORTERIA) && !ctxOrErr.roles.includes(Role.ADMIN_PH)) {
    return errorResponse("forbiddenRole");
  }

  return Response.json({ items: await listParcels(ctxOrErr) });
}

const CHECK_OUT_MESSAGES: Record<
	string,
	{ status: number; error: string; message: string }
> = {
	not_found: {
		status: 404,
		error: "not_found",
		message: "Visita no encontrada.",
	},
	record_purged: {
		status: 409,
		error: "record_purged",
		message: "El registro ya fue anonimizado por la retención.",
	},
	invalid_transition: {
		status: 409,
		error: "invalid_transition",
		message:
			"La visita no está dentro de la unidad y no puede registrar salida.",
	},
};

/**
 * POST /v1/porteria/visits/:id/check-out. Gate staff only (portería, admin). A walk-in id starts with `vis-` and lives
 * on visitor_log; a pre-authorized id is a UUID on visits. Repeating the call answers 200 with the original instant.
 * The answer carries no personal data (no name, no document).
 */
export async function handleCheckOutVisit(
	request: Request,
	id: string,
): Promise<Response> {
	const ctxOrErr = await requireTenantContext(request);
	if (ctxOrErr instanceof Response) return ctxOrErr;
	if (!canRegisterEntry(ctxOrErr.roles)) return errorResponse("forbiddenRole");

	// J1 offline: checkout is idempotent by construction (checked_out_at is written once and a
	// replay answers the original instant). An Idempotency-Key header is accepted for the offline
	// retry contract and validated when present; a malformed key is refused before any write.
	const checkoutKey = request.headers.get("idempotency-key");
	if (checkoutKey !== null && !checkClientEventId(checkoutKey).ok) {
		return Response.json(
			{ error: "invalid_client_event_id", message: "El identificador del evento no es válido." },
			{ status: 400 },
		);
	}

	const actor = ctxOrErr.roles.includes(Role.PORTERIA) ? "porteria" : "admin";
	const result = id.startsWith("vis-")
		? await checkOutWalkIn(ctxOrErr, id)
		: UUID_RE.test(id)
			? await checkOutPreAuthorized(ctxOrErr, id, actor)
			: ({ ok: false, code: "not_found" } as const);

	if (!result.ok) {
		const mapped = CHECK_OUT_MESSAGES[result.code] ?? {
			status: 404,
			error: "not_found",
			message: "Visita no encontrada.",
		};
		return Response.json(
			{ error: mapped.error, message: mapped.message },
			{ status: mapped.status },
		);
	}
	return Response.json({ visit: result.record }, { status: 200 });
}

/** GET /v1/porteria/visits/open: open walk-ins and checked-in pre-authorized visits for the gate. */
export async function handleListOpenVisits(
	request: Request,
): Promise<Response> {
	const ctxOrErr = await requireTenantContext(request);
	if (ctxOrErr instanceof Response) return ctxOrErr;
	if (!canRegisterEntry(ctxOrErr.roles)) return errorResponse("forbiddenRole");
	return Response.json({ items: await listOpenVisits(ctxOrErr) });
}
