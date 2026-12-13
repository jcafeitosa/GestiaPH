// M18 store: every statement runs through withTenantContext (FORCE RLS per coproperty_id).
// Units are reached only through an active unit_membership of the caller's person (same rule as M17 votes).
// The daily quota is serialised by a FOR UPDATE lock on the move_policy row, which is created on demand so that a
// coproperty without a policy row still has a row to lock. The clear plate never leaves this module: only its HMAC is stored.
import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { Role, type RoleId } from "../../auth/roles.ts";
import { appendEvents } from "../../events/event-store.ts";
import { coproperties, eventStore, movePolicy, moveRequest, persons, unitMemberships, units } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  bogotaDay,
  bogotaDayBounds,
  canTransitionMove,
  decideMoveWindow,
  minuteToClock,
  MOVE_QUOTA_STATUSES,
  newGateToken,
  type MoveDirection,
  type MoveRequestInput,
  type MoveRules,
  type MoveStatus,
  type MovePolicyInput,
  unitRequestable,
} from "./move-rules.ts";

// Event types follow <context>.<aggregate>.<fact>.v<n> (ADR-020, enforced by EVENT_TYPE_PATTERN).
// Payloads carry identifiers, unit id, direction and window only: never plate, company or token.
export const MOVE_REQUESTED_EVENT = "move.move_request.requested.v1";
export const MOVE_APPROVED_EVENT = "move.move_request.approved.v1";
export const MOVE_REJECTED_EVENT = "move.move_request.rejected.v1";

export type StoreResult<T> = { ok: true; value: T } | { ok: false; error: string };

export type MoveRequestRecord = {
  id: string;
  unit_id: string;
  direction: MoveDirection;
  status: MoveStatus;
  window_start: string;
  window_end: string;
  company_name: string;
  has_vehicle: boolean;
  decided_at: string | null;
  decision_reason: string | null;
  created_at: string;
};

export type MovePolicyRecord = {
  max_moves_per_day: number | null;
  allowed_start: string | null;
  allowed_end: string | null;
  blackout_dates: string[];
  lead_time_days: number | null;
  updated_at: string | null;
};

type RequestRow = typeof moveRequest.$inferSelect;
type PolicyRow = typeof movePolicy.$inferSelect;
type HeldUnit = { unitId: string; personId: string; role: string };

function toRequestRecord(row: RequestRow): MoveRequestRecord {
  return {
    id: row.id,
    unit_id: row.unitId,
    direction: row.direction as MoveDirection,
    status: row.status as MoveStatus,
    window_start: row.windowStart.toISOString(),
    window_end: row.windowEnd.toISOString(),
    company_name: row.companyName,
    has_vehicle: row.vehiclePlateHash !== null,
    decided_at: row.decidedAt ? row.decidedAt.toISOString() : null,
    decision_reason: row.decisionReason,
    created_at: row.createdAt.toISOString(),
  };
}

function toPolicyRecord(row: PolicyRow | null): MovePolicyRecord {
  if (!row) {
    return { max_moves_per_day: null, allowed_start: null, allowed_end: null, blackout_dates: [], lead_time_days: null, updated_at: null };
  }
  return {
    max_moves_per_day: row.maxMovesPerDay,
    allowed_start: minuteToClock(row.allowedStartMinute),
    allowed_end: minuteToClock(row.allowedEndMinute),
    blackout_dates: [...(row.blackoutDates ?? [])],
    lead_time_days: row.leadTimeDays,
    updated_at: row.updatedAt.toISOString(),
  };
}

function rulesOf(row: PolicyRow | null): MoveRules {
  return {
    maxMovesPerDay: row?.maxMovesPerDay ?? null,
    allowedStartMinute: row?.allowedStartMinute ?? null,
    allowedEndMinute: row?.allowedEndMinute ?? null,
    blackoutDates: row?.blackoutDates ?? [],
    leadTimeDays: row?.leadTimeDays ?? null,
  };
}

