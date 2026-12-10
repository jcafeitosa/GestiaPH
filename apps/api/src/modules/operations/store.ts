import { randomUUID } from "node:crypto";
import { and, eq, gt, lt, max, notInArray, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import {
  commonArea,
  obligation,
  parcel,
  pqrs,
  reservation,
  sacCategory,
  sacSlaPolicy,
  sacTicket,
  sacTicketEvent,
  securityIncident,
  visitorLog,
  workTask,
} from "../../db/schema.ts";
import { colombianHolidays } from "../../comms/contact-window.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B } from "../../tenant/dev-store.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { canTransitionPqrs, type PqrsStatus } from "./pqrs-status.ts";
import {
  type BusinessCalendar,
  canEscalateFrom,
  checkEscalation,
  checkSacTransition,
  deadlinesForTicket,
  type EscalationError,
  nextTierFor,
  SAC_OPENING_PRIORITY,
  type SacPriority,
  type SacStatus,
  type SacTier,
  type SlaPolicy,
} from "./sac-policy.ts";
import {
  checkActiveLimit,
  checkAnticipation,
  checkDuration,
  checkTransition,
  initialStatus,
  type ReservationActor,
  type ReservationStatus,
} from "./reservation-policy.ts";

export type ObligationRecord = {
  id: string;
  copropertyId: string;
  title: string;
  due_date: string;
  area: "SST" | "DIAN" | "SEGURO" | "ASCENSOR" | "LEGAL";
  council_signature_required: boolean;
};

export type PqrsRecord = {
  id: string;
  copropertyId: string;
  radicado_number: number;
  subject: string;
  type_code: string;
  routed_to: "M5" | "M11" | "M21" | "M25" | "M33";
  status: PqrsStatus;
  created_at: string;
};

export type CommonArea = {
  id: string;
  copropertyId: string;
  name: string;
  max_occupancy: number;
  approval_mode: "auto" | "manual";
};

export type Reservation = {
  id: string;
  copropertyId: string;
  area_id: string;
  unit_id: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
  status: "pending" | "confirmed" | "rejected" | "cancelled";
};

export type WorkTask = {
  id: string;
  copropertyId: string;
  title: string;
  status: "todo" | "in_progress" | "in_review" | "done" | "blocked";
  priority: "routine" | "high" | "emergency";
  source_type: "manual" | "pqrs" | "mqtt" | "inspection" | "preventive_plan";
  source_id: string | null;
  due_at: string | null;
  assignee_user_id: string | null;
};

export type SecurityIncident = {
  id: string;
  copropertyId: string;
  kind: "novedad" | "incidente" | "hallazgo" | "entrega_turno";
  severity: "low" | "medium" | "high" | "critical";
  summary: string;
  status: "radicado" | "en_investigacion" | "en_tramite" | "cerrado" | "archivado";
  created_at: string;
};

export type SacTicket = {
  id: string;
  copropertyId: string;
  tier: SacTier;
  subject: string;
  status: SacStatus;
  priority: string | null;
  requester_user_id: string | null;
  assignee_user_id: string | null;
  opened_at: string;
  first_response_due_at: string | null;
  resolution_due_at: string | null;
  first_responded_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
};

export type SacTicketEvent = {
  seq: number;
  action: "open" | "status" | "assign" | "comment" | "priority" | "escalate";
  from_status: string | null;
  to_status: string | null;
  tier_from: string | null;
  tier_to: string | null;
  actor_user_id: string;
  payload: Record<string, unknown>;
  created_at: string;
};

export type VisitorLog = {
  id: string;
  copropertyId: string;
  visitor_name: string;
  checked_in_at: string;
};

export type ParcelPending = {
  id: string;
  copropertyId: string;
  recipient_unit: string;
  received_at: string;
};

export type ReservationCreateInput = {
  area_id: string;
  unit_id: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
};

export type ReservationCreateResult =
  | { ok: true; reservation: Reservation }
  | {
      ok: false;
      code:
        | "invalid_range"
        | "too_long"
        | "too_soon"
        | "too_far"
        | "overlap"
        | "capacity"
        | "active_limit"
        | "unknown_area";
    };

export type ReservationTransitionResult =
  | { ok: true; reservation: Reservation }
  | { ok: false; code: "not_found" | "invalid_transition" | "forbidden" };

const iso = (d: Date): string => d.toISOString();

function toObligation(row: typeof obligation.$inferSelect): ObligationRecord {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    title: row.title,
    due_date: row.dueDate,
    area: row.area as ObligationRecord["area"],
    council_signature_required: row.councilSignatureRequired,
  };
}

