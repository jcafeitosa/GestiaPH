// M7 RN-7/RN-8/RN-6 against Postgres and HTTP (issues #568, #569, #570): the Drizzle blackout
// adapter blocks create and confirm, the admin blackout routes are tenant scoped, the on-behalf
// motivo is persisted while the event only flags it, and the reminder producer is idempotent
// under concurrency. Runs only when TEST_DATABASE_URL is set.
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { commonArea, eventStore, reservation, reservationBlackout } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import { linkResidentToUnit, unlinkResidentFixture } from "./resident-fixture.ts";
import {
  createReservation,
  createReservationBlackout,
  emitDueReservationReminders,
  listReservationBlackouts,
  removeReservationBlackout,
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
const ctxB: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_B,
  roles: [Role.ADMIN_PH],
};

function windowAt(days: number, hours = 2) {
  const startsAt = new Date(Date.now() + days * D);
  return { startsAt, endsAt: new Date(startsAt.getTime() + hours * H) };
}

describe.skipIf(!DB_TESTS)("M7 blackout storage and admin routes (RN-7, #568)", () => {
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

  beforeEach(resetOperationsFixtures);

  test("admin creates, lists and removes a blackout through the routes", async () => {
    const w = windowAt(15);
    const created = await call("POST", "/v1/common-areas/area-bbq/blackouts", DEV_USER_ALPHA, {
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
      reason: "Mantenimiento preventivo",
    });
    expect(created.status).toBe(201);
    const blackout = ((await created.json()) as { blackout: { id: string; reason: string | null; source: string } }).blackout;
    expect(blackout.reason).toBe("Mantenimiento preventivo");
    expect(blackout.source).toBe("admin");

    const listed = await call("GET", "/v1/common-areas/area-bbq/blackouts", DEV_USER_ALPHA);
    expect(listed.status).toBe(200);
    const items = ((await listed.json()) as { items: Array<{ id: string }> }).items;
    expect(items.map((b) => b.id)).toContain(blackout.id);

    const removed = await call("DELETE", `/v1/common-areas/area-bbq/blackouts/${blackout.id}`, DEV_USER_ALPHA);
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({ removed: true });
    const after = await call("GET", "/v1/common-areas/area-bbq/blackouts", DEV_USER_ALPHA);
    expect(((await after.json()) as { items: unknown[] }).items).toEqual([]);
  });

  test("a resident cannot create, list or remove blackouts", async () => {
    const w = windowAt(15);
    expect((await call("GET", "/v1/common-areas/area-bbq/blackouts", DEV_USER_ZETA)).status).toBe(403);
    expect(
      (
        await call("POST", "/v1/common-areas/area-bbq/blackouts", DEV_USER_ZETA, {
          starts_at: w.startsAt.toISOString(),
          ends_at: w.endsAt.toISOString(),
        })
      ).status,
    ).toBe(403);
    expect((await call("DELETE", "/v1/common-areas/area-bbq/blackouts/whatever", DEV_USER_ZETA)).status).toBe(403);
  });

  test("invalid range is 400, unknown area is 404 and an overlap is 409", async () => {
    const w = windowAt(16);
    const bad = await call("POST", "/v1/common-areas/area-bbq/blackouts", DEV_USER_ALPHA, {
      starts_at: w.endsAt.toISOString(),
      ends_at: w.startsAt.toISOString(),
    });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "invalid_range" });

    const unknown = await call("POST", "/v1/common-areas/area-unknown/blackouts", DEV_USER_ALPHA, {
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toMatchObject({ error: "unknown_area" });

    expect((await call("POST", "/v1/common-areas/area-bbq/blackouts", DEV_USER_ALPHA, {
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    })).status).toBe(201);
    const overlap = await call("POST", "/v1/common-areas/area-bbq/blackouts", DEV_USER_ALPHA, {
      starts_at: new Date(w.startsAt.getTime() + H).toISOString(),
      ends_at: new Date(w.endsAt.getTime() + H).toISOString(),
    });
    expect(overlap.status).toBe(409);
    expect(await overlap.json()).toMatchObject({ error: "blackout_overlap" });
  });

  test("the stored blackout blocks reservation creation and confirmation (real adapter)", async () => {
    const createWindow = windowAt(12);
    const created = await createReservationBlackout(ctxA, "area-bbq", {
      starts_at: createWindow.startsAt.toISOString(),
      ends_at: createWindow.endsAt.toISOString(),
    });
    expect(created.ok).toBe(true);
    const blocked = await createReservation(ctxA, {
      area_id: "area-bbq",
      unit_id: SEED_UNITS["2001"],
      starts_at: createWindow.startsAt.toISOString(),
      ends_at: createWindow.endsAt.toISOString(),
      guest_count: 2,
    });
    expect(blocked).toEqual({ ok: false, code: "blackout" });

    const pendingWindow = windowAt(10);
    const pending = await createReservation(ctxA, {
      area_id: "area-salon",
      unit_id: SEED_UNITS["2001"],
      starts_at: pendingWindow.startsAt.toISOString(),
      ends_at: pendingWindow.endsAt.toISOString(),
      guest_count: 5,
    });
    if (!pending.ok) throw new Error("setup failed");
    expect(
      (
        await createReservationBlackout(ctxA, "area-salon", {
          starts_at: pendingWindow.startsAt.toISOString(),
          ends_at: pendingWindow.endsAt.toISOString(),
        })
      ).ok,
    ).toBe(true);
    expect(await transitionReservation(ctxA, pending.reservation.id, "confirmed", "admin")).toEqual({
      ok: false,
      code: "blackout",
    });
  });

  test("blackouts of another coproperty are invisible and cannot be removed", async () => {
    const areaB = "area-blackout-b";
    const bWindow = windowAt(18);
    let blackoutB = "";
    try {
      blackoutB = await ownerTx(DEV_COPROPERTY_B, async (tx) => {
        await tx.insert(commonArea).values({ id: areaB, copropertyId: DEV_COPROPERTY_B, name: "Zona B", maxOccupancy: 5, approvalMode: "auto" });
        const [row] = await tx
          .insert(reservationBlackout)
          .values({
            copropertyId: DEV_COPROPERTY_B,
            countryCode: "CO",
            areaId: areaB,
            startsAt: bWindow.startsAt,
            endsAt: bWindow.endsAt,
            reason: "Solo B",
            source: "admin",
          })
          .returning();
        return row!.id;
      });
      expect((await listReservationBlackouts(ctxA, areaB)).some((b) => b.id === blackoutB)).toBe(false);
      expect(await removeReservationBlackout(ctxA, areaB, blackoutB)).toEqual({ ok: false, code: "not_found" });
      expect((await listReservationBlackouts(ctxB, areaB)).map((b) => b.id)).toContain(blackoutB);
      // RLS itself (the reason reservation_blackout is allow-listed in cross-tenant-rls.test.ts): an
      // unfiltered read under tenant A sees none of B's rows, a write carrying B's coproperty_id is
      // refused by WITH CHECK, and a raw delete removes nothing.
      const rawSeen = await withTenantContext(ctxA, (tx) =>
        tx.select({ id: reservationBlackout.id }).from(reservationBlackout),
      );
      expect(rawSeen.map((r) => r.id)).not.toContain(blackoutB);
      // Drizzle wraps the Postgres error, so the RLS message lives in cause.
      const denied = await withTenantContext(ctxA, (tx) =>
        tx.insert(reservationBlackout).values({
          copropertyId: DEV_COPROPERTY_B,
          countryCode: "CO",
          areaId: areaB,
          startsAt: bWindow.startsAt,
          endsAt: bWindow.endsAt,
        }),
      ).catch((err: unknown) => err);
      expect(denied).toBeInstanceOf(Error);
      expect(String((denied as Error & { cause?: unknown }).cause ?? denied)).toContain("row-level security");
      const rawDeleted = await withTenantContext(ctxA, (tx) =>
        tx.delete(reservationBlackout).where(eq(reservationBlackout.id, blackoutB)).returning({ id: reservationBlackout.id }),
      );
      expect(rawDeleted).toEqual([]);
    } finally {
      await ownerTx(DEV_COPROPERTY_B, async (tx) => {
        await tx.delete(reservationBlackout).where(eq(reservationBlackout.copropertyId, DEV_COPROPERTY_B));
        await tx.delete(commonArea).where(eq(commonArea.copropertyId, DEV_COPROPERTY_B));
      });
    }
  });
});

