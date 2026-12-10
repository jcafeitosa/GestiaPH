import { and, eq, gt, lt, max, notInArray, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import {
  commonArea,
  obligation,
  parcel,
  pqrs,
  reservation,
  sacTicket,
  securityIncident,
  visitorLog,
  workTask,
  workTaskEvent,
} from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B } from "../../tenant/dev-store.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { canTransitionPqrs, type PqrsStatus } from "./pqrs-status.ts";
import {
  checkWorkTaskTransition,
  pqrsTaskSource,
  slaDueAt,
  type WorkTaskPriority,
  type WorkTaskScope,
  type WorkTaskStatus,
} from "./work-order-policy.ts";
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
  status: WorkTaskStatus;
  priority: WorkTaskPriority;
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

export type WorkTaskPatch = { status: WorkTaskStatus; assigneeUserId?: string | null };

export type WorkTaskUpdateResult =
  | { ok: true; task: WorkTask }
  | { ok: false; code: "not_found" | "invalid_transition" | "conflict" };

/**
 * Changes a work task's status (RN-6) and, when given, its assignee, in one transaction. The row is read first, so the
 * transition rule runs on the stored status. The update is guarded by that status (the app role has no row lock), so a
 * concurrent change answers "conflict". `scope: "assigned"` (staff) limits both read and write to tasks assigned to
 * ctx.userId: a task that is not theirs answers "not_found", the same as a missing task. The handler checks who may
 * assign (workTaskScope) before calling this.
 */
export function changeWorkTaskStatus(
  ctx: TenantContext,
  taskId: string,
  patch: WorkTaskPatch,
  scope: WorkTaskScope,
): Promise<WorkTaskUpdateResult> {
  const assigneeFilter = scope === "assigned" ? eq(workTask.assigneeUserId, ctx.userId) : undefined;
  return withTenantContext(ctx, async (tx): Promise<WorkTaskUpdateResult> => {
    const [current] = await tx
      .select()
      .from(workTask)
      .where(and(eq(workTask.copropertyId, ctx.copropertyId), eq(workTask.id, taskId), assigneeFilter));
    if (!current) return { ok: false, code: "not_found" };
    const from = current.status as WorkTaskStatus;
    if (!checkWorkTaskTransition(from, patch.status).ok) return { ok: false, code: "invalid_transition" };

    const set: Partial<typeof workTask.$inferInsert> = { status: patch.status };
    if (patch.assigneeUserId !== undefined) set.assigneeUserId = patch.assigneeUserId;
    const [row] = await tx
      .update(workTask)
      .set(set)
      .where(
        and(
          eq(workTask.copropertyId, ctx.copropertyId),
          eq(workTask.id, taskId),
          eq(workTask.status, from),
          assigneeFilter,
        ),
      )
      .returning();
    if (!row) return { ok: false, code: "conflict" };
    await tx.insert(workTaskEvent).values({
      copropertyId: ctx.copropertyId,
      workTaskId: taskId,
      eventType: "status_changed",
      fromStatus: from,
      toStatus: patch.status,
      fromAssigneeUserId: current.assigneeUserId,
      toAssigneeUserId: row.assigneeUserId,
      actorUserId: ctx.userId,
    });
    return { ok: true, task: toWorkTask(row) };
  });
}

export type PqrsTaskResult =
  | { ok: true; task: WorkTask; created: boolean }
  | { ok: false; code: "pqrs_not_found" | "not_maintenance" | "conflict" };

/**
 * D-3 / RN-10: creates the maintenance task of a PQRS routed to M11. Under an advisory lock per case it returns the
 * existing task when there is one, so a case never yields two tasks. The task id is derived from the case id, which
 * backs the rule with the primary key. Title carries the radicado number only, never the subject (it may hold personal
 * data, spec 5.1). Needs INSERT on work_task for gestiaph_app, which migration 0013 does not grant.
 */
export function createTaskFromPqrs(
  ctx: TenantContext,
  pqrsId: string,
  options: { priority: WorkTaskPriority },
): Promise<PqrsTaskResult> {
  return withTenantContext(ctx, async (tx): Promise<PqrsTaskResult> => {
    const [caseRow] = await tx
      .select()
      .from(pqrs)
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, pqrsId)));
    if (!caseRow) return { ok: false, code: "pqrs_not_found" };
    const source = pqrsTaskSource(toPqrs(caseRow));
    if (!source.ok) return { ok: false, code: "not_maintenance" };

    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`work-task-pqrs:${ctx.copropertyId}:${pqrsId}`}, 0))`,
    );
    const [existing] = await tx
      .select()
      .from(workTask)
      .where(
        and(
          eq(workTask.copropertyId, ctx.copropertyId),
          eq(workTask.sourceType, source.source_type),
          eq(workTask.sourceId, source.source_id),
        ),
      );
    if (existing) return { ok: true, task: toWorkTask(existing), created: false };

    // D-6: an emergency task's response deadline runs from the moment the case was reported.
    const [row] = await tx
      .insert(workTask)
      .values({
        id: `task-${pqrsId}`,
        copropertyId: ctx.copropertyId,
        title: `Atender PQRS radicado ${caseRow.radicadoNumber}`,
        status: "todo",
        priority: options.priority,
        sourceType: source.source_type,
        sourceId: source.source_id,
        pqrsId,
        dueAt: slaDueAt(options.priority, caseRow.createdAt),
      })
      .onConflictDoNothing()
      .returning();
    if (!row) return { ok: false, code: "conflict" };
    await tx.insert(workTaskEvent).values({
      copropertyId: ctx.copropertyId,
      workTaskId: row.id,
      eventType: "created",
      toStatus: row.status,
      toAssigneeUserId: null,
      actorUserId: ctx.userId,
    });
    return { ok: true, task: toWorkTask(row), created: true };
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
    .values({ id: "sac-001", copropertyId, tier: "L2", subject: "Demora en respuesta PQRS", status: "open" })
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
 * Dev and test only: deletes the operations rows of the dev coproperty (and the PQRS rows of the second one), restarts the generated-id
 * sequences, and seeds the fixture rows again.
 */
export async function resetOperationsFixtures(): Promise<void> {
  await db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    // work_task_event is append-only (migration 0066): its trigger refuses row DELETE for every role, so the history is
    // truncated instead. TRUNCATE is not row-level and gestiaph_app does not hold it. Tasks go before the cases they reference.
    await tx.execute(sql`truncate "work_task_event"`);
    for (const table of [reservation, commonArea, workTask, pqrs, securityIncident, obligation, sacTicket, visitorLog, parcel]) {
      await tx.delete(table).where(eq(table.copropertyId, DEV_COPROPERTY_A));
    }
    // pqrs_id_seq is shared by every coproperty and restarts below, so PQRS rows that tests create in the second dev
    // coproperty are cleared too; otherwise a restarted id collides with them on (coproperty_id, id).
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_B);
    await tx.delete(workTask).where(eq(workTask.copropertyId, DEV_COPROPERTY_B));
    await tx.delete(pqrs).where(eq(pqrs.copropertyId, DEV_COPROPERTY_B));
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    for (const seq of ["pqrs_id_seq", "reservation_id_seq", "security_incident_id_seq"]) {
      await tx.execute(sql`select setval(${seq}::regclass, 2, false)`);
    }
    await seedOperationsFixtures(tx, DEV_COPROPERTY_A);
  });
}