function toPqrs(row: typeof pqrs.$inferSelect): PqrsRecord {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    radicado_number: row.radicadoNumber,
    subject: row.subject,
    type_code: row.typeCode,
    routed_to: row.routedTo as PqrsRecord["routed_to"],
    status: row.status as PqrsRecord["status"],
    created_at: iso(row.createdAt),
  };
}

function toCommonArea(row: typeof commonArea.$inferSelect): CommonArea {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    name: row.name,
    max_occupancy: row.maxOccupancy,
    approval_mode: row.approvalMode as CommonArea["approval_mode"],
  };
}

function toReservation(row: typeof reservation.$inferSelect): Reservation {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    area_id: row.areaId,
    unit_id: row.unitId,
    starts_at: iso(row.startsAt),
    ends_at: iso(row.endsAt),
    guest_count: row.guestCount,
    status: row.status as Reservation["status"],
  };
}

function toWorkTask(row: typeof workTask.$inferSelect): WorkTask {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    title: row.title,
    status: row.status as WorkTask["status"],
    priority: row.priority as WorkTask["priority"],
    source_type: row.sourceType as WorkTask["source_type"],
    source_id: row.sourceId,
    due_at: row.dueAt ? iso(row.dueAt) : null,
    assignee_user_id: row.assigneeUserId,
  };
}

function toSecurityIncident(row: typeof securityIncident.$inferSelect): SecurityIncident {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    kind: row.kind as SecurityIncident["kind"],
    severity: row.severity as SecurityIncident["severity"],
    summary: row.summary,
    status: row.status as SecurityIncident["status"],
    created_at: iso(row.createdAt),
  };
}

function toSacTicket(row: typeof sacTicket.$inferSelect): SacTicket {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    tier: row.tier as SacTier,
    subject: row.subject,
    status: row.status as SacStatus,
    priority: row.priority,
    requester_user_id: row.requesterUserId,
    assignee_user_id: row.assigneeUserId,
    opened_at: iso(row.openedAt),
    first_response_due_at: row.firstResponseDueAt ? iso(row.firstResponseDueAt) : null,
    resolution_due_at: row.resolutionDueAt ? iso(row.resolutionDueAt) : null,
    first_responded_at: row.firstRespondedAt ? iso(row.firstRespondedAt) : null,
    resolved_at: row.resolvedAt ? iso(row.resolvedAt) : null,
    closed_at: row.closedAt ? iso(row.closedAt) : null,
  };
}

function toSacTicketEvent(row: typeof sacTicketEvent.$inferSelect): SacTicketEvent {
  return {
    seq: row.seq,
    action: row.action as SacTicketEvent["action"],
    from_status: row.fromStatus,
    to_status: row.toStatus,
    tier_from: row.tierFrom,
    tier_to: row.tierTo,
    actor_user_id: row.actorUserId,
    payload: row.payload as Record<string, unknown>,
    created_at: iso(row.createdAt),
  };
}

function toVisitor(row: typeof visitorLog.$inferSelect): VisitorLog {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    visitor_name: row.visitorName,
    checked_in_at: iso(row.checkedInAt),
  };
}

function toParcel(row: typeof parcel.$inferSelect): ParcelPending {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    recipient_unit: row.recipientUnit,
    received_at: iso(row.receivedAt),
  };
}

export function listObligations(ctx: TenantContext): Promise<ObligationRecord[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(obligation).where(eq(obligation.copropertyId, ctx.copropertyId)).orderBy(obligation.id)).map(toObligation),
  );
}

export function listPqrs(ctx: TenantContext): Promise<PqrsRecord[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(pqrs).where(eq(pqrs.copropertyId, ctx.copropertyId)).orderBy(pqrs.id)).map(toPqrs),
  );
}

export function createPqrs(
  ctx: TenantContext,
  subject: string,
  typeCode: string,
  routedTo: PqrsRecord["routed_to"],
): Promise<PqrsRecord> {
  return withTenantContext(ctx, async (tx) => {
    // Serializes radicado assignment per coproperty; the unique (coproperty_id, radicado_number) is the backstop.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`pqrs:${ctx.copropertyId}`}, 0))`);
    const [last] = await tx
      .select({ max: max(pqrs.radicadoNumber) })
      .from(pqrs)
      .where(eq(pqrs.copropertyId, ctx.copropertyId));
    const radicadoNumber = (last?.max ?? 0) + 1;
    const [row] = await tx
      .insert(pqrs)
      .values({ copropertyId: ctx.copropertyId, radicadoNumber, subject, typeCode, routedTo, status: "open" })
      .returning();
    if (!row) throw new Error("insert returned no row");
    return toPqrs(row);
  });
}

