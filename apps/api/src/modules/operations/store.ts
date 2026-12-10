import { and, eq, gt, inArray, lt, max, notInArray, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { appendEvents, type NewEvent } from "../../events/event-store.ts";
import {
  commonArea,
  coproperties,
  eventStore,
  obligation,
  parcel,
  parcelEvent,
  pqrs,
  reservation,
  sacTicket,
  securityIncident,
  units,
  visitorLog,
  workTask,
} from "../../db/schema.ts";
import { isExclusionViolation } from "../../db/pg-errors.ts";
import { appendEvents } from "../../events/event-store.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";
import { assertOwnerHelperAllowed, ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { unitIdsOfUserIn } from "../directorio/service.ts";
import { canTransitionPqrs, type PqrsStatus } from "./pqrs-status.ts";
import type { ParcelStatus } from "./parcel-policy.ts";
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
  /** Null only for legacy reservations whose unit reference was not a uuid (kept in legacy_unit_ref, migration 0065). */
  unit_id: string | null;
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
  tier: "L2";
  subject: string;
  status: "open" | "escalated";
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
  unit_id: string | null;
  carrier: string | null;
  tracking: string | null;
  status: ParcelStatus;
  notified_at: string | null;
  delivered_at: string | null;
  client_event_id: string | null;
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
        | "unknown_area"
        | "unknown_unit";
    };

export type ReservationTransitionResult =
  | { ok: true; reservation: Reservation }
  | { ok: false; code: "not_found" | "invalid_transition" | "forbidden" };

export const RESERVATION_EVENT = {
  confirmed: "reservation.booking.confirmed.v1",
  cancelled: "reservation.booking.cancelled.v1",
  rescheduled: "reservation.booking.rescheduled.v1",
} as const;
export type ReservationEventKind = keyof typeof RESERVATION_EVENT;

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
    tier: row.tier as SacTicket["tier"],
    subject: row.subject,
    status: row.status as SacTicket["status"],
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

export function toParcel(row: typeof parcel.$inferSelect): ParcelPending {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    recipient_unit: row.recipientUnit,
    received_at: iso(row.receivedAt),
    unit_id: row.unitId,
    carrier: row.carrier,
    tracking: row.tracking,
    status: row.status as ParcelStatus,
    notified_at: row.notifiedAt ? iso(row.notifiedAt) : null,
    delivered_at: row.deliveredAt ? iso(row.deliveredAt) : null,
    client_event_id: row.clientEventId,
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
    const [unit] = await tx
      .select({ id: units.id })
      .from(units)
      .where(and(eq(units.copropertyId, ctx.copropertyId), eq(units.id, input.unit_id)));
    if (!unit) return { ok: false, code: "unknown_unit" };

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
        bookedByUserId: ctx.userId,
        startsAt,
        endsAt,
        guestCount: input.guest_count,
        status: initialStatus(area.approvalMode === "auto" ? "auto" : "manual"),
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    if (row.status === "confirmed") await appendReservationEvent(tx, ctx, row, "confirmed");
    return { ok: true, reservation: toReservation(row) };
  }).catch((err: unknown): ReservationCreateResult => {
    // Backstop for a writer that bypasses the advisory lock: reservation_no_overlap (migration 0055) rejects it.
    if (isExclusionViolation(err)) return { ok: false, code: "overlap" };
    throw err;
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
    // A holder acts only on a reservation of a unit the user holds. Unknown ids and other units both answer forbidden,
    // so a holder cannot tell which reservation ids exist in the coproperty.
    if (actor === "holder") {
      const mine = row?.unitId ? await unitIdsOfUserIn(tx, ctx.userId, ctx.copropertyId) : [];
      if (!row?.unitId || !mine.includes(row.unitId)) return { ok: false, code: "forbidden" };
    }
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
    if (to === "confirmed") await appendReservationEvent(tx, ctx, updated, "confirmed");
    if (to === "cancelled") await appendReservationEvent(tx, ctx, updated, "cancelled");
    return { ok: true, reservation: toReservation(updated) };
  });
}