describe.skipIf(!DB_TESTS)("M7 on-behalf motivo persisted, event flags it (RN-6, #569)", () => {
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

  beforeEach(resetOperationsFixtures);

  test("the motivo of an on-behalf booking stays on the row; the created event only flags it", async () => {
    const w = windowAt(20);
    const motivo = "  Reserva pedida por el titular por teléfono  ";
    const res = await call("POST", "/v1/reservations", DEV_USER_ALPHA, {
      area_id: "area-salon",
      unit_id: SEED_UNITS["2001"],
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
      guest_count: 2,
      motivo,
    });
    expect(res.status).toBe(201);
    const created = ((await res.json()) as { reservation: { id: string; starts_at: string } }).reservation;

    const stored = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(reservation).where(eq(reservation.id, created.id)),
    );
    expect(stored[0]?.motivo).toBe(motivo.trim());

    const events = (
      await ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.select().from(eventStore).where(eq(eventStore.streamId, "reservation:" + created.id)).orderBy(eventStore.streamVersion),
      )
    ).filter((e) => e.type === "reservation.booking.created.v1" && (e.payload as { startsAt?: string }).startsAt === created.starts_at);
    expect(events).toHaveLength(1);
    const payload = events[0]?.payload as Record<string, unknown>;
    expect(payload.onBehalf).toBe(true);
    // CTO decision: no free text in the append-only event store (#313); the event flags it only.
    expect(payload.hasMotivo).toBe(true);
    expect(payload.motivo).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain("teléfono");
  });

  test("without on-behalf there is no motivo: the row and the event carry none", async () => {
    await linkResidentToUnit(DEV_USER_ZETA, SEED_UNITS["2001"]);
    try {
      const w = windowAt(21);
      const res = await call("POST", "/v1/reservations", DEV_USER_ZETA, {
        area_id: "area-bbq",
        unit_id: SEED_UNITS["2001"],
        starts_at: w.startsAt.toISOString(),
        ends_at: w.endsAt.toISOString(),
        guest_count: 2,
        motivo: "ignored for own booking",
      });
      expect(res.status).toBe(201);
      const created = ((await res.json()) as { reservation: { id: string; starts_at: string } }).reservation;
      const stored = await ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.select().from(reservation).where(eq(reservation.id, created.id)),
      );
      expect(stored[0]?.motivo).toBeNull();
      const events = (
        await ownerTx(DEV_COPROPERTY_A, (tx) =>
          tx.select().from(eventStore).where(eq(eventStore.streamId, "reservation:" + created.id)).orderBy(eventStore.streamVersion),
        )
      ).filter(
        (e) =>
          e.type === "reservation.booking.created.v1" &&
          (e.payload as { startsAt?: string }).startsAt === created.starts_at,
      );
      expect(events).toHaveLength(1);
      const payload = events[0]?.payload as Record<string, unknown>;
      expect(payload.onBehalf).toBe(false);
      expect(payload.hasMotivo).toBe(false);
      expect(payload.motivo).toBeUndefined();
    } finally {
      await unlinkResidentFixture(DEV_USER_ZETA);
    }
  });
});

