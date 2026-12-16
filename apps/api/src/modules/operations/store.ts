import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, gte, inArray, isNull, lt, lte, max, notInArray, or, sql } from "drizzle-orm";
import {
  commonArea,
  coproperties,
  eventStore,
  memberships,
  obligation,
  parcel,
  parcelEvent,
  pqrs,
  pqrsEvent,
  reservation,
  reservationBlackout,
  sacCategory,
  sacSlaPolicy,
  sacTicket,
  sacTicketEvent,
  securityIncident,
  units,
  visitorLog,
  workTask,
  workTaskEvent,
} from "../../db/schema.ts";
import { colombianHolidays } from "../../comms/contact-window.ts";
import { isExclusionViolation } from "../../db/pg-errors.ts";
import { appendEvents, currentStreamVersion, type NewEvent } from "../../events/event-store.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import { selectMembership } from "../../tenant/guard.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { CopropertyNotFoundError, unitIdsOfUserIn } from "../directorio/service.ts";
import { canTransitionPqrs, type PqrsStatus } from "./pqrs-status.ts";
import type { ParcelStatus } from "./parcel-policy.ts";
import {

  dueDateForCase,
  type EscalationTarget,
  pqrsCaseEscalatedPayload,
  pqrsStatusChangedPayload,
  provisionalResponseDays,
} from "./pqrs-policy.ts";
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
  checkWorkOrderWindow,
  checkWorkTaskTransition,
  pqrsTaskSource,
  slaDueAt,
  workOrderBlackout,
  type WorkTaskPriority,
  type WorkTaskScope,
  type WorkTaskStatus,
} from "./work-order-policy.ts";
import {
  checkActiveLimit,
  checkAnticipation,
  checkBlackout,
  checkDuration,
  checkTransition,
  initialStatus,
  isReminderDue,
  RESERVATION_MOTIVO_RETENTION_DAYS,
  RESERVATION_REMINDER_LEAD_MS,
  type ReservationActor,
  type ReservationStatus,
} from "./reservation-policy.ts";
import {
  reservationBlackoutSource,
  type ReservationBlackoutSource,
} from "./reservation-blackouts.ts";

/**
 * Serializes the writes of one coproperty with a row lock on its own coproperties row (#286). It replaces the
 * advisory locks, whose keys pg_locks shows to every role. RLS (coproperties_tenant_isolation) hides the rows of
 * other coproperties, so this lock cannot block another tenant. A row that is not visible throws: a missing scope
 * must fail rather than turn the lock into a no-op.
 */
export async function lockCoproperty(tx: DbTx, copropertyId: string): Promise<void> {
  const [row] = await tx
    .select({ id: coproperties.id })
    .from(coproperties)
    .where(eq(coproperties.id, copropertyId))
    .for("update");
  if (!row) throw new CopropertyNotFoundError();
}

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
  unit_id: string | null;
  assignee_user_id: string | null;
  answer_text: string | null;
  answered_at: string | null;
  escalation_target: EscalationTarget | null;
  escalated_at: string | null;
};

/** Case plus the requester link, for the per-case read rule (canReadPqrs). The requester is never sent to clients. */
export type PqrsAccessRow = { record: PqrsRecord; requesterUserId: string | null };

export type PqrsEventRecord = {
  id: string;
  kind: "created" | "status_changed" | "assigned" | "escalated" | "answered";
  from_status: PqrsStatus | null;
  to_status: PqrsStatus | null;
  actor_user_id: string;
  detail: Record<string, unknown>;
  occurred_at: string;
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
  status: WorkTaskStatus;
  priority: WorkTaskPriority;
  source_type: "manual" | "pqrs" | "mqtt" | "inspection" | "preventive_plan";
  source_id: string | null;
  due_at: string | null;
  assignee_user_id: string | null;
  /** #867: the area/window this order blocks in M7; all three null blocks nothing. */
  area_id: string | null;
  starts_at: string | null;
  ends_at: string | null;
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
  visitor_name: string | null;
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
  /**
   * On-behalf booking (RN-6, US-5): set by the handler when a unit-wide actor books for a unit they
   * do not hold. Persisted in reservation.motivo (migration 0130); the created event carries only
   * hasMotivo, never the text (CTO decision, #313).
   */
  motivo?: string | null;
  onBehalf?: boolean;
};

/** Injectable reservation dependencies. `blackouts` defaults to the reservation_blackout adapter. */
export type ReservationStoreOptions = {
  blackouts?: ReservationBlackoutSource;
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
        | "unknown_unit"
        | "blackout";
    };

export type ReservationTransitionResult =
  | { ok: true; reservation: Reservation }
  | { ok: false; code: "not_found" | "invalid_transition" | "forbidden" | "blackout" };

/** One blackout window of an area (reservation_blackout, migration 0130). */
export type ReservationBlackout = {
  id: string;
  copropertyId: string;
  area_id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  source: "admin" | "work_order";
  /** #867: the M11 task that owns a work_order row; null on admin rows. */
  work_task_id: string | null;
};

export type ReservationBlackoutCreateInput = {
  starts_at: string;
  ends_at: string;
  reason?: string | null;
};

export type ReservationBlackoutCreateResult =
  | { ok: true; blackout: ReservationBlackout }
  | { ok: false; code: "invalid_range" | "unknown_area" | "blackout_overlap" };

export type ReservationBlackoutRemoveResult = { ok: true } | { ok: false; code: "not_found" };

export const RESERVATION_EVENT = {
  created: "reservation.booking.created.v1",
  confirmed: "reservation.booking.confirmed.v1",
  cancelled: "reservation.booking.cancelled.v1",
  rescheduled: "reservation.booking.rescheduled.v1",
  reminderDue: "reservation.booking.reminder_due.v1",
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
    unit_id: row.unitId,
    assignee_user_id: row.assigneeUserId,
    answer_text: row.answerText,
    answered_at: row.answeredAt ? iso(row.answeredAt) : null,
    escalation_target: row.escalationTarget as EscalationTarget | null,
    escalated_at: row.escalatedAt ? iso(row.escalatedAt) : null,
  };
}

