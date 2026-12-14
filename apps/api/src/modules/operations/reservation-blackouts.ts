// M7 RN-7 blackout source (US-6 / T-11, issue #568). M7 consumes blackout windows through this
// port and decides with checkBlackout (reservation-policy.ts); where the windows come from is the
// adapter. Storage is reservation_blackout (migration 0130, spec M7 §5): admin maintenance blocks
// written by POST /v1/common-areas/:id/blackouts, and -- since #867/migration 0141 -- the
// source='work_order' rows an open M11 order with an area window writes on create/activate and
// drops on conclude (operations/store.ts syncWorkOrderBlackout). The in-memory seam below stays
// for unit tests.
//
// The Drizzle adapter runs inside the tenant transaction of the reservation store, so RLS applies
// to the read exactly as it does to the reservation write. The in-memory adapter stays for unit
// tests and for callers that inject a source through ReservationStoreOptions.
import { and, eq, gt } from "drizzle-orm";
import { reservationBlackout } from "../../db/schema.ts";
import type { DbTx } from "../../tenant/rls.ts";
import type { Window } from "./reservation-policy.ts";
import { blackoutsForArea, type WorkOrderWindow } from "./work-order-policy.ts";

export type BlackoutWindow = Window & {
  areaId: string;
  reason?: string;
  source?: "admin" | "work_order";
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