export function getPqrs(ctx: TenantContext, id: string): Promise<PqrsRecord | null> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(pqrs)
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)));
    return row ? toPqrs(row) : null;
  });
}

export type PqrsStatusChangeResult =
  | { ok: true; pqrs: PqrsRecord }
  | { ok: false; code: "not_found" }
  | { ok: false; code: "invalid_transition"; from: PqrsStatus };

/** Locks the case row, checks the transition rule, then updates the status in the same transaction. */
export function changePqrsStatus(
  ctx: TenantContext,
  id: string,
  toStatus: PqrsStatus,
): Promise<PqrsStatusChangeResult> {
  return withTenantContext(ctx, async (tx): Promise<PqrsStatusChangeResult> => {
    const [current] = await tx
      .select()
      .from(pqrs)
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    const from = current.status as PqrsStatus;
    if (!canTransitionPqrs(from, toStatus)) return { ok: false, code: "invalid_transition", from };
    const [row] = await tx
      .update(pqrs)
      .set({ status: toStatus })
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)))
      .returning();
    if (!row) throw new Error("update returned no row");
    return { ok: true, pqrs: toPqrs(row) };
  });
}

export function listCommonAreas(ctx: TenantContext): Promise<CommonArea[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(commonArea).where(eq(commonArea.copropertyId, ctx.copropertyId)).orderBy(commonArea.id)).map(toCommonArea),
  );
}

export function listReservations(ctx: TenantContext): Promise<Reservation[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(reservation).where(eq(reservation.copropertyId, ctx.copropertyId)).orderBy(reservation.id)).map(toReservation),
  );
}

/**
 * Checks the area, capacity and overlap, then inserts. The advisory lock is per (coproperty, area),
 * so two concurrent requests for the same area cannot both pass the overlap check.
 */
export function createReservation(
  ctx: TenantContext,
  input: ReservationCreateInput,
  now: Date = new Date(),
): Promise<ReservationCreateResult> {
  const startsAt = new Date(input.starts_at);
  const endsAt = new Date(input.ends_at);
  if (
    !Number.isFinite(startsAt.getTime()) ||
    !Number.isFinite(endsAt.getTime()) ||
    startsAt >= endsAt
  ) {
    return Promise.resolve({ ok: false, code: "invalid_range" });
  }
  // M7 rules that need no database: duration cap (D-4) and anticipation window (RN-9).
  const window = { startsAt, endsAt };
  const duration = checkDuration(window);
  if (!duration.ok) return Promise.resolve({ ok: false, code: "too_long" });
  const anticipation = checkAnticipation(window, now);
  if (!anticipation.ok) {
    return Promise.resolve({ ok: false, code: anticipation.code === "too_soon" ? "too_soon" : "too_far" });
  }

  return withTenantContext(ctx, async (tx): Promise<ReservationCreateResult> => {
    const [area] = await tx
      .select()
      .from(commonArea)
      .where(and(eq(commonArea.copropertyId, ctx.copropertyId), eq(commonArea.id, input.area_id)));
    if (!area) return { ok: false, code: "unknown_area" };
    if (input.guest_count > area.maxOccupancy) return { ok: false, code: "capacity" };

    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`reservation:${ctx.copropertyId}:${input.area_id}`}, 0))`,
    );
    const [conflict] = await tx
      .select({ id: reservation.id })
      .from(reservation)
      .where(
        and(
          eq(reservation.copropertyId, ctx.copropertyId),
          eq(reservation.areaId, input.area_id),
          notInArray(reservation.status, ["cancelled", "rejected"]),
          lt(reservation.startsAt, endsAt),
          gt(reservation.endsAt, startsAt),
        ),
      )
      .limit(1);
    if (conflict) return { ok: false, code: "overlap" };

    // D-2: the unit lock serialises concurrent requests of one unit across areas, before the count.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`reservation-unit:${ctx.copropertyId}:${input.unit_id}`}, 0))`,
    );
    const [{ active = 0 } = {}] = await tx
      .select({ active: sql<number>`count(*)::int` })
      .from(reservation)
      .where(
        and(
          eq(reservation.copropertyId, ctx.copropertyId),
          eq(reservation.unitId, input.unit_id),
          notInArray(reservation.status, ["cancelled", "rejected"]),
          // Only reservations that have not ended count as active (D-2); past ones do not hold a slot.
          gt(reservation.endsAt, now),
        ),
      );
    const limit = checkActiveLimit(Number(active));
    if (!limit.ok) return { ok: false, code: "active_limit" };

    const [row] = await tx
      .insert(reservation)
      .values({
        copropertyId: ctx.copropertyId,
        areaId: input.area_id,
        unitId: input.unit_id,
        startsAt,
        endsAt,
        guestCount: input.guest_count,
        status: initialStatus(area.approvalMode === "auto" ? "auto" : "manual"),
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    return { ok: true, reservation: toReservation(row) };
  });
}