function toPqrsEvent(row: typeof pqrsEvent.$inferSelect): PqrsEventRecord {
  return {
    id: row.id,
    kind: row.kind as PqrsEventRecord["kind"],
    from_status: row.fromStatus as PqrsStatus | null,
    to_status: row.toStatus as PqrsStatus | null,
    actor_user_id: row.actorUserId,
    detail: row.detail as Record<string, unknown>,
    occurred_at: iso(row.occurredAt),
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

function toReservationBlackout(row: typeof reservationBlackout.$inferSelect): ReservationBlackout {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    area_id: row.areaId,
    starts_at: iso(row.startsAt),
    ends_at: iso(row.endsAt),
    reason: row.reason,
    source: row.source as ReservationBlackout["source"],
    work_task_id: row.workTaskId,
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
    area_id: row.areaId,
    starts_at: row.startsAt ? iso(row.startsAt) : null,
    ends_at: row.endsAt ? iso(row.endsAt) : null,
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

/** Lists the coproperty's obligations, optionally bounded by due date (inclusive, plain YYYY-MM-DD). */
export function listObligations(
  ctx: TenantContext,
  range: { from: string | null; to: string | null } = { from: null, to: null },
): Promise<ObligationRecord[]> {
  const conditions = [eq(obligation.copropertyId, ctx.copropertyId)];
  if (range.from !== null) conditions.push(gte(obligation.dueDate, range.from));
  if (range.to !== null) conditions.push(lte(obligation.dueDate, range.to));
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(obligation).where(and(...conditions)).orderBy(obligation.id)).map(toObligation),
  );
}

export type ListPqrsOptions = {
  /** Residente and copropietario: only the cases this user radicated (D-4). Omit for the whole coproperty. */
  requesterUserId?: string;
};

export function listPqrs(ctx: TenantContext, options: ListPqrsOptions = {}): Promise<PqrsRecord[]> {
  return withTenantContext(ctx, async (tx) => {
    const where =
      options.requesterUserId === undefined
        ? eq(pqrs.copropertyId, ctx.copropertyId)
        : and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.requesterUserId, options.requesterUserId));
    return (await tx.select().from(pqrs).where(where).orderBy(pqrs.id)).map(toPqrs);
  });
}

export type CreatePqrsOptions = {
  requesterUserId?: string | null;
  unitId?: string | null;
  /**
   * #347: the creator may already create maintenance tasks (workTaskScope). Only then does a case routed to M11 create its
   * task in the same transaction. Other creators keep the manual route (POST /v1/pqrs/:id/work-task).
   */
  autoWorkTask?: boolean;
  /** Instant of radicado. Injected by tests; production passes the request time. */
  receivedAt?: Date;
};

/**
 * Radicates a case under the per-coproperty row lock (lockCoproperty). Snapshots the provisional response days and the business-day
 * due date (pqrs-policy.ts) and writes the `created` history row in the same transaction.
 */
export function createPqrs(
  ctx: TenantContext,
  subject: string,
  typeCode: string,
  routedTo: PqrsRecord["routed_to"],
  options: CreatePqrsOptions = {},
): Promise<PqrsRecord> {
  const receivedAt = options.receivedAt ?? new Date();
  const responseDaysBusiness = provisionalResponseDays(typeCode);
  const due = dueDateForCase({ receivedAt, responseDaysBusiness });
  const dueAt = due.ok ? due.dueDate : null;
  return withTenantContext(ctx, async (tx) => {
    // Serializes radicado assignment per coproperty; the unique (coproperty_id, radicado_number) is the backstop.
    await lockCoproperty(tx, ctx.copropertyId);
    const [last] = await tx
      .select({ max: max(pqrs.radicadoNumber) })
      .from(pqrs)
      .where(eq(pqrs.copropertyId, ctx.copropertyId));
    const radicadoNumber = (last?.max ?? 0) + 1;
    const [row] = await tx
      .insert(pqrs)
      .values({
        copropertyId: ctx.copropertyId,
        radicadoNumber,
        subject,
        typeCode,
        routedTo,
        status: "open",
        receivedAt,
        responseDaysBusiness,
        dueAt,
        requesterUserId: options.requesterUserId ?? null,
        unitId: options.unitId ?? null,
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    await appendPqrsEvent(tx, {
      copropertyId: ctx.copropertyId,
      pqrsId: row.id,
      kind: "created",
      actorUserId: ctx.userId,
      toStatus: "open",
      detail: { routed_to: routedTo, type_code: typeCode },
    });
    if (routedTo === "M11" && options.autoWorkTask) {
      // #347: the task inherits the default priority (PQRS has no priority field on main) and is written in this
      // transaction: a case routed to M11 never exists without its task. The actor is the human who routes (ctx.userId).
      // Automatic routing, when it exists, must pass a system actor, never the resident.
      // Invariant: routed_to is M11 here, so insertPqrsWorkTask cannot answer not_maintenance; a failure rolls back the
      // case (throw), it never leaves a case without its task.
      const created = await insertPqrsWorkTask(tx, ctx, row, { priority: "routine" });
      if (!created.ok) throw new Error(`pqrs work task not created: ${created.code}`);
    }
    return toPqrs(row);
  });
}

/** Reads one case with its requester link, for the handler's per-case rule. */
export function getPqrsAccess(ctx: TenantContext, id: string): Promise<PqrsAccessRow | null> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(pqrs)
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)));
    return row ? { record: toPqrs(row), requesterUserId: row.requesterUserId } : null;
  });
}

export function getPqrs(ctx: TenantContext, id: string): Promise<PqrsRecord | null> {
  return getPqrsAccess(ctx, id).then((found) => found?.record ?? null);
}

/** History of one case, oldest first. */
export function listPqrsEvents(ctx: TenantContext, id: string): Promise<PqrsEventRecord[]> {
  return withTenantContext(ctx, async (tx) =>
    (
      await tx
        .select()
        .from(pqrsEvent)
        .where(and(eq(pqrsEvent.copropertyId, ctx.copropertyId), eq(pqrsEvent.pqrsId, id)))
        .orderBy(pqrsEvent.seq)
    ).map(toPqrsEvent),
  );
}

