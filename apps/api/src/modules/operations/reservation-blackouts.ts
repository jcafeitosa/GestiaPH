// RN-7 blackout source port (US-6 / T-11). M7 consumes blackout windows through this port and
// decides with checkBlackout (reservation-policy.ts); where the windows come from is the adapter.
//
// SCHEMA-GAP: there is no blackout table yet (no migration may be added from this front). The
// planned storage is blackout (id, coproperty_id, country_code, area_id, starts_at, ends_at,
// reason, source) plus POST /v1/common-areas/:id/blackouts (spec M7 section 5/6). Until that
// migration lands, the default adapter is the process-local in-memory one below: it starts empty,
// so create/confirm are checked against zero blackouts and nothing is blocked spuriously, and
// tests or a future DB adapter can be injected through the store options. M11 open work orders
// also export blackout intervals (work-order-policy blackoutsForArea); addWorkOrderBlackouts is
// the seam for that feed once work orders carry an area and a window.
import type { Window } from "./reservation-policy.ts";
import { blackoutsForArea, type WorkOrderWindow } from "./work-order-policy.ts";

export type BlackoutWindow = Window & {
  areaId: string;
  reason?: string;
  source?: "admin" | "work_order";
};

/** Port: every blackout window that can block reservations of one area in one coproperty. */
export interface ReservationBlackoutSource {
  listForArea(copropertyId: string, areaId: string, now: Date): Promise<readonly Window[]>;
}

/**
 * Process-local fake adapter (see SCHEMA-GAP above). Windows are scoped by coproperty and area;
 * expired windows (ended at or before now) never block. Not shared across processes and lost on
 * restart: it only proves the create/confirm check is wired, it is not the planned storage.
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

/** Default source wired into the reservation store until the blackout table exists (SCHEMA-GAP). */
export const reservationBlackoutSource: ReservationBlackoutSource = new InMemoryReservationBlackouts();