/**
 * Moves a reservation through checkTransition (RN-4b, RN-5). The update is guarded by the status that was read,
 * so two admins cannot both confirm, or confirm and cancel, the same reservation.
 */
export function transitionReservation(
  ctx: TenantContext,
  id: string,
  to: ReservationStatus,
  actor: ReservationActor,
): Promise<ReservationTransitionResult> {
  return withTenantContext(ctx, async (tx): Promise<ReservationTransitionResult> => {
    const [row] = await tx
      .select()
      .from(reservation)
      .where(and(eq(reservation.copropertyId, ctx.copropertyId), eq(reservation.id, id)));
    if (!row) return { ok: false, code: "not_found" };
    const check = checkTransition(row.status as ReservationStatus, to, actor);
    if (!check.ok) {
      return { ok: false, code: check.code === "forbidden" ? "forbidden" : "invalid_transition" };
    }
    const [updated] = await tx
      .update(reservation)
      .set({ status: to })
      .where(
        and(
          eq(reservation.copropertyId, ctx.copropertyId),
          eq(reservation.id, id),
          // Optimistic guard: the app role has no row lock (only UPDATE(status)), so a concurrent change
          // that already moved the row makes this update touch nothing.
          eq(reservation.status, row.status),
        ),
      )
      .returning();
    if (!updated) return { ok: false, code: "invalid_transition" };
    return { ok: true, reservation: toReservation(updated) };
  });
}


export function listWorkTasks(ctx: TenantContext): Promise<WorkTask[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(workTask).where(eq(workTask.copropertyId, ctx.copropertyId)).orderBy(workTask.id)).map(toWorkTask),
  );
}

export type WorkTaskPatch = { status: WorkTask["status"]; assigneeUserId?: string | null };

/**
 * Updates a work task (CEO decision 2026-12-10). `ownOnly` (staff) limits the write to tasks assigned to
 * ctx.userId: a task that is not theirs matches no row and answers null, the same as a missing task.
 * Only admin_ph and director may change the assignee; the handler checks that before calling this.
 */
export function updateWorkTask(
  ctx: TenantContext,
  taskId: string,
  patch: WorkTaskPatch,
  options: { ownOnly: boolean },
): Promise<WorkTask | null> {
  const set: Partial<typeof workTask.$inferInsert> = { status: patch.status };
  if (patch.assigneeUserId !== undefined) set.assigneeUserId = patch.assigneeUserId;
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .update(workTask)
      .set(set)
      .where(
        and(
          eq(workTask.copropertyId, ctx.copropertyId),
          eq(workTask.id, taskId),
          options.ownOnly ? eq(workTask.assigneeUserId, ctx.userId) : undefined,
        ),
      )
      .returning();
    return row ? toWorkTask(row) : null;
  });
}

export function listSecurityIncidents(ctx: TenantContext): Promise<SecurityIncident[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(securityIncident).where(eq(securityIncident.copropertyId, ctx.copropertyId)).orderBy(securityIncident.id)).map(
      toSecurityIncident,
    ),
  );
}

export function createSecurityIncident(
  ctx: TenantContext,
  input: { kind: SecurityIncident["kind"]; severity: SecurityIncident["severity"]; summary: string },
): Promise<SecurityIncident> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .insert(securityIncident)
      .values({
        copropertyId: ctx.copropertyId,
        kind: input.kind,
        severity: input.severity,
        summary: input.summary.trim(),
        status: "radicado",
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    return toSecurityIncident(row);
  });
}

export function listSacTickets(ctx: TenantContext): Promise<SacTicket[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(sacTicket).where(eq(sacTicket.copropertyId, ctx.copropertyId)).orderBy(sacTicket.id)).map(toSacTicket),
  );
}

/** One ticket of the coproperty in scope. Another coproperty's id answers null: RLS hides the row (RN-1). */
export function getSacTicket(ctx: TenantContext, id: string): Promise<SacTicket | null> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(sacTicket)
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)));
    return row ? toSacTicket(row) : null;
  });
}