async function appendPqrsEvent(
  tx: DbTx,
  input: {
    copropertyId: string;
    pqrsId: string;
    kind: PqrsEventRecord["kind"];
    actorUserId: string;
    fromStatus?: PqrsStatus | null;
    toStatus?: PqrsStatus | null;
    detail?: Record<string, unknown>;
  },
): Promise<void> {
  await tx.insert(pqrsEvent).values({
    copropertyId: input.copropertyId,
    pqrsId: input.pqrsId,
    kind: input.kind,
    actorUserId: input.actorUserId,
    fromStatus: input.fromStatus ?? null,
    toStatus: input.toStatus ?? null,
    // Cast through text: a bare ::jsonb cast on a bun SQL string parameter stores a JSON scalar, not an object (see event-store.ts).
    detail: sql`${JSON.stringify(input.detail ?? {})}::text::jsonb`,
  });
}

export type PqrsStatusChangeResult =
  | { ok: true; pqrs: PqrsRecord }
  | { ok: false; code: "not_found" }
  | { ok: false; code: "invalid_transition"; from: PqrsStatus };

export type PqrsStatusChangeOptions = {
  /** Test seam: runs in the same transaction, right before appendEvents. A throw rolls back the status change and the history row. */
  beforeEventAppend?: (tx: DbTx) => Promise<void>;
};

/** Locks the case row, checks the transition rule, then updates the status and writes the history row. */
export function changePqrsStatus(
  ctx: TenantContext,
  id: string,
  toStatus: PqrsStatus,
  options: PqrsStatusChangeOptions = {},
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
    await options.beforeEventAppend?.(tx);
    await appendPqrsEvent(tx, {
      copropertyId: ctx.copropertyId,
      pqrsId: id,
      kind: "status_changed",
      actorUserId: ctx.userId,
      fromStatus: from,
      toStatus,
    });
    await appendPqrsStatusChangedEvent(tx, ctx, id, from, toStatus);
    return { ok: true, pqrs: toPqrs(row) };
  });
}

/**
 * Writes pqrs.case.status_changed.v1 to the case stream in the caller's transaction (T-6). Used by every path that
 * changes status, so a status change never reaches the database without its event.
 */
async function appendPqrsStatusChangedEvent(
  tx: DbTx,
  ctx: TenantContext,
  pqrsId: string,
  fromStatus: PqrsStatus,
  toStatus: PqrsStatus,
): Promise<void> {
  const streamId = `pqrs:${pqrsId}`;
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    // pqrs has no country column; the M5 rules (pqrs-policy.ts) are the Colombian package, as in escalation above.
    countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
    streamId,
    expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
    events: [
      {
        type: "pqrs.case.status_changed.v1",
        payload: pqrsStatusChangedPayload({
          pqrsId,
          copropertyId: ctx.copropertyId,
          fromStatus,
          toStatus,
          actorUserId: ctx.userId,
        }),
        actorUserId: ctx.userId,
      },
    ],
  });
}

export type PqrsCaseResult =
  | { ok: true; pqrs: PqrsRecord }
  | { ok: false; code: "not_found" | "closed" | "already_escalated" | "assignee_not_eligible" };

/** Assigns a case to a staff or admin_ph member of the same coproperty. Closed cases are not reassigned. */
export function assignPqrs(ctx: TenantContext, id: string, assigneeUserId: string): Promise<PqrsCaseResult> {
  return withTenantContext(ctx, async (tx): Promise<PqrsCaseResult> => {
    const [current] = await tx
      .select()
      .from(pqrs)
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (current.status === "closed") return { ok: false, code: "closed" };
    const [member] = await tx
      .select({ userId: memberships.userId })
      .from(memberships)
      .where(
        and(
          eq(memberships.copropertyId, ctx.copropertyId),
          eq(memberships.userId, assigneeUserId),
          sql`${memberships.roles} && array['staff', 'admin_ph']::text[]`,
        ),
      );
    if (!member) return { ok: false, code: "assignee_not_eligible" };
    const [row] = await tx
      .update(pqrs)
      .set({ assigneeUserId })
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)))
      .returning();
    if (!row) throw new Error("update returned no row");
    await appendPqrsEvent(tx, {
      copropertyId: ctx.copropertyId,
      pqrsId: id,
      kind: "assigned",
      actorUserId: ctx.userId,
      detail: { assignee_user_id: assigneeUserId },
    });
    return { ok: true, pqrs: toPqrs(row) };
  });
}

/**
 * Records the final answer and closes the case in one transaction. The caller has already checked the author with
 * canAuthorFinalResponse (human admin_ph only, D-12).
 */
export function answerPqrs(ctx: TenantContext, id: string, answerText: string): Promise<PqrsCaseResult> {
  return withTenantContext(ctx, async (tx): Promise<PqrsCaseResult> => {
    const [current] = await tx
      .select()
      .from(pqrs)
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (!canTransitionPqrs(current.status as PqrsStatus, "closed")) return { ok: false, code: "closed" };
    const [row] = await tx
      .update(pqrs)
      .set({ answerText, answeredAt: new Date(), answeredByUserId: ctx.userId, status: "closed" })
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)))
      .returning();
    if (!row) throw new Error("update returned no row");
    await appendPqrsEvent(tx, {
      copropertyId: ctx.copropertyId,
      pqrsId: id,
      kind: "answered",
      actorUserId: ctx.userId,
    });
    await appendPqrsEvent(tx, {
      copropertyId: ctx.copropertyId,
      pqrsId: id,
      kind: "status_changed",
      actorUserId: ctx.userId,
      fromStatus: current.status as PqrsStatus,
      toStatus: "closed",
    });
    await appendPqrsStatusChangedEvent(tx, ctx, id, current.status as PqrsStatus, "closed");
    return { ok: true, pqrs: toPqrs(row) };
  });
}

/**
 * Escalates a case to another module (D-1, D-2: the case keeps its M5 radicado). Writes the history row and the
 * `pqrs.case.escalated.v1` event into event_store in the same transaction. One escalation per case.
 */
