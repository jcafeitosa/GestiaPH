import { z } from "zod";
import { pqrsStatusValues } from "./operations.ts";
import { staffAssignmentChangedPayloadSchema } from "./staff.ts";
import { workTaskStatusValues } from "./workforce.ts";

/**
 * Shared domain-event catalog (ADR-020/024): the one place producer and consumer
 * agree on type and payload. Before this, each module declared a local constant
 * and consumers guessed the payload (e.g. wifi read fields the reservation
 * producer never emitted).
 *
 * Rules: payloads carry identifiers and classification only, never PII or free
 * text (pii-guard in the API). An incompatible change creates `.v2`; `.v1` is
 * never edited. Unknown type = `parseDomainEvent` returns known:false (forward
 * compatibility: an old consumer does not break on a new producer).
 */

export const eventTypeSchema = z
  .string()
  .regex(/^[a-z][a-z_]*\.[a-z][a-z_]*\.[a-z][a-z_]*\.v[1-9][0-9]*$/);

const uuid = z.string().uuid();

export const noticePublishedPayloadSchema = z.object({
  announcement_id: uuid,
  layer: z.enum(["informativo", "urgente", "crisis", "asamblea", "patrocinio"]),
  audience_kind: z.enum(["conjunto", "torre", "unidad"]),
  published_at: z.string().datetime({ offset: true }),
});

/** Read receipt written by POST /v1/communications/announcements/:id/read on the announcement stream. */
export const noticeReadPayloadSchema = z.object({
  announcement_id: uuid,
});

export const pollPublishedPayloadSchema = z.object({
  poll_id: uuid,
  option_count: z.number().int().min(0),
});

export const pollClosedPayloadSchema = z.object({
  poll_id: uuid,
  respondents: z.number().int().min(0),
});

export const reservationBookingPayloadSchema = z.object({
  reservationId: uuid,
  commonAreaId: uuid,
  unitId: uuid,
  bookerUserId: z.string().min(1),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  maxOccupancy: z.number().int().positive().nullable(),
  // RN-6: present on reservation.booking.created.v1 when a unit-wide actor booked for a unit
  // they do not hold; the titular is then notified. Optional so .v1 payloads emitted before
  // this field existed keep parsing unchanged.
  onBehalf: z.boolean().optional(),
  // RN-6 motivo: the text stays in reservation.motivo (migration 0130, tenant table); the event
  // carries only the fact that one was recorded. CTO decision: no free text in the append-only
  // store (PII without suppression, #313). Optional because only on-behalf creations set it and
  // old payloads have none.
  hasMotivo: z.boolean().optional(),
});

export const securityAlertRaisedPayloadSchema = z.object({
  alert_id: uuid,
  kind: z.string().min(1),
});

export const documentEventPayloadSchema = z.object({
  coproperty_id: uuid,
  country_code: z.string().regex(/^[A-Z]{2}$/),
  asset_id: uuid,
  actor_user_id: z.string().min(1),
});

// pqrs_id is a text sequence (pqrs-001), not a uuid; user ids are text (better-auth). Producer: operations/store.ts.
export const pqrsStatusChangedPayloadSchema = z
  .object({
    pqrs_id: z.string().min(1),
    coproperty_id: uuid,
    from_status: z.enum(pqrsStatusValues),
    to_status: z.enum(pqrsStatusValues),
    actor: z.string().min(1),
  })
  .strict();

// Producer: governance/store.ts (every vote). subject_type and subject_id are both null or both set (DB check).
export const approvalVotedPayloadSchema = z
  .object({
    approval_id: z.string().min(1),
    voter: z.string().min(1),
    vote: z.enum(["approve", "reject", "abstain"]),
    new_status: z.enum(["pending", "approved", "rejected"]),
    module_ref: z.enum(["M36", "M32", "M10", "M53"]).nullable(),
    subject_type: z.string().min(1).nullable(),
    subject_id: z.string().min(1).nullable(),
  })
  .strict();

// #360 / RF-078. Producer: operations/store.ts, in the same tx as the work_task_event history row.
// Identifiers, status and actor only: the task title and any assignee are not in the event (pii-guard, spec 5.1).
export const workTaskCreatedPayloadSchema = z
  .object({
    work_task_id: uuid,
    coproperty_id: uuid,
    status: z.enum(workTaskStatusValues),
    actor: z.string().min(1),
  })
  .strict();

