// M6/M74 reservation notices (RN-6/RN-8, US-5/US-7): reservation domain events -> Web Push.
// Producer side lives in operations/store.ts (created/confirmed/cancelled in the mutation
// transaction, reminder_due from emitDueReservationReminders). This consumer only transports:
// recipients come from the payload booker and the unit memberships, the push body is generic
// es-CO with no reservation detail (lock-screen privacy, same rule as notification-consumer),
// and idempotency comes from processed_event (claim before send, like the notice consumer).
// The wifi consumer (wifi/event-handlers.ts) keeps its own handlers for the same events.
import { evaluateOutboundContact } from "../comms/contact-window.ts";
import { ContactWindowClosedError, type NotificationDeps } from "./notification-consumer.ts";
import type { HandlerRegistry, OutboxEvent } from "./outbox-relay.ts";

export const RESERVATION_PUSH_CONSUMER = "m74.push.reservation";

export const RESERVATION_CREATED = "reservation.booking.created.v1";
export const RESERVATION_CONFIRMED_PUSH = "reservation.booking.confirmed.v1";
export const RESERVATION_CANCELLED_PUSH = "reservation.booking.cancelled.v1";
export const RESERVATION_REMINDER_DUE = "reservation.booking.reminder_due.v1";

type ReservationNoticeKind = "created_on_behalf" | "confirmed" | "cancelled" | "reminder_due";

const NOTICE_COPY: Record<ReservationNoticeKind, { title: string; body: string }> = {
  created_on_behalf: {
    title: "Reserva en tu unidad",
    body: "La administración creó una reserva en nombre de tu unidad. Ábrela en la aplicación para ver el detalle.",
  },
  confirmed: {
    title: "Reserva confirmada",
    body: "Tu reserva quedó confirmada. Ábrela en la aplicación para ver el detalle.",
  },
  cancelled: {
    title: "Reserva cancelada",
    body: "Tu reserva fue cancelada. Ábrela en la aplicación para ver el detalle.",
  },
  reminder_due: {
    title: "Recordatorio de tu reserva",
    body: "Tu reserva es pronto. Ábrela en la aplicación para ver el detalle.",
  },
};

function asRecord(payload: unknown): Record<string, unknown> {
  return payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
}

function textOf(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function kindOf(event: OutboxEvent, onBehalf: boolean): ReservationNoticeKind | null {
  if (event.type === RESERVATION_CONFIRMED_PUSH) return "confirmed";
  if (event.type === RESERVATION_CANCELLED_PUSH) return "cancelled";
  if (event.type === RESERVATION_REMINDER_DUE) return "reminder_due";
  // RN-6: only an on-behalf creation notifies the titular; an own booking needs no notice here
  // (its confirmation, when the zone auto-confirms, arrives as the confirmed event).
  if (event.type === RESERVATION_CREATED) return onBehalf ? "created_on_behalf" : null;
  return null;
}

/**
 * Sends the reservation push for one outbox event. Unknown reservation types and payloads
 * without a unit are ignored. The contact window is evaluated before claiming, so a held
 * event is retried on a later pass instead of being lost (same rule as the notice consumer).
 */
export async function onReservationEvent(event: OutboxEvent, deps: NotificationDeps): Promise<void> {
  const payload = asRecord(event.payload);
  const unitId = textOf(payload.unitId);
  if (!unitId) return;
  const bookerUserId = textOf(payload.bookerUserId);
  const kind = kindOf(event, payload.onBehalf === true);
  if (!kind) return;

  const decision = evaluateOutboundContact({ at: deps.now(), purpose: "operational" });
  if (!decision.allowed) throw new ContactWindowClosedError(decision.nextAllowedAt);

  if (!(await deps.claim(event.copropertyId, RESERVATION_PUSH_CONSUMER + "." + kind, event.eventId))) return;

  const holders = await deps.usersOfUnit(event.copropertyId, unitId);
  const recipients =
    kind === "created_on_behalf"
      ? holders.filter((userId) => userId !== bookerUserId)
      : [...(bookerUserId ? [bookerUserId] : []), ...holders];
  const unique = [...new Set(recipients)];
  if (unique.length === 0) return;

  const subs = await deps.subscriptionsOf(event.copropertyId, unique);
  if (!deps.provider) {
    deps.log("m74_reservation_push", { coproperty_id: event.copropertyId, kind, recipients: subs.length, skipped: "push_not_configured" });
    return;
  }
  const copy = NOTICE_COPY[kind];
  if (!copy) return;
  let sent = 0;
  let gone = 0;
  for (const sub of subs) {
    const result = await deps.provider.send(sub, copy);
    if (result.delivered) sent += 1;
    if (result.gone) {
      gone += 1;
      await deps.deleteSubscription(event.copropertyId, sub.id);
    }
  }
  deps.log("m74_reservation_push", { coproperty_id: event.copropertyId, kind, recipients: subs.length, sent, gone });
}

/** Registers the four reservation notice handlers in the shared relay registry. */
export function registerReservationNotificationConsumers(
  registry: HandlerRegistry,
  deps: NotificationDeps,
): void {
  registry.register(RESERVATION_CREATED, RESERVATION_PUSH_CONSUMER + ".created", (e) => onReservationEvent(e, deps));
  registry.register(RESERVATION_CONFIRMED_PUSH, RESERVATION_PUSH_CONSUMER + ".confirmed", (e) => onReservationEvent(e, deps));
  registry.register(RESERVATION_CANCELLED_PUSH, RESERVATION_PUSH_CONSUMER + ".cancelled", (e) => onReservationEvent(e, deps));
  registry.register(RESERVATION_REMINDER_DUE, RESERVATION_PUSH_CONSUMER + ".reminder_due", (e) => onReservationEvent(e, deps));
}