export function escalatePqrs(
  ctx: TenantContext,
  id: string,
  target: EscalationTarget,
  occurredAt: Date = new Date(),
): Promise<PqrsCaseResult> {
  return withTenantContext(ctx, async (tx): Promise<PqrsCaseResult> => {
    const [current] = await tx
      .select()
      .from(pqrs)
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (current.status === "closed") return { ok: false, code: "closed" };
    if (current.escalationTarget) return { ok: false, code: "already_escalated" };
    const [row] = await tx
      .update(pqrs)
      .set({ escalationTarget: target, escalatedAt: occurredAt, escalatedByUserId: ctx.userId })
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, id)))
      .returning();
    if (!row) throw new Error("update returned no row");
    await appendPqrsEvent(tx, {
      copropertyId: ctx.copropertyId,
      pqrsId: id,
      kind: "escalated",
      actorUserId: ctx.userId,
      detail: { target_module: target },
    });
    const streamId = `pqrs:${id}`;
    await appendEvents(tx, {
      copropertyId: ctx.copropertyId,
      // pqrs has no country column; the M5 rules (pqrs-policy.ts) are the Colombian package, as in security/alert-handlers.
      countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
      streamId,
      expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
      events: [
        {
          type: "pqrs.case.escalated.v1",
          payload: pqrsCaseEscalatedPayload({
            pqrsId: id,
            copropertyId: ctx.copropertyId,
            radicadoNumber: current.radicadoNumber,
            targetModule: target,
            actorUserId: ctx.userId,
            occurredAt,
          }),
          actorUserId: ctx.userId,
        },
      ],
    });
    return { ok: true, pqrs: toPqrs(row) };
  });
}

export function listCommonAreas(ctx: TenantContext): Promise<CommonArea[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(commonArea).where(eq(commonArea.copropertyId, ctx.copropertyId)).orderBy(commonArea.id)).map(toCommonArea),
  );
}

/** Blackouts of one area, current and past, ordered by window start (admin screen and audit). */
export function listReservationBlackouts(ctx: TenantContext, areaId: string): Promise<ReservationBlackout[]> {
  return withTenantContext(ctx, async (tx) =>
    (
      await tx
        .select()
        .from(reservationBlackout)
        .where(and(eq(reservationBlackout.copropertyId, ctx.copropertyId), eq(reservationBlackout.areaId, areaId)))
        .orderBy(reservationBlackout.startsAt)
    ).map(toReservationBlackout),
  );
}

/**
 * Creates an admin blackout for one area (RN-7, US-6). A blackout overlapping another blackout of
 * the same area answers blackout_overlap: the coproperty lock serialises two concurrent creations,
 * so both cannot pass the overlap read.
 */
export function createReservationBlackout(
  ctx: TenantContext,
  areaId: string,
  input: ReservationBlackoutCreateInput,
): Promise<ReservationBlackoutCreateResult> {
  const startsAt = new Date(input.starts_at);
  const endsAt = new Date(input.ends_at);
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || startsAt >= endsAt) {
    return Promise.resolve({ ok: false, code: "invalid_range" });
  }
  const reason = input.reason?.trim() || null;
  return withTenantContext(ctx, async (tx): Promise<ReservationBlackoutCreateResult> => {
    const [area] = await tx
      .select({ id: commonArea.id })
      .from(commonArea)
      .where(and(eq(commonArea.copropertyId, ctx.copropertyId), eq(commonArea.id, areaId)));
    if (!area) return { ok: false, code: "unknown_area" };
    await lockCoproperty(tx, ctx.copropertyId);
    const [overlap] = await tx
      .select({ id: reservationBlackout.id })
      .from(reservationBlackout)
      .where(
        and(
          eq(reservationBlackout.copropertyId, ctx.copropertyId),
          eq(reservationBlackout.areaId, areaId),
          lt(reservationBlackout.startsAt, endsAt),
          gt(reservationBlackout.endsAt, startsAt),
        ),
      )
      .limit(1);
    if (overlap) return { ok: false, code: "blackout_overlap" };
    const countryCode = await copropertyCountryCode(tx, ctx.copropertyId);
    const [row] = await tx
      .insert(reservationBlackout)
      .values({
        copropertyId: ctx.copropertyId,
        countryCode,
        areaId,
        startsAt,
        endsAt,
        reason,
        source: "admin",
        createdByUserId: ctx.userId,
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    // #360 / RF-078: admin blackout creation is an event in the same transaction (the reason text stays out of it).
    await appendOperationsEvent(tx, ctx, `reservation_blackout:${row.id}`, "operations.reservation_blackout.created.v1", {
      blackout_id: row.id,
      coproperty_id: ctx.copropertyId,
      common_area_id: areaId,
      starts_at: row.startsAt.toISOString(),
      ends_at: row.endsAt.toISOString(),
      actor: ctx.userId,
    });
    return { ok: true, blackout: toReservationBlackout(row) };
  });
}

/**
 * Removes one admin blackout of the area. Unknown ids and ids of another area answer not_found.
 * Rows with source='work_order' are owned by the M11 sync (#867, RN-11): they live while the
 * order is open and are removed by concluding or clearing the order, so this route refuses them
 * (not_found) instead of desyncing an open order from its blackout.
 */
export function removeReservationBlackout(
  ctx: TenantContext,
  areaId: string,
  blackoutId: string,
): Promise<ReservationBlackoutRemoveResult> {
  return withTenantContext(ctx, async (tx) => {
    const removed = await tx
      .delete(reservationBlackout)
      .where(
        and(
          eq(reservationBlackout.copropertyId, ctx.copropertyId),
          eq(reservationBlackout.areaId, areaId),
          eq(reservationBlackout.id, blackoutId),
          eq(reservationBlackout.source, "admin"),
        ),
      )
      .returning({ id: reservationBlackout.id });
    if (removed.length === 0) return { ok: false, code: "not_found" };
    // #360 / RF-078: removal is an event in the same transaction as the delete.
    await appendOperationsEvent(tx, ctx, `reservation_blackout:${blackoutId}`, "operations.reservation_blackout.removed.v1", {
      blackout_id: blackoutId,
      coproperty_id: ctx.copropertyId,
      common_area_id: areaId,
      actor: ctx.userId,
    });
    return { ok: true };
  });
}

/**
 * #360 / RF-078: appends one operations domain event to its stream, in the caller's transaction (ADR-020/024).
 * The version is read in the same transaction, so a concurrent writer on the same stream makes the append fail
 * rather than interleave. Payloads are identifiers and classification only (see packages/contracts events.ts).
 */
async function appendOperationsEvent(
  tx: DbTx,
  ctx: TenantContext,
  streamId: string,
  type: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
    streamId,
    expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
    events: [{ type, payload, actorUserId: ctx.userId }],
  });
}