/** Appends a booking event to the reservation's stream, in the transaction of the change (ADR-024). */
async function appendReservationEvent(
  tx: DbTx,
  ctx: TenantContext,
  row: typeof reservation.$inferSelect,
  kind: ReservationEventKind,
): Promise<void> {
  const [co] = await tx
    .select({ countryCode: coproperties.countryCode })
    .from(coproperties)
    .where(eq(coproperties.id, ctx.copropertyId));
  if (!co) throw new Error("coproperty not found for reservation event");
  const [area] = await tx
    .select({ maxOccupancy: commonArea.maxOccupancy })
    .from(commonArea)
    .where(and(eq(commonArea.copropertyId, ctx.copropertyId), eq(commonArea.id, row.areaId)));
  const streamId = `reservation:${row.id}`;
  const [v] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(and(eq(eventStore.copropertyId, ctx.copropertyId), eq(eventStore.streamId, streamId)));
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode: co.countryCode,
    streamId,
    expectedVersion: Number(v?.max ?? 0),
    events: [
      {
        type: RESERVATION_EVENT[kind],
        payload: {
          reservationId: row.id,
          commonAreaId: row.areaId,
          unitId: row.unitId,
          bookerUserId: row.bookedByUserId,
          startsAt: row.startsAt.toISOString(),
          endsAt: row.endsAt.toISOString(),
          maxOccupancy: area?.maxOccupancy ?? null,
        },
        actorUserId: ctx.userId,
      },
    ],
  });
}