async function countryOf(tx: DbTx, copropertyId: string): Promise<string> {
  const [row] = await tx.select({ countryCode: coproperties.countryCode }).from(coproperties).where(eq(coproperties.id, copropertyId));
  if (!row) throw new Error("coproperty not visible in tenant scope");
  return row.countryCode;
}

async function currentStreamVersion(tx: DbTx, copropertyId: string, streamId: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(and(eq(eventStore.copropertyId, copropertyId), eq(eventStore.streamId, streamId)));
  return Number(row?.max ?? 0);
}

/** Active unit memberships of the caller's person in this coproperty. RLS scopes the rows. */
async function heldUnits(tx: DbTx, ctx: TenantContext): Promise<HeldUnit[]> {
  return tx
    .select({ unitId: unitMemberships.unitId, personId: unitMemberships.personId, role: unitMemberships.role })
    .from(unitMemberships)
    .innerJoin(persons, eq(persons.id, unitMemberships.personId))
    .where(
      and(
        eq(unitMemberships.copropertyId, ctx.copropertyId),
        eq(persons.userId, ctx.userId),
        isNull(unitMemberships.validTo),
      ),
    );
}

async function loadRequest(tx: DbTx, copropertyId: string, id: string, lock = false): Promise<RequestRow | null> {
  const query = tx
    .select()
    .from(moveRequest)
    .where(and(eq(moveRequest.copropertyId, copropertyId), eq(moveRequest.id, id)));
  const [row] = lock ? await query.for("update") : await query;
  return row ?? null;
}

/** Creates the policy row when missing, so there is always a row to lock. Concurrent creators collide on ON CONFLICT. */
async function lockPolicy(tx: DbTx, ctx: TenantContext): Promise<PolicyRow> {
  await tx
    .insert(movePolicy)
    .values({ copropertyId: ctx.copropertyId, countryCode: await countryOf(tx, ctx.copropertyId) })
    .onConflictDoNothing({ target: movePolicy.copropertyId });
  const [row] = await tx.select().from(movePolicy).where(eq(movePolicy.copropertyId, ctx.copropertyId)).for("update");
  if (!row) throw new Error("move_policy row not visible after upsert");
  return row;
}

export type HeldMoveUnit = { unit_id: string; unit_code: string; role: string };

/** Units the caller actively holds in this coproperty, with codes for the create form. RLS scopes every row. */
export function listHeldMoveUnits(ctx: TenantContext): Promise<HeldMoveUnit[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select({ unitId: unitMemberships.unitId, unitCode: units.unitCode, role: unitMemberships.role })
      .from(unitMemberships)
      .innerJoin(persons, eq(persons.id, unitMemberships.personId))
      .innerJoin(units, and(eq(units.id, unitMemberships.unitId), eq(units.copropertyId, unitMemberships.copropertyId)))
      .where(
        and(
          eq(unitMemberships.copropertyId, ctx.copropertyId),
          eq(persons.userId, ctx.userId),
          isNull(unitMemberships.validTo),
        ),
      );
    const seen = new Set<string>();
    return rows
      .filter((r) => (seen.has(r.unitId) ? false : (seen.add(r.unitId), true)))
      .map((r) => ({ unit_id: r.unitId, unit_code: r.unitCode, role: r.role }))
      .sort((a, b) => a.unit_code.localeCompare(b.unit_code));
  });
}

export function getMovePolicy(ctx: TenantContext): Promise<MovePolicyRecord> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx.select().from(movePolicy).where(eq(movePolicy.copropertyId, ctx.copropertyId));
    return toPolicyRecord(row ?? null);
  });
}