export class InvalidCursorError extends Error {
  constructor() {
    super("invalid cursor");
    this.name = "InvalidCursorError";
  }
}
export type ReservationPage = { items: Reservation[]; next_cursor: string | null };

export type ListReservationsOptions = { limit?: number; cursor?: string };

const RESERVATION_PAGE_DEFAULT_LIMIT = 50;
const RESERVATION_PAGE_MAX_LIMIT = 100;

function encodeReservationCursor(startsAt: Date, id: string): string {
  return Buffer.from(JSON.stringify([startsAt.toISOString(), id]), "utf8").toString("base64url");
}

function decodeReservationCursor(raw: string): { startsAt: Date; id: string } {
  if (raw.length === 0 || raw.length > 400 || !/^[A-Za-z0-9_-]+$/.test(raw)) throw new InvalidCursorError();
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    throw new InvalidCursorError();
  }
  if (!Array.isArray(parsed) || parsed.length !== 2 || typeof parsed[0] !== "string" || typeof parsed[1] !== "string" || parsed[1].length === 0) {
    throw new InvalidCursorError();
  }
  const at = new Date(parsed[0]);
  if (Number.isNaN(at.getTime()) || at.toISOString() !== parsed[0]) throw new InvalidCursorError();
  return { startsAt: at, id: parsed[1] };
}
// The reservation table has no created_at column, so the stable keyset is (starts_at, id), descending.
export async function listReservations(ctx: TenantContext, options: ListReservationsOptions = {}) {
  const limit = options.limit === undefined ? RESERVATION_PAGE_DEFAULT_LIMIT : Math.min(RESERVATION_PAGE_MAX_LIMIT, Math.max(1, Math.floor(options.limit)));
  const cursor = options.cursor ? decodeReservationCursor(options.cursor) : null;
  return withTenantContext(ctx, async (tx) => {
    const conds = [eq(reservation.copropertyId, ctx.copropertyId)];
    if (cursor) {
      conds.push(or(lt(reservation.startsAt, cursor.startsAt), and(eq(reservation.startsAt, cursor.startsAt), lt(reservation.id, cursor.id)))!);
    }
    const rows = await tx
      .select()
      .from(reservation)
      .where(and(...conds))
      .orderBy(desc(reservation.startsAt), desc(reservation.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map(toReservation),
      next_cursor: rows.length > limit && last ? encodeReservationCursor(last.startsAt, last.id) : null,
    };
  });
}

/**
 * Checks the area, capacity and overlap, then inserts. The coproperty lock is taken before the overlap read,
 * so two concurrent requests of one coproperty cannot both pass the overlap check.
 */
export function createReservation(
  ctx: TenantContext,
  input: ReservationCreateInput,
  now: Date = new Date(),
  options: ReservationStoreOptions = {},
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

    // RN-7 (US-6 / T-11): a blackout covering the window blocks creation before any slot logic.
    const blackouts = await (options.blackouts ?? reservationBlackoutSource).listForArea(
      ctx.copropertyId,
      input.area_id,
      now,
      tx,
    );
    const blackout = checkBlackout(window, blackouts);
    if (!blackout.ok) return { ok: false, code: "blackout" };

    await lockCoproperty(tx, ctx.copropertyId);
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

    // D-2: the coproperty lock serialises concurrent requests of one unit across areas, before the count.
    await lockCoproperty(tx, ctx.copropertyId);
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
        motivo: input.motivo ?? null,
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    // RN-6 audit: every creation is audited in its stream; on-behalf creations carry the flag and
    // whether a motivo was recorded (the text stays in the tenant row), plus the actorUserId.
    await appendReservationEvent(tx, ctx, row, "created", { onBehalf: input.onBehalf ?? false, hasMotivo: row.motivo != null });
    if (row.status === "confirmed") await appendReservationEvent(tx, ctx, row, "confirmed");
    return { ok: true, reservation: toReservation(row) };
  }).catch((err: unknown): ReservationCreateResult => {
    // Backstop for a writer that bypasses the coproperty lock: reservation_no_overlap (migration 0055) rejects it.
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
  options: ReservationStoreOptions = {},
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
    // RN-7 (US-6 / T-11): confirming inside a blackout is refused and the reservation stays pending.
    if (to === "confirmed") {
      const blackouts = await (options.blackouts ?? reservationBlackoutSource).listForArea(
        ctx.copropertyId,
        row.areaId,
        new Date(),
        tx,
      );
      const blackout = checkBlackout({ startsAt: row.startsAt, endsAt: row.endsAt }, blackouts);
      if (!blackout.ok) return { ok: false, code: "blackout" };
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

/**
 * RN-8 producer (US-7): emits one reservation.booking.reminder_due.v1 per confirmed reservation
 * starting within the lead window. Dedupe without new storage: the reminder event in the
 * reservation stream is the idempotency record, and the coproperty lock, held to the commit, is the claim,
 * so two concurrent scheduler runs cannot both emit it. The M6 consumer
 * registered in events/composition.ts turns the event into the resident reminder push. POST
 * /v1/reservations/reminders is the per-tenant scheduler entry point (the scheduler host itself
 * stays external), so the producer is reachable in production.
 */
export function emitDueReservationReminders(
  ctx: TenantContext,
  now: Date = new Date(),
  leadMs: number = RESERVATION_REMINDER_LEAD_MS,
): Promise<{ emitted: number; reservationIds: string[] }> {
  const until = new Date(now.getTime() + leadMs);
  return withTenantContext(ctx, async (tx): Promise<{ emitted: number; reservationIds: string[] }> => {
    const rows = await tx
      .select()
      .from(reservation)
      .where(
        and(
          eq(reservation.copropertyId, ctx.copropertyId),
          eq(reservation.status, "confirmed"),
          gt(reservation.startsAt, now),
          lte(reservation.startsAt, until),
        ),
      )
      // Each claim takes the coproperty lock first; two runs serialize on it, so neither emits a reminder twice.
      .orderBy(reservation.id);
    const reservationIds: string[] = [];
    for (const row of rows) {
      if (!isReminderDue({ status: row.status as ReservationStatus, startsAt: row.startsAt }, now, leadMs)) continue;
      const streamId = "reservation:" + row.id;
      // Atomic claim: a concurrent run blocks here until this transaction commits, then its
      // dedupe read below sees the reminder and skips it instead of failing on expectedVersion.
      await lockCoproperty(tx, ctx.copropertyId);
      const [already] = await tx
        .select({ eventId: eventStore.eventId })
        .from(eventStore)
        .where(
          and(
            eq(eventStore.copropertyId, ctx.copropertyId),
            eq(eventStore.streamId, streamId),
            eq(eventStore.type, RESERVATION_EVENT.reminderDue),
          ),
        )
        .limit(1);
      if (already) continue;
      await appendReservationEvent(tx, ctx, row, "reminderDue");
      reservationIds.push(row.id);
    }
    return { emitted: reservationIds.length, reservationIds };
  });
}

/** Appends a booking event to the reservation's stream, in the transaction of the change (ADR-024). */
async function appendReservationEvent(
  tx: DbTx,
  ctx: TenantContext,
  row: typeof reservation.$inferSelect,
  kind: ReservationEventKind,
  extra: { onBehalf?: boolean; hasMotivo?: boolean } = {},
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
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode: co.countryCode,
    streamId,
    expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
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
          ...(extra.onBehalf === undefined ? {} : { onBehalf: extra.onBehalf }),
          ...(extra.hasMotivo === undefined ? {} : { hasMotivo: extra.hasMotivo }),
        },
        actorUserId: ctx.userId,
      },
    ],
  });
}