/** Reservations of the given units only (resident list). An empty unit list answers an empty list. */
export function listReservationsForUnits(ctx: TenantContext, unitIds: string[]): Promise<Reservation[]> {
  if (unitIds.length === 0) return Promise.resolve([]);
  return withTenantContext(ctx, async (tx) =>
    (
      await tx
        .select()
        .from(reservation)
        .where(and(eq(reservation.copropertyId, ctx.copropertyId), inArray(reservation.unitId, unitIds)))
        .orderBy(reservation.startsAt)
    ).map(toReservation),
  );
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

/**
 * Parcels of one recipient unit in the caller's coproperty. `scopeUnitIds` restricts the rows to those units (the
 * resident view passes `unitsOfUser`); an empty scope returns nothing without querying. Staff pass no scope.
 */
export function listParcelsForUnit(
  ctx: TenantContext,
  recipientUnit: string,
  scopeUnitIds?: readonly string[],
): Promise<ParcelPending[]> {
  return withTenantContext(ctx, async (tx) => {
    const where = [eq(parcel.copropertyId, ctx.copropertyId), eq(parcel.recipientUnit, recipientUnit)];
    if (scopeUnitIds) {
      if (scopeUnitIds.length === 0) return [];
      where.push(inArray(parcel.unitId, [...scopeUnitIds]));
    }
    return (await tx.select().from(parcel).where(and(...where)).orderBy(parcel.id)).map(toParcel);
  });
}

export type ParcelRegistration = {
  recipientUnit: string;
  unitId: string | null;
  carrier: string | null;
  tracking: string | null;
  clientEventId: string | null;
};

/**
 * Registration outcome. `created`: new parcel and its `received` event, written in one transaction. `replayed`: the same
 * client_event_id with the same content, nothing written. `conflict`: the client_event_id belongs to a different content.
 * `unit_not_found` / `unit_label_mismatch`: the unit is not in this coproperty, or its code is not the recipient_unit label.
 */
export type ParcelRegistrationResult =
  | { kind: "created" | "replayed" | "conflict"; parcel: ParcelPending }
  | { kind: "unit_not_found" | "unit_label_mismatch" };

function sameRegistration(row: ParcelPending, input: ParcelRegistration): boolean {
  return (
    row.recipient_unit === input.recipientUnit &&
    row.unit_id === input.unitId &&
    row.carrier === input.carrier &&
    row.tracking === input.tracking
  );
}

/**
 * Registers a parcel at the gate (POST /v1/parcels). The id is generated here; the coproperty comes from the session, never
 * from the body. Idempotent on (coproperty_id, client_event_id): a replay returns the stored parcel, a conflicting replay
 * is reported, and no second row or event is written. Needs INSERT on `parcel` and `parcel_event` (migration 0068).
 */
export function insertParcel(
  ctx: TenantContext,
  input: ParcelRegistration,
  now: Date = new Date(),
): Promise<ParcelRegistrationResult> {
  return withTenantContext(ctx, async (tx): Promise<ParcelRegistrationResult> => {
    const findByClientEvent = async (): Promise<ParcelPending | undefined> => {
      if (!input.clientEventId) return undefined;
      const [row] = await tx
        .select()
        .from(parcel)
        .where(and(eq(parcel.copropertyId, ctx.copropertyId), eq(parcel.clientEventId, input.clientEventId)))
        .limit(1);
      return row ? toParcel(row) : undefined;
    };

    const replay = await findByClientEvent();
    if (replay) {
      return { kind: sameRegistration(replay, input) ? "replayed" : "conflict", parcel: replay };
    }

    if (input.unitId) {
      const [unit] = await tx
        .select({ unitCode: units.unitCode })
        .from(units)
        .where(and(eq(units.id, input.unitId), eq(units.copropertyId, ctx.copropertyId)))
        .limit(1);
      if (!unit) return { kind: "unit_not_found" };
      if (unit.unitCode !== input.recipientUnit) return { kind: "unit_label_mismatch" };
    }

    const id = `pkg-${crypto.randomUUID()}`;
    const inserted = await tx
      .insert(parcel)
      .values({
        id,
        copropertyId: ctx.copropertyId,
        recipientUnit: input.recipientUnit,
        receivedAt: now,
        unitId: input.unitId,
        carrier: input.carrier,
        tracking: input.tracking,
        status: "received",
        clientEventId: input.clientEventId,
      })
      .onConflictDoNothing()
      .returning();
    const row = inserted[0];
    if (row) {
      await tx.insert(parcelEvent).values({
        copropertyId: ctx.copropertyId,
        parcelId: id,
        fromStatus: null,
        toStatus: "received",
        actorUserId: ctx.userId,
        occurredAt: now,
      });
      await appendParcelDomainEvents(tx, ctx, id, [
        { type: PARCEL_EVENT_TYPES.received, payload: parcelPayload(ctx, id, input.unitId, now) },
      ]);
      return { kind: "created", parcel: toParcel(row) };
    }

    // ON CONFLICT on client_event_id: a concurrent request won the race; its row is the answer.
    const winner = await findByClientEvent();
    if (!winner) throw new Error("parcel insert conflicted without a stored row");
    return { kind: sameRegistration(winner, input) ? "replayed" : "conflict", parcel: winner };
  });
}

/** Domain event types for the parcel stream (ADR-020 `<contexto>.<agregado>.<fato>.v<n>`). Payloads carry ids and status only (RN-9). */
export const PARCEL_EVENT_TYPES = {
  received: "porteria.parcel.received.v1",
  notified: "porteria.parcel.notified.v1",
  otpIssued: "porteria.parcel.otp_issued.v1",
  delivered: "porteria.parcel.delivered.v1",
  returned: "porteria.parcel.returned.v1",
} as const;

type ParcelRow = typeof parcel.$inferSelect;

/** Event payload common to every parcel event: ids, unit and instant. No recipient data (RN-9). */
function parcelPayload(ctx: TenantContext, parcelId: string, unitId: string | null, at: Date, extra: Record<string, unknown> = {}) {
  return { parcel_id: parcelId, coproperty_id: ctx.copropertyId, unit_id: unitId, occurred_at: at.toISOString(), ...extra };
}

/**
 * Appends domain events to the parcel's stream in the caller's transaction (event_store, ADR-024). The stream version is
 * read in the same transaction; the status compare-and-set in transitionParcel is what serialises concurrent moves.
 */
async function appendParcelDomainEvents(tx: DbTx, ctx: TenantContext, parcelId: string, events: NewEvent[]): Promise<void> {
  const [property] = await tx
    .select({ countryCode: coproperties.countryCode })
    .from(coproperties)
    .where(eq(coproperties.id, ctx.copropertyId))
    .limit(1);
  if (!property) throw new Error("parcel event: coproperty not found");
  const streamId = `parcel:${parcelId}`;
  const [current] = await tx
    .select({ current: max(eventStore.streamVersion) })
    .from(eventStore)
    .where(and(eq(eventStore.copropertyId, ctx.copropertyId), eq(eventStore.streamId, streamId)));
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode: property.countryCode,
    streamId,
    expectedVersion: Number(current?.current ?? 0),
    events: events.map((e) => ({ ...e, actorUserId: ctx.userId })),
  });
}