export function putMovePolicy(ctx: TenantContext, input: MovePolicyInput, now: Date): Promise<MovePolicyRecord> {
  return withTenantContext(ctx, async (tx) => {
    const values = {
      maxMovesPerDay: input.maxMovesPerDay,
      allowedStartMinute: input.allowedStartMinute,
      allowedEndMinute: input.allowedEndMinute,
      blackoutDates: input.blackoutDates,
      leadTimeDays: input.leadTimeDays,
      updatedBy: ctx.userId,
      updatedAt: now,
    };
    const [row] = await tx
      .insert(movePolicy)
      .values({ copropertyId: ctx.copropertyId, countryCode: await countryOf(tx, ctx.copropertyId), ...values })
      .onConflictDoUpdate({ target: movePolicy.copropertyId, set: values })
      .returning();
    return toPolicyRecord(row ?? null);
  });
}

function sameRequest(row: RequestRow, input: MoveRequestInput, plateHash: string | null): boolean {
  return (
    row.unitId === input.unitId &&
    row.direction === input.direction &&
    row.windowStart.getTime() === input.windowStart.getTime() &&
    row.windowEnd.getTime() === input.windowEnd.getTime() &&
    row.companyName === input.companyName &&
    row.vehiclePlateHash === plateHash
  );
}

export type CreateMoveResult = { record: MoveRequestRecord; replayed: boolean };

/**
 * Creates a move request. Under the policy-row lock: an existing client_event_id returns the stored request (replayed)
 * or conflicts when the payload differs; otherwise the unit must be held, the window must pass the policy, and the
 * quota count of the same local day is read and checked before insert. Same transaction: requested event.
 */
export function createMoveRequest(
  ctx: TenantContext,
  input: MoveRequestInput,
  plateHash: string | null,
  now: Date,
): Promise<StoreResult<CreateMoveResult>> {
  return withTenantContext(ctx, async (tx) => {
    const policy = await lockPolicy(tx, ctx);

    const [previous] = await tx
      .select()
      .from(moveRequest)
      .where(and(eq(moveRequest.copropertyId, ctx.copropertyId), eq(moveRequest.clientEventId, input.clientEventId)));
    if (previous) {
      // A key of another user, or a payload that differs, is a conflict. The stored request is not returned to the other user.
      if (previous.requestedBy !== ctx.userId || !sameRequest(previous, input, plateHash)) {
        return { ok: false, error: "client_event_conflict" } as const;
      }
      return { ok: true, value: { record: toRequestRecord(previous), replayed: true } } as const;
    }

    const held = await heldUnits(tx, ctx);
    const forUnit = held.filter((h) => h.unitId === input.unitId);
    if (held.length === 0) return { ok: false, error: "no_unit_held" } as const;
    if (forUnit.length === 0) return { ok: false, error: "unit_not_held" } as const;
    const eligible = forUnit.some((h) => unitRequestable(h.role, ctx.roles as readonly RoleId[]));
    if (!eligible) return { ok: false, error: "forbidden_role" } as const;

    const day = bogotaDayBounds(bogotaDay(input.windowStart));
    const [quota] = await tx
      .select({ n: count() })
      .from(moveRequest)
      .where(
        and(
          eq(moveRequest.copropertyId, ctx.copropertyId),
          inArray(moveRequest.status, [...MOVE_QUOTA_STATUSES]),
          sql`${moveRequest.windowStart} >= ${day.start}`,
          sql`${moveRequest.windowStart} < ${day.end}`,
        ),
      );

    const decision = decideMoveWindow({
      rules: rulesOf(policy),
      window: { windowStart: input.windowStart, windowEnd: input.windowEnd },
      now,
      activeOnDay: Number(quota?.n ?? 0),
    });
    if (!decision.ok) return { ok: false, error: decision.error } as const;

    const [row] = await tx
      .insert(moveRequest)
      .values({
        copropertyId: ctx.copropertyId,
        countryCode: policy.countryCode,
        unitId: input.unitId,
        direction: input.direction,
        status: "requested",
        windowStart: input.windowStart,
        windowEnd: input.windowEnd,
        companyName: input.companyName,
        vehiclePlateHash: plateHash,
        requestedBy: ctx.userId,
        clientEventId: input.clientEventId,
      })
      .returning();
    if (!row) throw new Error("insert returned no row");

    const streamId = `move_request:${row.id}`;
    await appendEvents(tx, {
      copropertyId: ctx.copropertyId,
      countryCode: policy.countryCode,
      streamId,
      expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
      events: [
        {
          type: MOVE_REQUESTED_EVENT,
          payload: { move_request_id: row.id, unit_id: input.unitId, direction: input.direction },
          actorUserId: ctx.userId,
        },
      ],
    });
    return { ok: true, value: { record: toRequestRecord(row), replayed: false } } as const;
  });
}