/** Reservations of the given units only (resident list). An empty unit list answers an empty list. */
export async function listReservationsForUnits(
  ctx: TenantContext,
  unitIds: string[],
  options: ListReservationsOptions = {},
) {
  const limit = options.limit === undefined ? RESERVATION_PAGE_DEFAULT_LIMIT : Math.min(RESERVATION_PAGE_MAX_LIMIT, Math.max(1, Math.floor(options.limit)));
  const cursor = options.cursor ? decodeReservationCursor(options.cursor) : null;
  if (unitIds.length === 0) return { items: [], next_cursor: null };
  return withTenantContext(ctx, async (tx) => {
    const conds = [eq(reservation.copropertyId, ctx.copropertyId), inArray(reservation.unitId, unitIds)];
    if (cursor) {
      conds.push(or(lt(reservation.startsAt, cursor.startsAt), and(eq(reservation.startsAt, cursor.startsAt), lt(reservation.id, cursor.id)))!);
    }
    const rows = await tx
      .select()
      .from(reservation)
      .where(and(...conds))
      .orderBy(desc(reservation.startsAt), desc(reservation.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map(toReservation),
      next_cursor: rows.length > limit && last ? encodeReservationCursor(last.startsAt, last.id) : null,
    };
  });
}

/**
 * Retention purge of the on-behalf motivo (#868, M7 Q-5): anonymizes (motivo = NULL,
 * motivo_purged_at = now()) reservations that ended more than `retentionDays` ago. Runs the SQL
 * function reservation_motivo_purge_expired (migration 0143), which checks the tenant GUC; the
 * reservation rows stay as the operational history. With `unitId`, purges that unit's ended
 * reservations ahead of the calendar: the titular suppression path (Ley 1581 arts. 8 e and 15),
 * to be called only under a recorded reclamo. Returns the number of rows anonymized.
 */
export function purgeExpiredReservationMotivos(
  ctx: TenantContext,
  retentionDays: number = RESERVATION_MOTIVO_RETENTION_DAYS,
  unitId?: string,
) {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx.execute(
      sql`select reservation_motivo_purge_expired(${ctx.copropertyId}::uuid, make_interval(days => ${retentionDays}), ${unitId ?? null}::uuid) as n`,
    );
    return Number((rows[0] as { n: number } | undefined)?.n ?? 0);
  });
}

export function listWorkTasks(ctx: TenantContext): Promise<WorkTask[]> {
  return withTenantContext(ctx, async (tx) =>
    (await tx.select().from(workTask).where(eq(workTask.copropertyId, ctx.copropertyId)).orderBy(workTask.id)).map(toWorkTask),
  );
}

export type WorkTaskPatch = {
  status: WorkTaskStatus;
  assigneeUserId?: string | null;
  /** #867: the area/window triple. Undefined keeps the stored value; null clears that field of it. */
  areaId?: string | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
};

export type WorkTaskUpdateResult =
  | { ok: true; task: WorkTask }
  | {
      ok: false;
      code: "not_found" | "invalid_transition" | "invalid_assignee" | "conflict" | "invalid_window" | "unknown_area";
    };

/**
 * #867: keeps the task's reservation_blackout row (source='work_order') in sync with the task, in
 * the same transaction as the task write. An open order with the triple upserts its row; a done
 * order, or one whose triple was cleared, deletes it. The coproperty lock serialises two
 * concurrent syncs so both cannot pass the "existing row" read and collide on the unique index.
 * The reason is generic es-CO copy, never the task title, which may carry resident data.
 */
const WORK_ORDER_BLACKOUT_REASON = "Orden de trabajo vigente";