/** Parcel row for custody checks (state, OTP hash and expiry, attempt counter). Another coproperty's id reads as absent. */
export function findParcelForCustody(ctx: TenantContext, parcelId: string): Promise<ParcelRow | undefined> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(parcel)
      .where(and(eq(parcel.copropertyId, ctx.copropertyId), eq(parcel.id, parcelId)))
      .limit(1);
    return row;
  });
}

/** The custody event already written under this Idempotency-Key (deliver and return), if any. */
export function findCustodyEventByKey(
  ctx: TenantContext,
  clientEventId: string,
): Promise<{ parcelId: string; toStatus: string } | undefined> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select({ parcelId: parcelEvent.parcelId, toStatus: parcelEvent.toStatus })
      .from(parcelEvent)
      .where(and(eq(parcelEvent.copropertyId, ctx.copropertyId), eq(parcelEvent.clientEventId, clientEventId)))
      .limit(1);
    return row;
  });
}

/** Counts one failed OTP attempt and returns the new count. Committed on its own, so a later refusal keeps it. */
export function recordOtpAttempt(ctx: TenantContext, parcelId: string): Promise<number> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .update(parcel)
      .set({ otpAttempts: sql`${parcel.otpAttempts} + 1` })
      .where(and(eq(parcel.copropertyId, ctx.copropertyId), eq(parcel.id, parcelId)))
      .returning({ attempts: parcel.otpAttempts });
    return row?.attempts ?? 0;
  });
}

/** Fields a custody move may set alongside the status (RN-3 proof, OTP and timestamps). Personal data stays out of events. */
export type ParcelTransitionPatch = {
  notifiedAt?: Date;
  deliveredAt?: Date;
  deliveredToPerson?: string;
  deliveryProofMethod?: "otp" | "signature";
  signatureRef?: string;
  otpHash?: string;
  /** Set on notify only: emits porteria.parcel.otp_issued.v1, whose payload carries the expiry and no code (RN-3, D-6). */
  otpExpiresAt?: Date;
  /** Idempotency-Key of deliver and return (parcel_event.client_event_id). */
  clientEventId?: string;
  reason?: "plazo_vencido" | "rechazo" | "otro";
};

export type ParcelTransitionOutcome = "ok" | "not_found" | "conflict";

/**
 * Compare-and-set status move (`UPDATE ... WHERE status = from`), its parcel_event row and its domain events, in one
 * transaction. `conflict` means the parcel exists but is not in `from` (409 invalid_transition at the HTTP layer).
 * Only the custody columns have an UPDATE grant (migration 0068); the trigger refuses transitions outside RN-2.
 */
