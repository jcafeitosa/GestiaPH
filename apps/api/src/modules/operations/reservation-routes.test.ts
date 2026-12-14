// HTTP tests for the M7 reservation routes that the lifecycle store tests do not reach: GET /v1/reservations/mine,
// and the role checks of POST approve, reject and cancel. Runs only when TEST_DATABASE_URL is set.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { eq } from "drizzle-orm";
import { reservation } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
  DEV_COPROPERTY_A,
} from "../../tenant/dev-store.ts";
import { linkResidentToUnit, unlinkResidentFixture } from "./resident-fixture.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

type Item = {
  id: string;
  unit_id: string;
  status: string;
  motivo?: string | null;
  motivo_purged_at?: string | null;
  motivo_retention_expires_at?: string;
};

describe.skipIf(!enabled)("M7 reservation routes over HTTP: mine, approve, reject, cancel", () => {
  const app = createApp();
  const asAdmin = { user: DEV_USER_ALPHA, copro: DEV_COPROPERTY_A };
  const asResident = { user: DEV_USER_ZETA, copro: DEV_COPROPERTY_A };
  const asStaffNoHolder = { user: DEV_USER_DELTA, copro: DEV_COPROPERTY_A };

  type Opts = { user?: string; copro?: string; body?: unknown };
  function call(method: string, path: string, opts: Opts = {}): Promise<Response> {
    const headers = new Headers();
    if (opts.user) headers.set("x-dev-user-id", opts.user);
    if (opts.copro) headers.set("x-coproperty-id", opts.copro);
    let body: string | undefined;
    if (opts.body !== undefined) {
      body = JSON.stringify(opts.body);
      headers.set("content-type", "application/json");
    }
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method, headers, body })));
  }

  // Creates a booking on unit 2001 (no seeded fixtures there) 20 days ahead, inside the RN-9 window.
  async function createReservationOnUnit2001(): Promise<Item> {
    const start = new Date(Date.now() + 20 * 24 * 3600_000);
    start.setUTCHours(10, 0, 0, 0);
    const end = new Date(start.getTime() + 2 * 3600_000);
    const res = await call("POST", "/v1/reservations", {
      ...asAdmin,
      body: {
        area_id: "area-salon",
        unit_id: SEED_UNITS["2001"],
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        guest_count: 4,
        // Admin booking for a unit they do not hold: RN-6 motivo.
        motivo: "Reserva creada por la administración",
      },
    });
    expect(res.status).toBe(201);
    return ((await res.json()) as { reservation: Item }).reservation;
  }

  // On-behalf booking on unit 1204 (ZETA holds it), with the RN-6 motivo the admin must state.
  async function createReservationOnUnit1204() {
    const start = new Date(Date.now() + 20 * 24 * 3600_000);
    start.setUTCHours(10, 0, 0, 0);
    const end = new Date(start.getTime() + 2 * 3600_000);
    const res = await call("POST", "/v1/reservations", {
      ...asAdmin,
      body: {
        area_id: "area-salon",
        unit_id: SEED_UNITS["1204"],
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        guest_count: 4,
        motivo: "Reserva creada por la administración para el titular",
      },
    });
    expect(res.status).toBe(201);
    return ((await res.json()) as { reservation: Item }).reservation;
  }

  /** Moves a reservation window into the past, as if it had already run. */
  async function endReservation(id: string) {
    const endsAt = new Date(Date.now() - 2 * 24 * 3600_000);
    const startsAt = new Date(endsAt.getTime() - 2 * 3600_000);
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.update(reservation).set({ startsAt, endsAt }).where(eq(reservation.id, id)),
    );
  }

  beforeAll(async () => {
    await linkResidentToUnit(DEV_USER_ZETA, SEED_UNITS["1204"]);
  });

  beforeEach(async () => {
    await resetOperationsFixtures();
  });

  afterAll(async () => {
    await unlinkResidentFixture(DEV_USER_ZETA);
  });

  async function listAsAdmin(): Promise<Item[]> {
    const res = await call("GET", "/v1/reservations", asAdmin);
    expect(res.status).toBe(200);
    return ((await res.json()) as { items: Item[] }).items;
  }

  describe("GET /v1/reservations/mine", () => {
    test("resident holder sees only the reservations of the unit they hold", async () => {
      const res = await call("GET", "/v1/reservations/mine", asResident);
      expect(res.status).toBe(200);
      const { items } = (await res.json()) as { items: Item[] };
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) expect(item.unit_id).toBe(SEED_UNITS["1204"]);
    });

    test("resident without any unit link gets an empty list", async () => {
      await unlinkResidentFixture(DEV_USER_ZETA);
      try {
        const res = await call("GET", "/v1/reservations/mine", asResident);
        expect(res.status).toBe(200);
        expect(((await res.json()) as { items: Item[] }).items).toEqual([]);
      } finally {
        await linkResidentToUnit(DEV_USER_ZETA, SEED_UNITS["1204"]);
      }
    });

    test("admin without the residente role is refused", async () => {
      const res = await call("GET", "/v1/reservations/mine", asAdmin);
      expect(res.status).toBe(403);
    });
  });

  describe("POST /v1/reservations/:id/approve and /reject", () => {
    test("resident is refused approve with 403", async () => {
      const [first] = await listAsAdmin();
      const res = await call("POST", `/v1/reservations/${first!.id}/approve`, asResident);
      expect(res.status).toBe(403);
    });

    test("resident is refused reject with 403", async () => {
      const [first] = await listAsAdmin();
      const res = await call("POST", `/v1/reservations/${first!.id}/reject`, asResident);
      expect(res.status).toBe(403);
    });

    test("porteria staff is refused approve with 403", async () => {
      const [first] = await listAsAdmin();
      const res = await call("POST", `/v1/reservations/${first!.id}/approve`, asStaffNoHolder);
      expect(res.status).toBe(403);
    });

    test("admin approves a pending reservation: pending becomes confirmed", async () => {
      const pending = await createReservationOnUnit2001();
      expect(pending.status).toBe("pending");
      const res = await call("POST", `/v1/reservations/${pending.id}/approve`, asAdmin);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { reservation: Item };
      expect(body.reservation.status).toBe("confirmed");
    });

    test("admin rejects a pending reservation: pending becomes rejected", async () => {
      const pending = await createReservationOnUnit2001();
      expect(pending.status).toBe("pending");
      const res = await call("POST", `/v1/reservations/${pending.id}/reject`, asAdmin);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { reservation: Item };
      expect(body.reservation.status).toBe("rejected");
    });

    test("admin rejecting an already confirmed reservation answers 409", async () => {
      const confirmed = (await listAsAdmin()).find((r) => r.status === "confirmed");
      expect(confirmed).toBeDefined();
      const res = await call("POST", `/v1/reservations/${confirmed!.id}/reject`, asAdmin);
      expect(res.status).toBe(409);
    });

    test("admin approving an already confirmed reservation answers 409, not 403", async () => {
      const confirmed = (await listAsAdmin()).find((r) => r.status === "confirmed");
      expect(confirmed).toBeDefined();
      const res = await call("POST", `/v1/reservations/${confirmed!.id}/approve`, asAdmin);
      expect(res.status).toBe(409);
    });
  });

  describe("POST /v1/reservations/:id/cancel", () => {
    test("holder cancels a reservation of their own unit", async () => {
      const own = (await listAsAdmin()).find((r) => r.unit_id === SEED_UNITS["1204"] && r.status === "confirmed");
      expect(own).toBeDefined();
      const res = await call("POST", `/v1/reservations/${own!.id}/cancel`, asResident);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { reservation: Item };
      expect(body.reservation.status).toBe("cancelled");
    });

    test("holder is refused cancel on a reservation of a unit they do not hold", async () => {
      const other = (await listAsAdmin()).find((r) => r.unit_id !== SEED_UNITS["1204"]);
      expect(other).toBeDefined();
      const res = await call("POST", `/v1/reservations/${other!.id}/cancel`, asResident);
      expect(res.status).toBe(403);
    });

    test("porteria staff without a unit is refused cancel with 403", async () => {
      const [first] = await listAsAdmin();
      const res = await call("POST", `/v1/reservations/${first!.id}/cancel`, asStaffNoHolder);
      expect(res.status).toBe(403);
    });

    test("admin cancels any reservation of the coproperty", async () => {
      const other = (await listAsAdmin()).find((r) => r.unit_id !== SEED_UNITS["1204"] && r.status === "confirmed");
      expect(other).toBeDefined();
      const res = await call("POST", `/v1/reservations/${other!.id}/cancel`, asAdmin);
      expect(res.status).toBe(200);
    });

    test("unknown reservation id answers 404 for admin", async () => {
      const res = await call("POST", "/v1/reservations/00000000-0000-4000-8000-00000000ffff/cancel", asAdmin);
      expect(res.status).toBe(404);
    });
  });

  describe("Q-5/#868: motivo access and titular suppression (Ley 1581)", () => {
    test("titular sees the motivo of their own unit in mine; the wide list omits it", async () => {
      const created = await createReservationOnUnit1204();
      const mine = await call("GET", "/v1/reservations/mine", asResident);
      expect(mine.status).toBe(200);
      const mineItems = ((await mine.json()) as { items: Item[] }).items;
      const own = mineItems.find((r) => r.id === created.id);
      expect(own?.motivo).toBe("Reserva creada por la administración para el titular");
      expect(own?.motivo_retention_expires_at).toBeDefined();
      const wide = (await listAsAdmin()).find((r) => r.id === created.id);
      expect(wide?.motivo).toBeUndefined();
    });

    test("suppression of a reservation that has not ended answers 409", async () => {
      const created = await createReservationOnUnit1204();
      const res = await call("DELETE", `/v1/reservations/${created.id}/motivo`, asAdmin);
      expect(res.status).toBe(409);
      expect(((await res.json()) as { error: string }).error).toBe("reservation_not_ended");
    });

    test("holder suppresses the motivo after the reservation ended; a retry is idempotent", async () => {
      const created = await createReservationOnUnit1204();
      await endReservation(created.id);
      const res = await call("DELETE", `/v1/reservations/${created.id}/motivo`, asResident);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { erased: boolean; already_purged: boolean };
      expect(body.erased).toBe(true);
      expect(body.already_purged).toBe(false);
      const mine = await call("GET", "/v1/reservations/mine", asResident);
      const mineItems = ((await mine.json()) as { items: Item[] }).items;
      const own = mineItems.find((r) => r.id === created.id);
      expect(own?.motivo).toBeNull();
      expect(own?.motivo_purged_at).not.toBeNull();
      const retry = await call("DELETE", `/v1/reservations/${created.id}/motivo`, asResident);
      expect(retry.status).toBe(200);
      expect(((await retry.json()) as { already_purged: boolean }).already_purged).toBe(true);
    });

    test("holder asking for a unit they do not hold gets 404, porteria gets 403", async () => {
      const other = await createReservationOnUnit2001();
      await endReservation(other.id);
      const asOtherHolder = await call("DELETE", `/v1/reservations/${other.id}/motivo`, asResident);
      expect(asOtherHolder.status).toBe(404);
      const asPorteria = await call("DELETE", `/v1/reservations/${other.id}/motivo`, asStaffNoHolder);
      expect(asPorteria.status).toBe(403);
    });
  });
});
