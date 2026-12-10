import { and, eq, gt, lt, max, notInArray, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import {
  commonArea,
  eventStore,
  memberships,
  obligation,
  parcel,
  pqrs,
  pqrsEvent,
  reservation,
  sacTicket,
  securityIncident,
  visitorLog,
  workTask,
} from "../../db/schema.ts";
import { appendEvents } from "../../events/event-store.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B } from "../../tenant/dev-store.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { canTransitionPqrs, type PqrsStatus } from "./pqrs-status.ts";
import {
  dueDateForCase,
  type EscalationTarget,
  pqrsCaseEscalatedPayload,
  provisionalResponseDays,
} from "./pqrs-policy.ts";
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
  /** Instant of radicado. Injected by tests; production passes the request time. */
  receivedAt?: Date;
};

/**
 * Radicates a case under the per-coproperty advisory lock. Snapshots the provisional response days and the business-day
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
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`pqrs:${ctx.copropertyId}`}, 0))`);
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

/** Stream version before an append (same rule as the livekit and security handlers). */
async function currentStreamVersion(tx: DbTx, streamId: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(eq(eventStore.streamId, streamId));
  return Number(row?.max ?? 0);
}

export type PqrsStatusChangeResult =
  | { ok: true; pqrs: PqrsRecord }
  | { ok: false; code: "not_found" }
  | { ok: false; code: "invalid_transition"; from: PqrsStatus };

/** Locks the case row, checks the transition rule, then updates the status and writes the history row. */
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
    await appendPqrsEvent(tx, {
      copropertyId: ctx.copropertyId,
      pqrsId: id,
      kind: "status_changed",
      actorUserId: ctx.userId,
      fromStatus: from,
      toStatus,
    });
    return { ok: true, pqrs: toPqrs(row) };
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
      countryCode: "CO",
      streamId,
      expectedVersion: await currentStreamVersion(tx, streamId),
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
      receivedAt: new Date("2025-12-01T10:00:00.000Z"),
      responseDaysBusiness: 15,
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
    // pqrs_event is append-only (migration 0085). The reset is a test fixture, so the trigger is off for this
    // transaction only; the app role never reaches this code (it has no DELETE grant).
    await tx.execute(sql`alter table pqrs_event disable trigger pqrs_event_immutable`);
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    for (const table of [reservation, commonArea, pqrsEvent, pqrs, workTask, securityIncident, obligation, sacTicket, visitorLog, parcel]) {
      await tx.delete(table).where(eq(table.copropertyId, DEV_COPROPERTY_A));
    }
    // pqrs_id_seq is shared by every coproperty and restarts below, so PQRS rows that tests create in the second dev
    // coproperty are cleared too; otherwise a restarted id collides with them on (coproperty_id, id).
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_B);
    await tx.delete(pqrsEvent).where(eq(pqrsEvent.copropertyId, DEV_COPROPERTY_B));
    await tx.delete(pqrs).where(eq(pqrs.copropertyId, DEV_COPROPERTY_B));
    await tx.execute(sql`alter table pqrs_event enable trigger pqrs_event_immutable`);
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    for (const seq of ["pqrs_id_seq", "reservation_id_seq", "security_incident_id_seq"]) {
      await tx.execute(sql`select setval(${seq}::regclass, 2, false)`);
    }
    await seedOperationsFixtures(tx, DEV_COPROPERTY_A);
  });
}