export function transitionParcel(
  ctx: TenantContext,
  parcelId: string,
  from: ParcelStatus,
  to: ParcelStatus,
  patch: ParcelTransitionPatch = {},
  now: Date = new Date(),
): Promise<ParcelTransitionOutcome> {
  return withTenantContext(ctx, async (tx): Promise<ParcelTransitionOutcome> => {
    const moved = await tx
      .update(parcel)
      .set({
        status: to,
        notifiedAt: patch.notifiedAt,
        deliveredAt: patch.deliveredAt,
        deliveredToPerson: patch.deliveredToPerson,
        deliveryProofMethod: patch.deliveryProofMethod,
        signatureRef: patch.signatureRef,
        otpHash: patch.otpHash,
        otpExpiresAt: patch.otpExpiresAt,
      })
      .where(and(eq(parcel.copropertyId, ctx.copropertyId), eq(parcel.id, parcelId), eq(parcel.status, from)))
      .returning({ id: parcel.id, unitId: parcel.unitId });
    const row = moved[0];
    if (!row) {
      const [exists] = await tx
        .select({ id: parcel.id })
        .from(parcel)
        .where(and(eq(parcel.copropertyId, ctx.copropertyId), eq(parcel.id, parcelId)))
        .limit(1);
      return exists ? "conflict" : "not_found";
    }
    await tx.insert(parcelEvent).values({
      copropertyId: ctx.copropertyId,
      parcelId,
      fromStatus: from,
      toStatus: to,
      actorUserId: ctx.userId,
      occurredAt: now,
      clientEventId: patch.clientEventId,
      reason: patch.reason,
    });

    const mainType =
      to === "notified" ? PARCEL_EVENT_TYPES.notified : to === "delivered" ? PARCEL_EVENT_TYPES.delivered : PARCEL_EVENT_TYPES.returned;
    const extra: Record<string, unknown> = {};
    if (patch.reason) extra.reason = patch.reason;
    if (patch.deliveryProofMethod) extra.proof_method = patch.deliveryProofMethod;
    const events: NewEvent[] = [{ type: mainType, payload: parcelPayload(ctx, parcelId, row.unitId, now, extra) }];
    if (patch.otpExpiresAt) {
      // The code itself is never in the stream: it reaches the resident through ParcelOtpDelivery, not through events.
      events.push({
        type: PARCEL_EVENT_TYPES.otpIssued,
        payload: parcelPayload(ctx, parcelId, row.unitId, now, { otp_expires_at: patch.otpExpiresAt.toISOString() }),
      });
    }
    await appendParcelDomainEvents(tx, ctx, parcelId, events);
    return "ok";
  });
}

/**
 * The seeded slot of res-001: 7 days after load, 18:00 UTC, inside the RN-9 window, so the booking tests
 * can overlap it without a calendar date.
 */
export const SEED_RESERVATION_START = (() => {
  const d = new Date();
  d.setUTCHours(18, 0, 0, 0);
  return new Date(d.getTime() + 7 * 86_400_000);
})();

/** Fixed unit ids of the dev coproperty A (units table). Reservations and tests book these units. */
export const SEED_UNITS = {
  "1204": "c0000000-0000-4000-8000-000000001204",
  "1501": "c0000000-0000-4000-8000-000000001501",
  "2001": "c0000000-0000-4000-8000-000000002001",
  "2002": "c0000000-0000-4000-8000-000000002002",
} as const;

/** Bogotá is UTC-5 with no DST, so a fixed offset gives its wall clock from an instant. */
const BOGOTA_OFFSET_MS = 5 * 3_600_000;

/**
 * A Bogotá calendar slot: `offsetDays` from today at `hour` Bogotá, minute-aligned to the
 * current minute past the hour so the row is distinct per slot without fixed dates.
 */
function fixtureSlot(offsetDays: number, hour: number, now: number): Date {
  const bogota = new Date(now - BOGOTA_OFFSET_MS);
  const minute = bogota.getUTCMinutes();
  const slot = new Date(bogota);
  slot.setUTCDate(slot.getUTCDate() + offsetDays);
  slot.setUTCHours(hour, minute, 0, 0);
  return new Date(slot.getTime() + BOGOTA_OFFSET_MS);
}

/** PQRS history: one or two per week over 8 weeks, spread across types and routed-to modules. */
const PQRS_FIXTURES = [
  { offsetDays: 49, type: "PQRS-QUE", route: "M5", subject: "Ruido en zona común", status: "closed" },
  { offsetDays: 46, type: "PQRS-PET", route: "M11", subject: "Solicitud certificación de residencia", status: "closed" },
  { offsetDays: 38, type: "PQRS-REC", route: "M5", subject: "Ascensor sin servicio los fines de semana", status: "in_progress" },
  { offsetDays: 34, type: "PQRS-QUE", route: "M21", subject: "Olores en cuarto de basuras", status: "closed" },
  { offsetDays: 26, type: "PQRS-CON", route: "M5", subject: "Publicidad no autorizada en el salón comunal", status: "closed" },
  { offsetDays: 19, type: "PQRS-PET", route: "M11", subject: "Copia del reglamento de propiedad horizontal", status: "closed" },
  { offsetDays: 13, type: "PQRS-QUE", route: "M25", subject: "Filtración en parqueadero nivel 2", status: "in_progress" },
  { offsetDays: 9, type: "PQRS-REC", route: "M5", subject: "Iluminación del parque de juegos", status: "closed" },
  { offsetDays: 5, type: "PQRS-CON", route: "M21", subject: "Recolección de escombros en zona de obra", status: "closed" },
  { offsetDays: 2, type: "PQRS-QUE", route: "M33", subject: "Mascota suelta en las zonas comunes", status: "open" },
  { offsetDays: 1, type: "PQRS-PET", route: "M11", subject: "Constancia de paz y salvo", status: "open" },
] as const;