/** The append-only history of one ticket, oldest first. Empty for another coproperty's ticket (RLS). */
export function listSacTicketEvents(ctx: TenantContext, ticketId: string): Promise<SacTicketEvent[]> {
  return withTenantContext(ctx, async (tx) =>
    (
      await tx
        .select()
        .from(sacTicketEvent)
        .where(and(eq(sacTicketEvent.copropertyId, ctx.copropertyId), eq(sacTicketEvent.ticketId, ticketId)))
        .orderBy(sacTicketEvent.seq)
    ).map(toSacTicketEvent),
  );
}

/** Country of the SAC product (D-13: Colombia only). Selects the SLA rows and the holiday calendar. */
const SAC_COUNTRY = "CO";

/** Holiday dates of the calendar's country for the years a deadline can reach (RN-7). Unknown country fails loudly. */
function holidaysOf(calendar: { holidayCountry: string }, now: Date): Set<string> {
  if (calendar.holidayCountry !== "CO") throw new Error(`no holiday calendar for ${calendar.holidayCountry}`);
  const year = now.getUTCFullYear();
  return new Set([...colombianHolidays(year), ...colombianHolidays(year + 1)]);
}

/**
 * The SLA policies visible to the tenant in scope, mapped to the pure shape (sac-policy.ts). RLS returns the platform
 * defaults plus the coproperty's own overrides (D-9); resolveSlaPolicy picks the override when one matches.
 */
async function slaPoliciesFor(tx: DbTx, now: Date): Promise<SlaPolicy[]> {
  const rows = await tx.select().from(sacSlaPolicy).where(eq(sacSlaPolicy.countryCode, SAC_COUNTRY));
  return rows.map((row): SlaPolicy => {
    const raw = row.calendar as
      | { utcOffsetMinutes: number; workingWeekdays: number[]; workdayStartMinute: number; workdayEndMinute: number; holidayCountry: string }
      | null;
    const calendar: BusinessCalendar | null = raw
      ? {
          utcOffsetMinutes: raw.utcOffsetMinutes,
          workingWeekdays: raw.workingWeekdays,
          workdayStartMinute: raw.workdayStartMinute,
          workdayEndMinute: raw.workdayEndMinute,
          holidays: holidaysOf(raw, now),
        }
      : null;
    return {
      tier: row.tier as SacTier,
      priority: row.priority as SacPriority,
      countryCode: row.countryCode,
      scopeId: row.copropertyId,
      firstResponseMinutes: row.firstResponseMinutes,
      resolutionMinutes: row.resolutionMinutes,
      calendar,
    };
  });
}

/**
 * Opens an L2 ticket in status nuevo, requested by the actor, and writes the `open` event in the same transaction.
 * The tier is fixed to L2 here; the route decides who may open (openTierFor). The deadlines come from the SLA policy
 * for L2 and the opening priority (SAC_OPENING_PRIORITY), measured from `now`.
 */