/**
 * Requests visible to the caller. Admin sees the whole coproperty (RLS). Anyone else sees only requests for units
 * where they hold an active membership.
 */
export function listMoveRequests(ctx: TenantContext, isAdmin: boolean): Promise<MoveRequestRecord[]> {
  return withTenantContext(ctx, async (tx) => {
    if (isAdmin) {
      const rows = await tx
        .select()
        .from(moveRequest)
        .where(eq(moveRequest.copropertyId, ctx.copropertyId))
        .orderBy(moveRequest.createdAt);
      return rows.map(toRequestRecord);
    }
    const units = [...new Set((await heldUnits(tx, ctx)).map((h) => h.unitId))];
    if (units.length === 0) return [];
    const rows = await tx
      .select()
      .from(moveRequest)
      .where(and(eq(moveRequest.copropertyId, ctx.copropertyId), inArray(moveRequest.unitId, units)))
      .orderBy(moveRequest.createdAt);
    return rows.map(toRequestRecord);
  });
}

export type DecisionResult = { record: MoveRequestRecord; gateToken: string | null };

/**
 * Approve, reject or cancel. The row is locked FOR UPDATE and the guard decides the transition. Approve generates the
 * gate token and stores only its hash; the clear token is returned once. Cancel is allowed to the admin or to the
 * requester; it emits no event (not in the M18 event list).
 */
export function transitionMoveRequest(
  ctx: TenantContext,
  id: string,
  to: "approved" | "rejected" | "cancelled",
  opts: { reason?: string | null },
  now: Date,
): Promise<StoreResult<DecisionResult>> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadRequest(tx, ctx.copropertyId, id, true);
    if (!row) return { ok: false, error: "move_not_found" } as const;
    const isAdmin = ctx.roles.includes(Role.ADMIN_PH);
    if (to === "cancelled" && row.requestedBy !== ctx.userId && !isAdmin) {
      return { ok: false, error: "forbidden_role" } as const;
    }
    if (!canTransitionMove(row.status as MoveStatus, to)) return { ok: false, error: "invalid_transition" } as const;

    let gateToken: string | null = null;
    const patch: Partial<typeof moveRequest.$inferInsert> = { status: to, decidedBy: ctx.userId, decidedAt: now };
    if (to === "approved") {
      const issued = newGateToken();
      gateToken = issued.token;
      patch.tokenHash = issued.tokenHash;
    }
    if (to === "rejected") patch.decisionReason = opts.reason ?? null;
    // A cancelled request must not keep a valid gate token hash.
    if (to === "cancelled") patch.tokenHash = null;

    const [updated] = await tx
      .update(moveRequest)
      .set(patch)
      .where(and(eq(moveRequest.copropertyId, ctx.copropertyId), eq(moveRequest.id, id)))
      .returning();
    if (!updated) return { ok: false, error: "move_not_found" } as const;

    if (to === "approved" || to === "rejected") {
      const streamId = `move_request:${id}`;
      const payload =
        to === "approved"
          ? { move_request_id: id, window_start: updated.windowStart.toISOString(), window_end: updated.windowEnd.toISOString() }
          : { move_request_id: id };
      await appendEvents(tx, {
        copropertyId: ctx.copropertyId,
        countryCode: updated.countryCode,
        streamId,
        expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
        events: [{ type: to === "approved" ? MOVE_APPROVED_EVENT : MOVE_REJECTED_EVENT, payload, actorUserId: ctx.userId }],
      });
    }
    return { ok: true, value: { record: toRequestRecord(updated), gateToken } } as const;
  });
}