/** Reservations: confirmed/pending/cancelled past and upcoming, so the window comparison has both sides. */
const RESERVATION_FIXTURES = [
  { id: "res-001", areaId: "area-bbq", offsetDays: -12, status: "confirmed", guestCount: 8 },
  { id: "res-002", areaId: "area-salon", offsetDays: -5, status: "confirmed", guestCount: 30 },
  { id: "res-003", areaId: "area-juegos", offsetDays: -2, status: "cancelled", guestCount: 6 },
  { id: "res-004", areaId: "area-bbq", offsetDays: -1, status: "confirmed", guestCount: 10 },
  { id: "res-005", areaId: "area-salon", offsetDays: 3, status: "pending", guestCount: 24 },
  { id: "res-006", areaId: "area-gym", offsetDays: 5, status: "confirmed", guestCount: 4 },
  { id: "res-007", areaId: "area-bbq", offsetDays: 9, status: "pending", guestCount: 12 },
  { id: "res-008", areaId: "area-salon", offsetDays: 13, status: "rejected", guestCount: 5 },
] as const;

/** Security incidents covering the open states the porteria dashboard counts. */
const INCIDENT_FIXTURES = [
  { id: "inc-001", dayOffset: -7, kind: "incidente", severity: "medium", summary: "Intento ingreso sin autorización parqueadero", status: "en_investigacion" },
  { id: "inc-002", dayOffset: -4, kind: "novedad", severity: "low", summary: "Vehículo mal estacionado en bahía de visitantes", status: "cerrado" },
  { id: "inc-003", dayOffset: -2, kind: "hallazgo", severity: "high", summary: "Extintor vencido en cuarto útiles", status: "en_tramite" },
  { id: "inc-004", dayOffset: -1, kind: "entrega_turno", severity: "low", summary: "Turno nocturno sin novedades", status: "archivado" },
] as const;

/**
 * Dev fixture rows for one coproperty. Idempotent: existing ids are left as they are.
 * Volume and dates are derived from `now` so the panel charts, deltas and
 * upcoming/previous-week comparisons always show a populated range.
 */
