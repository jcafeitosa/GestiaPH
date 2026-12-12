// Consumidor de los eventos de reserva del M7 (ADR-020/024): reservation.booking.confirmed.v1 y .cancelled.v1.
// Entrega at-least-once: ambos manejadores son idempotentes (eventId y reserva).
import { env } from "../../env.ts";
import type { HandlerRegistry, OutboxEvent } from "../../events/outbox-relay.ts";
import { parseEncryptionKey } from "./nas-crypto.ts";
import { applyReservationCancelled, applyReservationConfirmed } from "./event-service.ts";

export const RESERVATION_CONFIRMED = "reservation.booking.confirmed.v1";
export const RESERVATION_CANCELLED = "reservation.booking.cancelled.v1";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function asRecord(payload: unknown): Record<string, unknown> {
  return payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
}

function reservationIdOf(event: OutboxEvent, payload: Record<string, unknown>): string | null {
  const fromPayload = typeof payload.reservationId === "string" ? payload.reservationId : "";
  if (UUID_RE.test(fromPayload)) return fromPayload;
  const fromStream = event.streamId.startsWith("reservation:") ? event.streamId.slice("reservation:".length) : "";
  return UUID_RE.test(fromStream) ? fromStream : null;
}

export async function onReservationConfirmed(event: OutboxEvent): Promise<void> {
  const p = asRecord(event.payload);
  const reservationId = reservationIdOf(event, p);
  if (!reservationId) return;
  await applyReservationConfirmed(
    {
      eventId: event.eventId,
      copropertyId: event.copropertyId,
      reservationId,
      bookerUserId: typeof p.bookerUserId === "string" ? p.bookerUserId : null,
      startsAt: p.startsAt,
      endsAt: p.endsAt,
      maxOccupancy: p.maxOccupancy,
      bufferBeforeMin: p.wifiBufferBeforeMin,
      bufferAfterMin: p.wifiBufferAfterMin,
    },
    parseEncryptionKey(env.WIFI.RADIUS_NAS_SECRET_KEY),
  );
}

export async function onReservationCancelled(event: OutboxEvent): Promise<void> {
  const reservationId = reservationIdOf(event, asRecord(event.payload));
  if (!reservationId) return;
  await applyReservationCancelled({ copropertyId: event.copropertyId, reservationId });
}

/** Registra los dos manejadores en el relay compartido (no crea otro relay ni otra tabla de outbox). */
export function registerWifiEventHandlers(registry: HandlerRegistry): void {
  registry.register(RESERVATION_CONFIRMED, "wifi.event-credential.confirmed", onReservationConfirmed);
  registry.register(RESERVATION_CANCELLED, "wifi.event-credential.cancelled", onReservationCancelled);
}