export function createSacTicket(ctx: TenantContext, subject: string, now: Date = new Date()): Promise<SacTicket> {
  return withTenantContext(ctx, async (tx) => {
    const policies = await slaPoliciesFor(tx, now);
    const dues = deadlinesForTicket(
      policies,
      { tier: "L2", priority: SAC_OPENING_PRIORITY, countryCode: SAC_COUNTRY, scopeId: ctx.copropertyId },
      now,
    );
    const [row] = await tx
      .insert(sacTicket)
      .values({
        id: `sac-${randomUUID()}`,
        copropertyId: ctx.copropertyId,
        tier: "L2",
        subject: subject.trim(),
        status: "nuevo",
        priority: SAC_OPENING_PRIORITY,
        requesterUserId: ctx.userId,
        openedAt: now,
        firstResponseDueAt: dues.firstResponseDueAt,
        resolutionDueAt: dues.resolutionDueAt,
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    await tx.insert(sacTicketEvent).values({
      copropertyId: ctx.copropertyId,
      ticketId: row.id,
      action: "open",
      toStatus: "nuevo",
      actorUserId: ctx.userId,
    });
    return toSacTicket(row);
  });
}

export type SacTicketChangeResult =
  | { ok: true; ticket: SacTicket }
  | { ok: false; code: "not_found" }
  | { ok: false; code: "invalid_transition"; from: SacStatus }
  | { ok: false; code: "ticket_closed" };

/**
 * Moves a ticket to `toStatus` as an agent (sac-policy checkSacTransition). Locks the row, checks the edge, updates the
 * status and the timestamps it drives, and appends one `status` event, all in one transaction.
 */
export function changeSacTicketStatus(ctx: TenantContext, id: string, toStatus: SacStatus): Promise<SacTicketChangeResult> {
  return withTenantContext(ctx, async (tx): Promise<SacTicketChangeResult> => {
    const [current] = await tx
      .select()
      .from(sacTicket)
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    const from = current.status as SacStatus;
    const check = checkSacTransition(from, toStatus, "agent");
    if (!check.ok) return { ok: false, code: "invalid_transition", from };
    const now = new Date();
    const [row] = await tx
      .update(sacTicket)
      .set({
        status: toStatus,
        firstRespondedAt: current.firstRespondedAt ?? now,
        resolvedAt: toStatus === "resuelto" ? now : current.resolvedAt,
        closedAt: toStatus === "cerrado" ? now : current.closedAt,
      })
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .returning();
    if (!row) throw new Error("update returned no row");
    await tx.insert(sacTicketEvent).values({
      copropertyId: ctx.copropertyId,
      ticketId: id,
      action: "status",
      fromStatus: from,
      toStatus,
      actorUserId: ctx.userId,
    });
    return { ok: true, ticket: toSacTicket(row) };
  });
}

/** Sets the assignee of an open ticket and appends an `assign` event. A closed ticket is not reassigned. */
export function assignSacTicket(
  ctx: TenantContext,
  id: string,
  assigneeUserId: string,
): Promise<SacTicketChangeResult> {
  return withTenantContext(ctx, async (tx): Promise<SacTicketChangeResult> => {
    const [current] = await tx
      .select()
      .from(sacTicket)
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (current.status === "cerrado") return { ok: false, code: "ticket_closed" };
    const [row] = await tx
      .update(sacTicket)
      .set({ assigneeUserId })
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .returning();
    if (!row) throw new Error("update returned no row");
    await tx.insert(sacTicketEvent).values({
      copropertyId: ctx.copropertyId,
      ticketId: id,
      action: "assign",
      actorUserId: ctx.userId,
      payload: { assignee_user_id: assigneeUserId },
    });
    return { ok: true, ticket: toSacTicket(row) };
  });
}

export type SacCommentResult =
  | { ok: true; event: SacTicketEvent }
  | { ok: false; code: "not_found" }
  | { ok: false; code: "ticket_closed" };

/** Appends a `comment` event with the body. An agent comment counts as the first response when none is recorded yet. */
export function addSacTicketComment(ctx: TenantContext, id: string, body: string): Promise<SacCommentResult> {
  return withTenantContext(ctx, async (tx): Promise<SacCommentResult> => {
    const [current] = await tx
      .select()
      .from(sacTicket)
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (current.status === "cerrado") return { ok: false, code: "ticket_closed" };
    if (!current.firstRespondedAt) {
      await tx
        .update(sacTicket)
        .set({ firstRespondedAt: new Date() })
        .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)));
    }
    const [row] = await tx
      .insert(sacTicketEvent)
      .values({
        copropertyId: ctx.copropertyId,
        ticketId: id,
        action: "comment",
        actorUserId: ctx.userId,
        payload: { body },
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    return { ok: true, event: toSacTicketEvent(row) };
  });
}

export type SacPriorityChangeResult =
  | { ok: true; ticket: SacTicket }
  | { ok: false; code: "not_found" | "ticket_closed" };

/**
 * Sets the priority of an open ticket and recomputes both deadlines from its opening instant with the policy of its
 * current tier and the new priority (RN-6). Writes one `priority` event with the previous and the new value.
 */
export function changeSacTicketPriority(
  ctx: TenantContext,
  id: string,
  priority: SacPriority,
  now: Date = new Date(),
): Promise<SacPriorityChangeResult> {
  return withTenantContext(ctx, async (tx): Promise<SacPriorityChangeResult> => {
    const [current] = await tx
      .select()
      .from(sacTicket)
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (current.status === "cerrado") return { ok: false, code: "ticket_closed" };
    const policies = await slaPoliciesFor(tx, now);
    const dues = deadlinesForTicket(
      policies,
      { tier: current.tier as SacTier, priority, countryCode: SAC_COUNTRY, scopeId: ctx.copropertyId },
      current.openedAt,
    );
    const [row] = await tx
      .update(sacTicket)
      .set({ priority, firstResponseDueAt: dues.firstResponseDueAt, resolutionDueAt: dues.resolutionDueAt })
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .returning();
    if (!row) throw new Error("update returned no row");
    await tx.insert(sacTicketEvent).values({
      copropertyId: ctx.copropertyId,
      ticketId: id,
      action: "priority",
      actorUserId: ctx.userId,
      payload: { from: current.priority, to: priority },
    });
    return { ok: true, ticket: toSacTicket(row) };
  });
}

export type SacEscalationResult =
  | { ok: true; ticket: SacTicket }
  | { ok: false; code: "not_found" | "ticket_closed" | "invalid_transition" | "category_not_found" | EscalationError };

/**
 * Moves a ticket one tier up (RN-3, RN-5) and keeps its id, its history and the origin tier in the event (RN-4).
 * The status becomes escalado, and both deadlines are recomputed from the opening instant with the new tier's policy
 * (a ticket with no priority keeps NULL deadlines). The category must belong to the tier being left, and for L0 it
 * must be flagged escalable. All in one transaction.
 */
export function escalateSacTicket(
  ctx: TenantContext,
  id: string,
  categoryId: string | null,
  now: Date = new Date(),
): Promise<SacEscalationResult> {
  return withTenantContext(ctx, async (tx): Promise<SacEscalationResult> => {
    const [current] = await tx
      .select()
      .from(sacTicket)
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (current.status === "cerrado") return { ok: false, code: "ticket_closed" };
    const fromTier = current.tier as SacTier;
    const toTier = nextTierFor(fromTier);
    if (toTier === null) return { ok: false, code: "invalid_transition" };

    let category: { id: string; tier: SacTier; escalableToL0: boolean } | null = null;
    if (categoryId !== null) {
      const [row] = await tx.select().from(sacCategory).where(eq(sacCategory.id, categoryId));
      if (!row) return { ok: false, code: "category_not_found" };
      category = { id: row.id, tier: row.tier as SacTier, escalableToL0: row.escalableToL0 };
    }
    const escalation = checkEscalation({ fromTier, toTier, roles: ctx.roles, category });
    if (!escalation.ok) return { ok: false, code: escalation.code };

    if (!canEscalateFrom(current.status as SacStatus)) return { ok: false, code: "invalid_transition" };

    const policies = await slaPoliciesFor(tx, now);
    const dues =
      current.priority === null
        ? { firstResponseDueAt: null, resolutionDueAt: null }
        : deadlinesForTicket(
            policies,
            { tier: toTier, priority: current.priority as SacPriority, countryCode: SAC_COUNTRY, scopeId: ctx.copropertyId },
            current.openedAt,
          );
    const [row] = await tx
      .update(sacTicket)
      .set({
        tier: toTier,
        status: "escalado",
        firstResponseDueAt: dues.firstResponseDueAt,
        resolutionDueAt: dues.resolutionDueAt,
      })
      .where(and(eq(sacTicket.copropertyId, ctx.copropertyId), eq(sacTicket.id, id)))
      .returning();
    if (!row) throw new Error("update returned no row");
    await tx.insert(sacTicketEvent).values({
      copropertyId: ctx.copropertyId,
      ticketId: id,
      action: "escalate",
      fromStatus: current.status,
      toStatus: "escalado",
      tierFrom: fromTier,
      tierTo: toTier,
      actorUserId: ctx.userId,
      payload: { category_id: categoryId },
    });
    return { ok: true, ticket: toSacTicket(row) };
  });
}

export function listVisitors(ctx: TenantContext): Promise<VisitorLog[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(visitorLog).where(eq(visitorLog.copropertyId, ctx.copropertyId)).orderBy(visitorLog.id)).map(toVisitor),
  );
}