export async function seedOperationsFixtures(tx: DbTx, copropertyId: string, now = Date.now()): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  // Root rows (management company, coproperty) are written on the owner connection, one transaction per row (see owner-write.ts).
  // The units below reference the coproperty (FK), so these run first.
  await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administración de desarrollo" });
  await ownerInsertCoproperties({
    id: copropertyId,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    displayName: "Conjunto de desarrollo A",
    countryCode: "CO",
  });
  await tx
    .insert(units)
    .values(
      Object.entries(SEED_UNITS).map(([code, id]) => ({
        id,
        copropertyId,
        countryCode: "CO",
        unitCode: `OPS-${code}`,
        unitType: "apartamento",
        kindCode: "apartamento",
      })),
    )
    .onConflictDoNothing();
  const obligations = [
    { id: "obl-001", copropertyId, title: "Renovación póliza todo riesgo", dueDate: "2026-01-15", area: "SEGURO", councilSignatureRequired: true },
    { id: "obl-002", copropertyId, title: "Informe exógena DIAN", dueDate: "2026-03-31", area: "DIAN", councilSignatureRequired: false },
    { id: "obl-003", copropertyId, title: "Certificado bomberitos ascensores", dueDate: "2026-02-10", area: "ASCENSOR", councilSignatureRequired: false },
    { id: "obl-004", copropertyId, title: "Plan anual SST", dueDate: "2026-01-31", area: "SST", councilSignatureRequired: true },
  ];
  await tx.insert(obligation).values(obligations).onConflictDoNothing();

  const pqrsRows = PQRS_FIXTURES.map((row, index) => ({
    id: `pqrs-${String(index + 1).padStart(3, "0")}`,
    copropertyId,
    radicadoNumber: index + 1,
    subject: row.subject,
    typeCode: row.type,
    routedTo: row.route,
    status: row.status,
    createdAt: fixtureSlot(-row.offsetDays, 17, now),
  }));
  await tx.insert(pqrs).values(pqrsRows).onConflictDoNothing();

  const areas = [
    { id: "area-bbq", copropertyId, name: "Zona BBQ", maxOccupancy: 12, approvalMode: "auto" },
    { id: "area-salon", copropertyId, name: "Salón comunal", maxOccupancy: 40, approvalMode: "manual" },
    { id: "area-juegos", copropertyId, name: "Parque de juegos", maxOccupancy: 25, approvalMode: "auto" },
    { id: "area-gym", copropertyId, name: "Gimnasio", maxOccupancy: 15, approvalMode: "auto" },
  ];
  await tx.insert(commonArea).values(areas).onConflictDoNothing();

  // res-001 is the unit 1204 booking; the other fixtures sit on 1501. 1204 keeps room for the booking-rule tests and
  // 2001 and 2002 stay empty for them.
  const reservations = RESERVATION_FIXTURES.map((row) => ({
    id: row.id,
    copropertyId,
    areaId: row.areaId,
    unitId: row.id === "res-001" ? SEED_UNITS["1204"] : SEED_UNITS["1501"],
    startsAt: row.id === "res-001" ? SEED_RESERVATION_START : fixtureSlot(row.offsetDays, 18, now),
    endsAt: row.id === "res-001" ? new Date(SEED_RESERVATION_START.getTime() + 4 * 3_600_000) : fixtureSlot(row.offsetDays, 22, now),
    guestCount: row.guestCount,
    status: row.status,
  }));
  await tx.insert(reservation).values(reservations).onConflictDoNothing();

  const tasks = [
    { id: "task-001", copropertyId, title: "Revisar filtración garaje N2", status: "in_progress", priority: "high", sourceType: "pqrs", sourceId: "pqrs-003", dueAt: fixtureSlot(2, 23, now) },
    { id: "task-002", copropertyId, title: "Ronda nocturna torre B", status: "todo", priority: "routine", sourceType: "manual", sourceId: null, dueAt: null },
    { id: "task-003", copropertyId, title: "Mantenimiento preventivo ascensor A", status: "in_review", priority: "routine", sourceType: "preventive_plan", sourceId: null, dueAt: fixtureSlot(6, 23, now) },
    { id: "task-004", copropertyId, title: "Reponer bombillos parque de juegos", status: "done", priority: "routine", sourceType: "manual", sourceId: null, dueAt: fixtureSlot(-3, 23, now) },
    { id: "task-005", copropertyId, title: "Fuga de agua en cuarto de basuras", status: "blocked", priority: "emergency", sourceType: "pqrs", sourceId: "pqrs-004", dueAt: fixtureSlot(-1, 23, now) },
  ];
  await tx.insert(workTask).values(tasks).onConflictDoNothing();

  const incidents = INCIDENT_FIXTURES.map((row) => ({
    id: row.id,
    copropertyId,
    kind: row.kind,
    severity: row.severity,
    summary: row.summary,
    status: row.status,
    createdAt: fixtureSlot(row.dayOffset, 22, now),
  }));
  await tx.insert(securityIncident).values(incidents).onConflictDoNothing();

  const sacTickets = [
    { id: "sac-001", copropertyId, tier: "L2", subject: "Demora en respuesta PQRS", status: "escalated" },
    { id: "sac-002", copropertyId, tier: "L2", subject: "Revisión de estados de cuenta", status: "open" },
    { id: "sac-003", copropertyId, tier: "L2", subject: "Solicitud de paz y salvo", status: "open" },
  ];
  await tx.insert(sacTicket).values(sacTickets).onConflictDoNothing();

  // Visitors spread over the last two weeks, mornings and afternoons.
  const visitorSlots = [
    { dayOffset: 9, hour: 9 },
    { dayOffset: 5, hour: 11 },
    { dayOffset: 3, hour: 16 },
    { dayOffset: 1, hour: 18 },
  ] as const;
  const visitorNames = ["Carlos Méndez", "Ana Lucía Rojas", "Javier Ortiz", "María Fernanda Gil", "Andrés Camargo"];
  const visitors = visitorNames.flatMap((visitorName, personIndex) =>
    visitorSlots.map(({ dayOffset, hour }, slotIndex) => ({
      id: `vis-${String(personIndex * visitorSlots.length + slotIndex + 1).padStart(3, "0")}`,
      copropertyId,
      visitorName,
      checkedInAt: fixtureSlot(dayOffset, hour, now),
    })),
  );
  await tx.insert(visitorLog).values(visitors).onConflictDoNothing();

  const parcels = [
    { id: "pkg-001", copropertyId, recipientUnit: "1204", dayOffset: -6, hour: 11 },
    { id: "pkg-002", copropertyId, recipientUnit: "902", dayOffset: -3, hour: 16 },
    { id: "pkg-003", copropertyId, recipientUnit: "705", dayOffset: -2, hour: 9 },
    { id: "pkg-004", copropertyId, recipientUnit: "1101", dayOffset: -1, hour: 18 },
  ].map((row) => ({
    id: row.id,
    copropertyId,
    recipientUnit: row.recipientUnit,
    receivedAt: fixtureSlot(row.dayOffset, row.hour, now),
  }));
  await tx.insert(parcel).values(parcels).onConflictDoNothing();
}