async function syncWorkOrderBlackout(
  tx: DbTx,
  ctx: TenantContext,
  task: { id: string; status: string; areaId: string | null; startsAt: Date | null; endsAt: Date | null },
): Promise<void> {
  const scoped = [eq(reservationBlackout.copropertyId, ctx.copropertyId), eq(reservationBlackout.workTaskId, task.id)];
  const window = workOrderBlackout({ ...task, status: task.status as WorkTaskStatus });
  if (!window) {
    await tx
      .delete(reservationBlackout)
      .where(and(...scoped, eq(reservationBlackout.source, "work_order")));
    return;
  }
  await lockCoproperty(tx, ctx.copropertyId);
  const [existing] = await tx
    .select({ id: reservationBlackout.id })
    .from(reservationBlackout)
    .where(and(...scoped))
    .limit(1);
  if (existing) {
    await tx
      .update(reservationBlackout)
      .set({ areaId: window.areaId, startsAt: window.startsAt, endsAt: window.endsAt, reason: WORK_ORDER_BLACKOUT_REASON })
      .where(and(eq(reservationBlackout.copropertyId, ctx.copropertyId), eq(reservationBlackout.id, existing.id)));
    return;
  }
  const countryCode = await copropertyCountryCode(tx, ctx.copropertyId);
  await tx.insert(reservationBlackout).values({
    copropertyId: ctx.copropertyId,
    countryCode,
    areaId: window.areaId,
    startsAt: window.startsAt,
    endsAt: window.endsAt,
    reason: WORK_ORDER_BLACKOUT_REASON,
    source: "work_order",
    workTaskId: task.id,
    createdByUserId: ctx.userId,
  });
}

/**
 * Changes a work task's status (RN-6) and, when given, its assignee and area window (#867), in one
 * transaction, syncing the work_order blackout with the result: concluding removes it, activating
 * with a window writes or updates it. The row is read first, so the transition rule runs on the
 * stored status. The update is guarded by that status, assignee and window triple (the app role has
 * no row lock), so a concurrent change answers "conflict". `scope: "assigned"` (staff) limits both read and write to tasks assigned to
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
    // A same-status PATCH that does not change the assignee is not a transition: refuse it so that no spurious
    // status_changed event is written and a racing duplicate request deterministically gets 409.
    const assigneeChanged = patch.assigneeUserId !== undefined && patch.assigneeUserId !== current.assigneeUserId;
    // #867: the resulting triple merges the patch over the stored one. Changing it (including
    // clearing it) is a real change even at the same status, so it passes the no-op guard below.
    const nextAreaId = patch.areaId !== undefined ? patch.areaId : current.areaId;
    const nextStartsAt = patch.startsAt !== undefined ? patch.startsAt : current.startsAt;
    const nextEndsAt = patch.endsAt !== undefined ? patch.endsAt : current.endsAt;
    const sameInstant = (a: Date | null, b: Date | null) => (a === null || b === null ? a === b : a.getTime() === b.getTime());
    const windowChanged =
      nextAreaId !== current.areaId || !sameInstant(nextStartsAt, current.startsAt) || !sameInstant(nextEndsAt, current.endsAt);
    if (from === patch.status && !assigneeChanged && !windowChanged) return { ok: false, code: "invalid_transition" };
    // The assignee must be a member of this copropiedad (membership runs under RLS on tx).
    if (typeof patch.assigneeUserId === "string") {
      const [member] = await selectMembership(tx, patch.assigneeUserId, ctx.copropertyId);
      if (!member) return { ok: false, code: "invalid_assignee" };
    }
    // #867: the resulting triple must be atomic (all null, or a valid window over a known area).
    const checkedWindow = checkWorkOrderWindow({ areaId: nextAreaId, startsAt: nextStartsAt, endsAt: nextEndsAt });
    if (!checkedWindow.ok) return { ok: false, code: "invalid_window" };
    if (checkedWindow.window) {
      const [area] = await tx
        .select({ id: commonArea.id })
        .from(commonArea)
        .where(and(eq(commonArea.copropertyId, ctx.copropertyId), eq(commonArea.id, checkedWindow.window.areaId)));
      if (!area) return { ok: false, code: "unknown_area" };
    }

    const set: Partial<typeof workTask.$inferInsert> = {
      status: patch.status,
      areaId: nextAreaId,
      startsAt: nextStartsAt,
      endsAt: nextEndsAt,
    };
    if (patch.assigneeUserId !== undefined) set.assigneeUserId = patch.assigneeUserId;
    // Guard on the assignee and window triple we read too, not only the status: two concurrent assignment-only
    // PATCHes share the starting status, so a status-only guard lets both through and the second silently
    // overwrites the first while both write a history event with the same from_assignee.
    const currentAssigneeGuard =
      current.assigneeUserId === null ? isNull(workTask.assigneeUserId) : eq(workTask.assigneeUserId, current.assigneeUserId);
    const currentAreaGuard = current.areaId === null ? isNull(workTask.areaId) : eq(workTask.areaId, current.areaId);
    const currentStartsGuard =
      current.startsAt === null ? isNull(workTask.startsAt) : eq(workTask.startsAt, current.startsAt);
    const currentEndsGuard = current.endsAt === null ? isNull(workTask.endsAt) : eq(workTask.endsAt, current.endsAt);
    // #286: the coproperty lock comes before the first write of this transaction (the task row UPDATE below and the
    // event insert after it). An INSERT with coproperty_id takes a KEY SHARE on the coproperties row, which waits for a
    // holder's FOR UPDATE, so a write before the lock would keep the task row locked while it waits.
    await lockCoproperty(tx, ctx.copropertyId);
    const [row] = await tx
      .update(workTask)
      .set(set)
      .where(
        and(
          eq(workTask.copropertyId, ctx.copropertyId),
          eq(workTask.id, taskId),
          eq(workTask.status, from),
          currentAssigneeGuard,
          currentAreaGuard,
          currentStartsGuard,
          currentEndsGuard,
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
    // #360 / RF-078: the catalog event goes in this same transaction, 1:1 with the history row above.
    await appendOperationsEvent(tx, ctx, `work_task:${taskId}`, "operations.work_task.status_changed.v1", {
      work_task_id: taskId,
      coproperty_id: ctx.copropertyId,
      from_status: from,
      to_status: patch.status,
      actor: ctx.userId,
    });
    // #867: same transaction -- a done order drops its blackout, an open one with a window keeps it.
    await syncWorkOrderBlackout(tx, ctx, row);
    return { ok: true, task: toWorkTask(row) };
  });
}

export type PqrsTaskResult =
  | { ok: true; task: WorkTask; created: boolean }
  | {
      ok: false;
      code: "pqrs_not_found" | "not_maintenance" | "pqrs_closed" | "conflict" | "invalid_window" | "unknown_area";
    };

/**
 * Inserts the maintenance task of a case in an open transaction that already holds the coproperty lock (#347). Shared by
 * the manual route (createTaskFromPqrs) and the automatic creation when a case is routed to M11 (createPqrs).
 */