export function listParcels(ctx: TenantContext): Promise<ParcelPending[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(parcel).where(eq(parcel.copropertyId, ctx.copropertyId)).orderBy(parcel.id)).map(toParcel),
  );
}

/** Dev fixture rows for one coproperty. Idempotent: existing ids are left as they are. */
// The seeded reservation sits 7 days after load, 18:00 UTC, so it is always inside the RN-9 window and
// tests can overlap it without depending on the calendar date.
export const SEED_RESERVATION_START = (() => {
  const d = new Date();
  d.setUTCHours(18, 0, 0, 0);
  return new Date(d.getTime() + 7 * 86_400_000);
})();

export async function seedOperationsFixtures(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  await tx
    .insert(obligation)
    .values([
      { id: "obl-001", copropertyId, title: "Renovación póliza todo riesgo", dueDate: "2026-01-15", area: "SEGURO", councilSignatureRequired: true },
      { id: "obl-002", copropertyId, title: "Informe exógena DIAN", dueDate: "2026-03-31", area: "DIAN", councilSignatureRequired: false },
    ])
    .onConflictDoNothing();
  await tx
    .insert(pqrs)
    .values({
      id: "pqrs-001",
      copropertyId,
      radicadoNumber: 1,
      subject: "Ruido en zona común",
      typeCode: "PQRS-QUE",
      routedTo: "M5",
      status: "open",
      createdAt: new Date("2025-12-01T10:00:00.000Z"),
    })
    .onConflictDoNothing();
  await tx
    .insert(commonArea)
    .values([
      { id: "area-bbq", copropertyId, name: "Zona BBQ", maxOccupancy: 12, approvalMode: "auto" },
      { id: "area-salon", copropertyId, name: "Salón comunal", maxOccupancy: 40, approvalMode: "manual" },
    ])
    .onConflictDoNothing();
  await tx
    .insert(reservation)
    .values({
      id: "res-001",
      copropertyId,
      areaId: "area-bbq",
      unitId: "1204",
      startsAt: SEED_RESERVATION_START,
      endsAt: new Date(SEED_RESERVATION_START.getTime() + 4 * 3_600_000),
      guestCount: 8,
      status: "confirmed",
    })
    .onConflictDoNothing();
  await tx
    .insert(workTask)
    .values([
      {
        id: "task-001",
        copropertyId,
        title: "Revisar filtración garaje N2",
        status: "in_progress",
        priority: "high",
        sourceType: "pqrs",
        sourceId: "pqrs-001",
        dueAt: new Date("2025-12-12T23:59:59.000Z"),
      },
      { id: "task-002", copropertyId, title: "Ronda nocturna torre B", status: "todo", priority: "routine", sourceType: "manual", sourceId: null, dueAt: null },
    ])
    .onConflictDoNothing();
  await tx
    .insert(securityIncident)
    .values({
      id: "inc-001",
      copropertyId,
      kind: "incidente",
      severity: "medium",
      summary: "Intento ingreso sin autorización parqueadero",
      status: "en_investigacion",
      createdAt: new Date("2025-12-07T22:10:00.000Z"),
    })
    .onConflictDoNothing();
  await tx
    .insert(sacTicket)
    .values({ id: "sac-001", copropertyId, tier: "L2", subject: "Demora en respuesta PQRS", status: "nuevo" })
    .onConflictDoNothing();
  await tx
    .insert(visitorLog)
    .values({
      id: "vis-001",
      copropertyId,
      visitorName: "Carlos Méndez",
      checkedInAt: new Date("2025-12-08T14:00:00.000Z"),
    })
    .onConflictDoNothing();
  await tx
    .insert(parcel)
    .values({
      id: "pkg-001",
      copropertyId,
      recipientUnit: "1204",
      receivedAt: new Date("2025-12-08T11:30:00.000Z"),
    })
    .onConflictDoNothing();
}

