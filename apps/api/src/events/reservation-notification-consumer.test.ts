// M6 reservation push consumer (RN-6/RN-8): confirmation and reminder go to the booker plus the
// unit holders, an on-behalf creation goes only to the titular, a plain creation sends nothing,
// and the claim + contact-window rules match the notice consumer (at-least-once safe).
import { describe, expect, test } from "bun:test";
import { ContactWindowClosedError, type NotificationDeps, type SubscriptionRow } from "./notification-consumer.ts";
import { onReservationEvent } from "./reservation-notification-consumer.ts";
import type { OutboxEvent } from "./outbox-relay.ts";

const CO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const RES = "11111111-1111-4111-8111-111111111111";
const UNIT = "22222222-2222-4222-8222-222222222222";
// Monday 2026-12-14 10:00 Bogota = 15:00 UTC, inside the contact window.
const IN_WINDOW = new Date("2026-12-14T15:00:00Z");
// Sunday 2026-12-13 10:00 Bogota: outside the window.
const SUNDAY = new Date("2026-12-13T15:00:00Z");

function ev(type: string, payload: Record<string, unknown>, copropertyId = CO_A): OutboxEvent {
  return {
    seq: 1n, eventId: "33333333-3333-4333-8333-333333333333", copropertyId, countryCode: "CO",
    streamId: "reservation:" + RES, streamVersion: 1, type, payload,
    occurredAt: IN_WINDOW, correlationId: null,
  };
}

const booked = {
  reservationId: RES, commonAreaId: UNIT, unitId: UNIT, bookerUserId: "booker-1",
  startsAt: IN_WINDOW.toISOString(), endsAt: IN_WINDOW.toISOString(), maxOccupancy: 10,
};

function deps(overrides: Partial<NotificationDeps> = {}) {
  const calls: Array<[string, ...unknown[]]> = [];
  const sent: Array<{ userId: string; title: string }> = [];
  const base: NotificationDeps = {
    provider: {
      name: "web-push" as const,
      send: async (sub: SubscriptionRow, message: { title: string }) => {
        sent.push({ userId: sub.userId, title: message.title });
        return { delivered: true, gone: false };
      },
    } as unknown as NotificationDeps["provider"],
    now: () => IN_WINDOW,
    claim: async (co, consumer) => { calls.push(["claim", co, consumer]); return true; },
    ensureNotificationRequest: async () => ({ id: "req-not-used", created: true }),
    recordDeliveryAttempts: async () => 0,
    optedOutUsers: async () => new Set(),
    loadAnnouncement: async () => null,
    usersWithRoles: async () => [],
    usersOfUnit: async (co, unit) => { calls.push(["usersOfUnit", co, unit]); return ["holder-1", "booker-1"]; },
    subscriptionsOf: async (co, users) => {
      calls.push(["subscriptionsOf", co, users]);
      return users.map((userId) => ({ id: "sub-" + userId, userId, endpoint: "https://push.example/x", p256dh: "k", auth: "a" }));
    },
    deleteSubscription: async () => {},
    log: () => {},
    ...overrides,
  };
  return { deps: base, calls, sent };
}

describe("reservation push consumer (M6)", () => {
  test("confirmation goes to booker and holders, deduplicated, scoped to the event tenant", async () => {
    const { deps: d, calls, sent } = deps();
    await onReservationEvent(ev("reservation.booking.confirmed.v1", booked, CO_B), d);
    expect(sent.map((s) => s.title)).toEqual(["Reserva confirmada", "Reserva confirmada"]);
    expect(sent.map((s) => s.userId).sort()).toEqual(["booker-1", "holder-1"]);
    for (const [, co] of calls) expect(co).toBe(CO_B);
  });

  test("reminder_due sends the recordatorio to the same recipients", async () => {
    const { deps: d, sent } = deps();
    await onReservationEvent(ev("reservation.booking.reminder_due.v1", booked), d);
    expect(sent.map((s) => s.title)).toEqual(["Recordatorio de tu reserva", "Recordatorio de tu reserva"]);
  });

  test("cancelled sends the cancellation notice to booker and holders", async () => {
    const { deps: d, sent } = deps();
    await onReservationEvent(ev("reservation.booking.cancelled.v1", booked), d);
    expect(sent.map((s) => s.title)).toEqual(["Reserva cancelada", "Reserva cancelada"]);
  });

  test("on-behalf creation notifies only the titular, never the admin booker", async () => {
    const { deps: d, sent } = deps({ usersOfUnit: async () => ["holder-1", "admin-9"] });
    await onReservationEvent(
      ev("reservation.booking.created.v1", { ...booked, bookerUserId: "admin-9", onBehalf: true }),
      d,
    );
    expect(sent).toHaveLength(1);
    expect(sent[0]?.userId).toBe("holder-1");
    expect(sent[0]?.title).toBe("Reserva en tu unidad");
  });

  test("an own creation (onBehalf absent or false) sends nothing and does not claim unit holders", async () => {
    const { deps: d, calls, sent } = deps();
    await onReservationEvent(ev("reservation.booking.created.v1", booked), d);
    await onReservationEvent(ev("reservation.booking.created.v1", { ...booked, onBehalf: false }), d);
    expect(sent).toEqual([]);
    expect(calls.some(([name]) => name === "claim")).toBe(false);
  });

  test("outside the contact window it throws before claiming, so the relay retries later", async () => {
    const { deps: d, calls } = deps({ now: () => SUNDAY });
    await expect(onReservationEvent(ev("reservation.booking.confirmed.v1", booked), d))
      .rejects.toBeInstanceOf(ContactWindowClosedError);
    expect(calls.some(([name]) => name === "claim")).toBe(false);
  });

  test("already processed event sends nothing (idempotent under at-least-once)", async () => {
    const { deps: d, sent } = deps({ claim: async () => false });
    await onReservationEvent(ev("reservation.booking.confirmed.v1", booked), d);
    expect(sent).toHaveLength(0);
  });

  test("a payload without unitId is ignored without claiming", async () => {
    const { deps: d, calls, sent } = deps();
    await onReservationEvent(ev("reservation.booking.confirmed.v1", { ...booked, unitId: null }), d);
    expect(sent).toEqual([]);
    expect(calls).toEqual([]);
  });
});