// Also written for assignment-only PATCHes (from_status equals to_status), 1:1 with the history rows.
export const workTaskStatusChangedPayloadSchema = z
  .object({
    work_task_id: uuid,
    coproperty_id: uuid,
    from_status: z.enum(workTaskStatusValues),
    to_status: z.enum(workTaskStatusValues),
    actor: z.string().min(1),
  })
  .strict();

// Producer: operations/store.ts createReservationBlackout / removeReservationBlackout (admin blackouts only).
// The free-text reason stays in reservation_blackout (tenant table) and is not part of the event.
export const reservationBlackoutCreatedPayloadSchema = z
  .object({
    blackout_id: uuid,
    coproperty_id: uuid,
    common_area_id: z.string().min(1),
    starts_at: z.string().datetime({ offset: true }),
    ends_at: z.string().datetime({ offset: true }),
    actor: z.string().min(1),
  })
  .strict();

export const reservationBlackoutRemovedPayloadSchema = z
  .object({
    blackout_id: uuid,
    coproperty_id: uuid,
    common_area_id: z.string().min(1),
    actor: z.string().min(1),
  })
  .strict();

/** Payloads verified against the producer on main (2026-12-12). */
export const DOMAIN_EVENT_PAYLOADS = {
  "communications.notice.published.v1": noticePublishedPayloadSchema,
  "communications.notice.read.v1": noticeReadPayloadSchema,
  "poll.poll.published.v1": pollPublishedPayloadSchema,
  "poll.poll.closed.v1": pollClosedPayloadSchema,
  "reservation.booking.created.v1": reservationBookingPayloadSchema,
  "reservation.booking.confirmed.v1": reservationBookingPayloadSchema,
  "reservation.booking.cancelled.v1": reservationBookingPayloadSchema,
  "reservation.booking.rescheduled.v1": reservationBookingPayloadSchema,
  "reservation.booking.reminder_due.v1": reservationBookingPayloadSchema,
  "security.alert.raised.v1": securityAlertRaisedPayloadSchema,
  "pqrs.case.status_changed.v1": pqrsStatusChangedPayloadSchema,
  "governance.approval.voted.v1": approvalVotedPayloadSchema,
  "staff.assignment.changed.v1": staffAssignmentChangedPayloadSchema,
  "document.version.created.v1": documentEventPayloadSchema,
  "document.asset.published.v1": documentEventPayloadSchema,
  "document.asset.archived.v1": documentEventPayloadSchema,
  "operations.work_task.created.v1": workTaskCreatedPayloadSchema,
  "operations.work_task.status_changed.v1": workTaskStatusChangedPayloadSchema,
  "operations.reservation_blackout.created.v1": reservationBlackoutCreatedPayloadSchema,
  "operations.reservation_blackout.removed.v1": reservationBlackoutRemovedPayloadSchema,
} as const;

export type KnownEventType = keyof typeof DOMAIN_EVENT_PAYLOADS;
export type DomainEventPayload<T extends KnownEventType> = z.infer<(typeof DOMAIN_EVENT_PAYLOADS)[T]>;

/**
 * Types already emitted whose payload is not yet verified against the producer:
 * named here so no consumer guesses them. Once verified they move into
 * DOMAIN_EVENT_PAYLOADS with a strict schema.
 */
export const UNVERIFIED_EVENT_TYPES = [
  "access.door_command.requested.v1",
  "access.support_session.started.v1",
  "call.token.issued.v1",
  "call.recording.consented.v1",
  "call.recording.started.v1",
  "vendor.invitation.issued.v1",
  "vendor.bid.submitted.v1",
  "vendor.bid.opening_requested.v1",
  "vendor.bid.opened.v1",
] as const;

export type ParsedDomainEvent =
  | { known: true; type: KnownEventType; payload: DomainEventPayload<KnownEventType> }
  | { known: false; type: string; payload: unknown };

/** Validates type+payload. Known type with invalid payload throws (producer bug), it is not null. */
export function parseDomainEvent(type: string, payload: unknown): ParsedDomainEvent {
  const schema = (DOMAIN_EVENT_PAYLOADS as Record<string, z.ZodType | undefined>)[type];
  if (!schema) return { known: false, type, payload };
  return { known: true, type: type as KnownEventType, payload: schema.parse(payload) as never };
}

/** Envelope that travels through the outbox (event_store). Payload is validated separately. */
export const domainEventEnvelopeSchema = z.object({
  eventId: uuid,
  copropertyId: uuid,
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  streamId: z.string().min(1),
  streamVersion: z.number().int().min(1),
  type: eventTypeSchema,
  payload: z.unknown(),
  occurredAt: z.date(),
  correlationId: uuid.nullable(),
});