/**
 * Tables whose fixture ids come from a sequence, mapped to the number of fixture rows the seed
 * inserts. The reset advances each sequence past its fixtures, so the next generated id cannot
 * collide with a seeded primary key.
 */
export function fixtureSequenceCounts(): Record<"pqrs_id_seq" | "reservation_id_seq" | "security_incident_id_seq", number> {
  return {
    pqrs_id_seq: PQRS_FIXTURES.length,
    reservation_id_seq: RESERVATION_FIXTURES.length,
    security_incident_id_seq: INCIDENT_FIXTURES.length,
  };
}

/**
 * The seeded slot of a reservation fixture, so tests can request the same window and assert the
 * overlap conflict without hard-coding a date the fixtures no longer use.
 */
export function reservationFixtureSlot(id: string, now = Date.now()): { startsAt: Date; endsAt: Date } {
  if (id === "res-001") return { startsAt: SEED_RESERVATION_START, endsAt: new Date(SEED_RESERVATION_START.getTime() + 4 * 3_600_000) };
  const row = RESERVATION_FIXTURES.find((fixture) => fixture.id === id);
  if (!row) throw new Error(`unknown reservation fixture: ${id}`);
  return { startsAt: fixtureSlot(row.offsetDays, 18, now), endsAt: fixtureSlot(row.offsetDays, 22, now) };
}

/**
 * Dev and test only: deletes the operations rows of the dev coproperty (and the PQRS rows of the second one), restarts the generated-id
 * sequences past the seeded fixtures, and seeds the fixture rows again.
 */
export async function resetOperationsFixtures(): Promise<void> {
  assertOwnerHelperAllowed();
  const counts = fixtureSequenceCounts();
  await db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    for (const table of [reservation, commonArea, pqrs, workTask, securityIncident, obligation, sacTicket, visitorLog, parcel]) {
      await tx.delete(table).where(eq(table.copropertyId, DEV_COPROPERTY_A));
    }
    // pqrs_id_seq is shared by every coproperty and restarts below, so PQRS rows that tests create in the second dev
    // coproperty are cleared too; otherwise a restarted id collides with them on (coproperty_id, id).
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_B);
    await tx.delete(pqrs).where(eq(pqrs.copropertyId, DEV_COPROPERTY_B));
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    // The fixtures keep ids 1..count, so the first free id is count + 1. `is_called` must be true:
    // with false, nextval returns the value just set and hands back an existing fixture id.
    for (const [seq, count] of Object.entries(counts)) {
      if (count === 0) continue;
      await tx.execute(sql`select setval(${seq}::regclass, ${count}, true)`);
    }
    await seedOperationsFixtures(tx, DEV_COPROPERTY_A);
  });
}
