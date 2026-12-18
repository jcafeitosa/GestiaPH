// M7 RN-6/RN-7/RN-8 wiring against Postgres: blackout port enforced in create and confirm,
// on-behalf motivo + created audit event over HTTP, reminder emission deduped by stream, and
// GET /v1/units/mine for the resident booking screen. Runs only when TEST_DATABASE_URL is set.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { eventStore } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { InMemoryReservationBlackouts } from "./reservation-blackouts.ts";
import { linkResidentToUnit, unlinkResidentFixture } from "./resident-fixture.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import {
  createReservation,
  emitDueReservationReminders,
  listReservations,
  transitionReservation,
} from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const H = 3_600_000;
const D = 24 * H;

const ctxA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};

function windowAt(days: number, hours = 2) {
  const startsAt = new Date(Date.now() + days * D);
  return { startsAt, endsAt: new Date(startsAt.getTime() + hours * H) };
}

function inputFor(area_id: string, unit_id: string, w: { startsAt: Date; endsAt: Date }) {
  return {
    area_id,
    unit_id,
    starts_at: w.startsAt.toISOString(),
    ends_at: w.endsAt.toISOString(),
    guest_count: 2,
  };
}

describe.skipIf(!DB_TESTS)("M7 blackouts enforced in create and confirm (RN-7)", () => {
  beforeEach(resetOperationsFixtures);

  test("a blackout covering the window blocks creation with code blackout", async () => {
    const w = windowAt(10);
    const source = new InMemoryReservationBlackouts();
    source.add(DEV_COPROPERTY_A, {
      areaId: "area-bbq",
      startsAt: new Date(w.startsAt.getTime() - H),
      endsAt: new Date(w.startsAt.getTime() + H),
      source: "admin",
    });
    const r = await createReservation(ctxA, inputFor("area-bbq", SEED_UNITS["2001"], w), new Date(), { blackouts: source });
    expect(r).toEqual({ ok: false, code: "blackout" });
  });

  test("a blackout on another area or day does not block creation", async () => {
    const w = windowAt(10);
    const source = new InMemoryReservationBlackouts();
    const other = windowAt(20);
    source.add(DEV_COPROPERTY_A, { areaId: "area-salon", startsAt: other.startsAt, endsAt: other.endsAt });
    source.add(DEV_COPROPERTY_A, { areaId: "area-bbq", startsAt: other.startsAt, endsAt: other.endsAt });
    const r = await createReservation(ctxA, inputFor("area-bbq", SEED_UNITS["2001"], w), new Date(), { blackouts: source });
    expect(r.ok).toBe(true);
  });

  test("confirming inside a blackout is refused and the reservation stays pending", async () => {
    const w = windowAt(10);
    const created = await createReservation(ctxA, inputFor("area-salon", SEED_UNITS["2001"], w));
    if (!created.ok || created.reservation.status !== "pending") throw new Error("setup failed");
    const source = new InMemoryReservationBlackouts();
    source.add(DEV_COPROPERTY_A, { areaId: "area-salon", startsAt: w.startsAt, endsAt: w.endsAt, source: "work_order" });
    const r = await transitionReservation(ctxA, created.reservation.id, "confirmed", "admin", { blackouts: source });
    expect(r).toEqual({ ok: false, code: "blackout" });
    const [row] = (await listReservations(ctxA)).items.filter((x) => x.id === created.reservation.id);
    expect(row?.status).toBe("pending");
  });

  test("a blackout that ends exactly when the reservation starts still allows confirmation", async () => {
    const w = windowAt(10);
    const created = await createReservation(ctxA, inputFor("area-salon", SEED_UNITS["2001"], w));
    if (!created.ok) throw new Error("setup failed");
    const source = new InMemoryReservationBlackouts();
    source.add(DEV_COPROPERTY_A, { areaId: "area-salon", startsAt: new Date(w.startsAt.getTime() - 2 * H), endsAt: w.startsAt });
    const r = await transitionReservation(ctxA, created.reservation.id, "confirmed", "admin", { blackouts: source });
    expect(r.ok).toBe(true);
  });
});

describe.skipIf(!DB_TESTS)("M7 on-behalf booking, reminder producer and units/mine over HTTP", () => {
  const app = createApp();

  function call(method: string, path: string, user: string, body?: unknown): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": user, "x-coproperty-id": DEV_COPROPERTY_A });
    return Promise.resolve(
      app.handle(
        new Request("http://localhost" + path, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        }),
      ),
    );
  }

  beforeAll(async () => {
    await linkResidentToUnit(DEV_USER_ZETA, SEED_UNITS["2001"]);
  });

  beforeEach(async () => {
    await resetOperationsFixtures();
  });

  afterAll(async () => {
    await unlinkResidentFixture(DEV_USER_ZETA);
  });

  test("admin booking for a unit they do not hold requires motivo (400), then audits onBehalf in the created event", async () => {
    const w = windowAt(20, 2);
    const base = inputFor("area-salon", SEED_UNITS["2001"], w);
    const without = await call("POST", "/v1/reservations", DEV_USER_ALPHA, base);
    expect(without.status).toBe(400);
    expect(await without.json()).toMatchObject({ error: "motivo_required" });

    const withMotivo = await call("POST", "/v1/reservations", DEV_USER_ALPHA, {
      ...base,
      motivo: "  Reserva solicitada por el titular por teléfono  ",
    });
    expect(withMotivo.status).toBe(201);
    const created = ((await withMotivo.json()) as { reservation: { id: string; starts_at: string } }).reservation;

    const rows = (
      await ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.select().from(eventStore).where(eq(eventStore.streamId, "reservation:" + created.id)).orderBy(eventStore.streamVersion),
      )
    ).filter(
      (x) =>
        x.type === "reservation.booking.created.v1" &&
        (x.payload as { startsAt?: string }).startsAt === created.starts_at,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.actorUserId).toBe(DEV_USER_ALPHA);
    const payload = rows[0]?.payload as Record<string, unknown>;
    expect(payload.onBehalf).toBe(true);
    // #569 + CTO decision: the motivo stays in the tenant row; the event only says one exists
    // and never carries the free text (PII in the append-only store, #313).
    expect(payload.hasMotivo).toBe(true);
    expect(payload.motivo).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain("teléfono");
  });

  test("emitDueReservationReminders emits once per confirmed reservation due soon, then dedupes", async () => {
    const w = windowAt(2, 2);
    const created = await createReservation(ctxA, inputFor("area-bbq", SEED_UNITS["2001"], w));
    if (!created.ok || created.reservation.status !== "confirmed") throw new Error("setup failed");
    const dueAt = new Date(w.startsAt.getTime() - H);
    const first = await emitDueReservationReminders(ctxA, dueAt);
    expect(first).toEqual({ emitted: 1, reservationIds: [created.reservation.id] });
    const second = await emitDueReservationReminders(ctxA, dueAt);
    expect(second.emitted).toBe(0);
  });

  test("GET /v1/units/mine lists only the resident linked units and refuses non-residents", async () => {
    const asResident = await app.handle(
      new Request("http://localhost/v1/units/mine", {
        method: "GET",
        headers: { "x-dev-user-id": DEV_USER_ZETA, "x-coproperty-id": DEV_COPROPERTY_A },
      }),
    );
    expect(asResident.status).toBe(200);
    const body = (await asResident.json()) as { units: Array<{ id: string }> };
    expect(body.units.map((u) => u.id)).toEqual([SEED_UNITS["2001"]]);

    const asAdmin = await call("GET", "/v1/units/mine", DEV_USER_ALPHA);
    expect(asAdmin.status).toBe(403);
  });
});
