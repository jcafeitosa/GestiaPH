// M7 RN-7 blackout source (US-6 / T-11, issue #568). M7 consumes blackout windows through this
// port and decides with checkBlackout (reservation-policy.ts); where the windows come from is the
// adapter. Storage is reservation_blackout (migration 0130, spec M7 §5): admin maintenance blocks
// written by POST /v1/common-areas/:id/blackouts, and source 'work_order' rows mirrored from M11
// work orders by syncWorkOrderBlackout below (#867, migration 0139): the store calls it in the
// same tenant transaction as every work-task creation and change, so an open order blocks its
// area and a done order stops blocking, with no row left behind.
//
// The Drizzle adapter runs inside the tenant transaction of the reservation store, so RLS applies
// to the read exactly as it does to the reservation write. The in-memory adapter stays for unit
// tests and for callers that inject a source through ReservationStoreOptions.
import { and, eq, gt, sql } from "drizzle-orm";
import { commonArea, reservationBlackout } from "../../db/schema.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import type { DbTx } from "../../tenant/rls.ts";
import type { Window } from "./reservation-policy.ts";
import { blackoutsForArea, openWorkOrderBlackout, type WorkOrderWindow } from "./work-order-policy.ts";

export type BlackoutWindow = Window & {
  areaId: string;
  reason?: string;
  source?: "admin" | "work_order";
  workTaskId?: string;
};

/**
 * Port: every blackout window that can block reservations of one area in one coproperty.
 * `tx` is the tenant transaction the store already holds; the in-memory adapter ignores it.
 */
export interface ReservationBlackoutSource {
  listForArea(copropertyId: string, areaId: string, now: Date, tx?: DbTx): Promise<readonly Window[]>;
}

/**
 * Process-local adapter for unit tests. Windows are scoped by coproperty and area; expired
 * windows (ended at or before now) never block. Not shared across processes and lost on restart.
 */
export class InMemoryReservationBlackouts implements ReservationBlackoutSource {
  readonly #windows = new Map<string, BlackoutWindow[]>();

  #key(copropertyId: string, areaId: string): string {
    return copropertyId + "|" + areaId;
  }

  add(copropertyId: string, window: BlackoutWindow): void {
    const key = this.#key(copropertyId, window.areaId);
    const list = this.#windows.get(key) ?? [];
    list.push(window);
    this.#windows.set(key, list);
  }

  /** Seeds the windows exported by open M11 work orders for one area (blackoutsForArea, D-12). */
  addWorkOrderBlackouts(copropertyId: string, orders: readonly WorkOrderWindow[], areaId: string, now: Date): void {
    for (const w of blackoutsForArea(orders, areaId, now)) {
      this.add(copropertyId, { ...w, areaId, source: "work_order" });
    }
  }

  listForArea(copropertyId: string, areaId: string, now: Date): Promise<readonly BlackoutWindow[]> {
    const list = this.#windows.get(this.#key(copropertyId, areaId)) ?? [];
    return Promise.resolve(list.filter((w) => w.endsAt.getTime() > now.getTime()));
  }
}

/**
 * Production adapter: blackout windows of one area read through the tenant transaction. A window
 * that already ended never blocks again; both sources (admin, work_order) share the table.
 */
export class DrizzleReservationBlackouts implements ReservationBlackoutSource {
  async listForArea(copropertyId: string, areaId: string, now: Date, tx?: DbTx): Promise<readonly Window[]> {
    if (!tx) throw new Error("DrizzleReservationBlackouts.listForArea requires the tenant transaction");
    return tx
      .select({ startsAt: reservationBlackout.startsAt, endsAt: reservationBlackout.endsAt })
      .from(reservationBlackout)
      .where(
        and(
          eq(reservationBlackout.copropertyId, copropertyId),
          eq(reservationBlackout.areaId, areaId),
          gt(reservationBlackout.endsAt, now),
        ),
      );
  }
}

/** Default source wired into the reservation store: the tenant table (migration 0130). */
export const reservationBlackoutSource: ReservationBlackoutSource = new DrizzleReservationBlackouts();

/** A work task as the blackout sync reads it: identity, title (for the reason) and the D-12 window. */
export type WorkOrderBlackoutTask = WorkOrderWindow & { id: string; title: string };

function workOrderBlackoutReason(title: string): string {
  const base = title.trim() ? `Mantenimiento: ${title.trim()}` : "Mantenimiento";
  // reason CHECK is 1..500 chars; slice by code points so a surrogate pair is never split.
  return [...base].slice(0, 500).join("");
}

/**
 * #867: makes reservation_blackout hold exactly the row an M11 work order contributes (D-12):
 * one source='work_order' row linked by work_task_id while the order is open with an area and a
 * window, none otherwise (done, unscheduled or expired). Runs inside the caller's tenant
 * transaction, so the task change and its blackout commit or roll back together; the advisory
 * lock serialises concurrent syncs of the same task. The app role has no UPDATE on the table
 * (migration 0130 grants), so resync is delete-then-insert; the partial unique index on
 * work_task_id is the backstop against a duplicate. Returns true when a blackout row stands.
 */
export async function syncWorkOrderBlackout(
  tx: DbTx,
  input: { copropertyId: string; userId: string; task: WorkOrderBlackoutTask; now?: Date },
) {
  const { copropertyId, userId, task } = input;
  const now = input.now ?? new Date();
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`work-order-blackout:${copropertyId}:${task.id}`}, 0))`,
  );
  await tx.delete(reservationBlackout).where(
    and(
      eq(reservationBlackout.copropertyId, copropertyId),
      eq(reservationBlackout.source, "work_order"),
      eq(reservationBlackout.workTaskId, task.id),
    ),
  );
  const win = openWorkOrderBlackout(task, now);
  if (!win) return false;
  const [area] = await tx
    .select({ id: commonArea.id })
    .from(commonArea)
    .where(and(eq(commonArea.copropertyId, copropertyId), eq(commonArea.id, win.areaId)));
  if (!area) return false;
  const countryCode = await copropertyCountryCode(tx, copropertyId);
  await tx.insert(reservationBlackout).values({
    copropertyId,
    countryCode,
    areaId: win.areaId,
    startsAt: win.startsAt,
    endsAt: win.endsAt,
    reason: workOrderBlackoutReason(task.title),
    source: "work_order",
    createdByUserId: userId,
    workTaskId: task.id,
  });
  return true;
}