describe.skipIf(!DB_TESTS)("M7 reminder scheduler entry point (RN-8, #570)", () => {
  const app = createApp();

  function call(method: string, path: string, user: string): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": user, "x-coproperty-id": DEV_COPROPERTY_A });
    return Promise.resolve(app.handle(new Request("http://localhost" + path, { method, headers })));
  }

  beforeEach(resetOperationsFixtures);
  afterAll(resetOperationsFixtures);

  test("emits one reminder for a confirmed reservation due soon, then dedupes; residents are refused", async () => {
    const reservationId = "res-" + randomUUID();
    const startsAt = new Date(Date.now() + 2 * H);
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(reservation).values({
        id: reservationId,
        copropertyId: DEV_COPROPERTY_A,
        areaId: "area-bbq",
        unitId: SEED_UNITS["2001"],
        bookedByUserId: DEV_USER_ALPHA,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 2 * H),
        guestCount: 2,
        status: "confirmed",
      }),
    );

    expect((await call("POST", "/v1/reservations/reminders", DEV_USER_ZETA)).status).toBe(403);

    const first = await call("POST", "/v1/reservations/reminders", DEV_USER_ALPHA);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ emitted: 1, reservationIds: [reservationId] });
    const second = await call("POST", "/v1/reservations/reminders", DEV_USER_ALPHA);
    expect(await second.json()).toEqual({ emitted: 0, reservationIds: [] });
  });

  test("two concurrent runs emit the reminder once: the stream claim serialises them", async () => {
    const reservationId = "res-" + randomUUID();
    const startsAt = new Date(Date.now() + 2 * H);
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(reservation).values({
        id: reservationId,
        copropertyId: DEV_COPROPERTY_A,
        areaId: "area-bbq",
        unitId: SEED_UNITS["2001"],
        bookedByUserId: DEV_USER_ALPHA,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 2 * H),
        guestCount: 2,
        status: "confirmed",
      }),
    );

    const now = new Date();
    const [a, b] = await Promise.all([
      emitDueReservationReminders(ctxA, now),
      emitDueReservationReminders(ctxA, now),
    ]);
    // One run claims the stream and emits; the other waits on the row lock of the reservation, then dedupes.
    expect([a.emitted, b.emitted].sort()).toEqual([0, 1]);
    const reminders = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select({ eventId: eventStore.eventId })
        .from(eventStore)
        .where(
          and(
            eq(eventStore.streamId, "reservation:" + reservationId),
            eq(eventStore.type, "reservation.booking.reminder_due.v1"),
          ),
        ),
    );
    expect(reminders).toHaveLength(1);
  });
});