/**
 * Dev and test only. sac_ticket_event is append-only (migration 0087 trigger), so the reset clears it with triggers off
 * for this transaction only (session_replication_role, superuser connection). Events go first: they reference the tickets.
 */
async function clearSacTicketsOf(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  await tx.execute(sql`set local session_replication_role = replica`);
  await tx.delete(sacTicketEvent).where(eq(sacTicketEvent.copropertyId, copropertyId));
  await tx.execute(sql`set local session_replication_role = origin`);
  await tx.delete(sacTicket).where(eq(sacTicket.copropertyId, copropertyId));
  // Tenant overrides only: the platform defaults (coproperty_id NULL) are migration data and stay.
  await tx.delete(sacSlaPolicy).where(eq(sacSlaPolicy.copropertyId, copropertyId));
  await tx.delete(sacCategory).where(eq(sacCategory.copropertyId, copropertyId));
}

/**
 * Dev and test only: deletes the operations rows of the dev coproperty (and the PQRS rows of the second one), restarts the generated-id
 * sequences, and seeds the fixture rows again.
 */
export async function resetOperationsFixtures(): Promise<void> {
  await db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    for (const table of [reservation, commonArea, pqrs, workTask, securityIncident, obligation, visitorLog, parcel]) {
      await tx.delete(table).where(eq(table.copropertyId, DEV_COPROPERTY_A));
    }
    await clearSacTicketsOf(tx, DEV_COPROPERTY_A);
    // pqrs_id_seq is shared by every coproperty and restarts below, so PQRS rows that tests create in the second dev
    // coproperty are cleared too; otherwise a restarted id collides with them on (coproperty_id, id).
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_B);
    await tx.delete(pqrs).where(eq(pqrs.copropertyId, DEV_COPROPERTY_B));
    await clearSacTicketsOf(tx, DEV_COPROPERTY_B);
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    for (const seq of ["pqrs_id_seq", "reservation_id_seq", "security_incident_id_seq"]) {
      await tx.execute(sql`select setval(${seq}::regclass, 2, false)`);
    }
    await seedOperationsFixtures(tx, DEV_COPROPERTY_A);
  });
}