async function insertPqrsWorkTask(
  tx: DbTx,
  ctx: TenantContext,
  caseRow: typeof pqrs.$inferSelect,
  options: { priority: WorkTaskPriority; areaId?: string | null; startsAt?: Date | null; endsAt?: Date | null },
): Promise<PqrsTaskResult> {
  const pqrsId = caseRow.id;
  const source = pqrsTaskSource(toPqrs(caseRow));
  if (!source.ok) return { ok: false, code: "not_maintenance" };
  // #867: the optional triple must be atomic and name a known area of this copropiedad.
  const checkedWindow = checkWorkOrderWindow({
    areaId: options.areaId ?? null,
    startsAt: options.startsAt ?? null,
    endsAt: options.endsAt ?? null,
  });
  if (!checkedWindow.ok) return { ok: false, code: "invalid_window" };
  if (checkedWindow.window) {
    const [area] = await tx
      .select({ id: commonArea.id })
      .from(commonArea)
      .where(and(eq(commonArea.copropertyId, ctx.copropertyId), eq(commonArea.id, checkedWindow.window.areaId)));
    if (!area) return { ok: false, code: "unknown_area" };
  }

  // D-6: an emergency task's response deadline runs from the moment the case was reported.
  const [row] = await tx
    .insert(workTask)
    .values({
      id: crypto.randomUUID(),
      copropertyId: ctx.copropertyId,
      title: `Atender PQRS radicado ${caseRow.radicadoNumber}`,
      status: "todo",
      priority: options.priority,
      sourceType: source.source_type,
      sourceId: source.source_id,
      pqrsId,
      dueAt: slaDueAt(options.priority, caseRow.createdAt),
      areaId: checkedWindow.window?.areaId ?? null,
      startsAt: checkedWindow.window?.startsAt ?? null,
      endsAt: checkedWindow.window?.endsAt ?? null,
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
  // #360 / RF-078: the created event is written with the history row, in the same transaction.
  await appendOperationsEvent(tx, ctx, `work_task:${row.id}`, "operations.work_task.created.v1", {
    work_task_id: row.id,
    coproperty_id: ctx.copropertyId,
    status: row.status,
    actor: ctx.userId,
  });
  // #867: the new open order writes its work_order blackout in the same transaction, if it has a window.
  await syncWorkOrderBlackout(tx, ctx, row);
  return { ok: true, task: toWorkTask(row), created: true };
}

/**
 * D-3 / RN-10: creates the maintenance task of a PQRS routed to M11. The coproperty lock serializes creation,
 * and lookup plus the unique index use `pqrs_id` so a case never yields two linked tasks. The task id is a UUID to
 * avoid collisions with manual tasks. Title carries the radicado number only, never the subject (it may hold personal
 * data, spec 5.1). Needs INSERT on work_task for gestiaph_app, which migration 0013 does not grant.
 * #867: an optional area window (triple) is stored on the new task and written as its work_order
 * blackout in the same transaction; a replayed call returns the existing task untouched (RN-10),
 * window included, so the triple is only validated when a task is actually created.
 */
export function createTaskFromPqrs(
  ctx: TenantContext,
  pqrsId: string,
  options: { priority: WorkTaskPriority; areaId?: string | null; startsAt?: Date | null; endsAt?: Date | null },
): Promise<PqrsTaskResult> {
  return withTenantContext(ctx, async (tx): Promise<PqrsTaskResult> => {
    const [caseRow] = await tx
      .select()
      .from(pqrs)
      .where(and(eq(pqrs.copropertyId, ctx.copropertyId), eq(pqrs.id, pqrsId)));
    if (!caseRow) return { ok: false, code: "pqrs_not_found" };
    const source = pqrsTaskSource(toPqrs(caseRow));
    if (!source.ok) return { ok: false, code: "not_maintenance" };

    await lockCoproperty(tx, ctx.copropertyId);
    const [existing] = await tx
      .select()
      .from(workTask)
      .where(and(eq(workTask.copropertyId, ctx.copropertyId), eq(workTask.pqrsId, pqrsId)));
    if (existing) return { ok: true, task: toWorkTask(existing), created: false };
    // A closed case is terminal (M5 RN-6): it cannot start new maintenance work. An existing task is still returned above.
    if (caseRow.status === "closed") return { ok: false, code: "pqrs_closed" };

    return insertPqrsWorkTask(tx, ctx, caseRow, options);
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

/** Tickets of the coproperty, optionally limited to the tiers the caller may view (#304 tier separation). */
export function listSacTickets(ctx: TenantContext, tiers?: readonly SacTier[]): Promise<SacTicket[]> {
  return withTenantContext(ctx, async (tx) => {
    if (tiers !== undefined && tiers.length === 0) return [];
    const where =
      tiers === undefined
        ? eq(sacTicket.copropertyId, ctx.copropertyId)
        : and(eq(sacTicket.copropertyId, ctx.copropertyId), inArray(sacTicket.tier, [...tiers]));
    return (await tx.select().from(sacTicket).where(where).orderBy(sacTicket.id)).map(toSacTicket);
  });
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
 * is reported, and no second row or event is written. Needs INSERT on `parcel` and `parcel_event` (migration 0123).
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
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode: property.countryCode,
    streamId,
    expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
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
 * Only the custody columns have an UPDATE grant (migration 0123); the trigger refuses transitions outside RN-2.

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
  | { ok: false; code: "ticket_closed" }
  | { ok: false; code: "invalid_assignee" };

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

/**
 * Sets the assignee of an open ticket and appends an `assign` event. A closed ticket is not reassigned.
 * RF-166: the assignee must be a member of this coproperty (selectMembership under the tenant tx, the same
 * rule as work-task assignment); eligibility by role stays with the caller's tier check in the handler.
 * The sac_ticket_assignee_member_fk (migration 0144) is the database backstop.
 */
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
    const [member] = await selectMembership(tx, assigneeUserId, ctx.copropertyId);
    if (!member) return { ok: false, code: "invalid_assignee" };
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

