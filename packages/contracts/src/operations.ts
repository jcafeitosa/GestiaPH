import { z } from "zod";

export const obligationSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  title: z.string(),
  due_date: z.string(),
  area: z.enum(["SST", "DIAN", "SEGURO", "ASCENSOR", "LEGAL"]),
  council_signature_required: z.boolean(),
});

export const obligationsListSchema = z.object({
  items: z.array(obligationSchema),
});

export const pqrsStatusValues = ["open", "in_progress", "closed"] as const;

export const pqrsSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  radicado_number: z.number().int().positive(),
  subject: z.string(),
  type_code: z.string(),
  routed_to: z.enum(["M5", "M11", "M21", "M25", "M33"]),
  status: z.enum(pqrsStatusValues),
  created_at: z.string(),
});

export const pqrsListSchema = z.object({
  items: z.array(pqrsSchema),
});

/**
 * POST /v1/pqrs. The handler trims the subject and needs at least 3 characters after trimming. An absent,
 * null or non-string type_code means PQRS-PET; a string is upper-cased and must be one of the PQRS type codes
 * (PQRS-PET, PQRS-QUE, PQRS-REC, PQRS-SUG, PQRS-DEN, PQRS-ACC, PQRS-PAG, PQRS-ASM, PQRS-DAT).
 */
export const pqrsCreateBodySchema = z.object({
  subject: z.string().trim().min(3),
  type_code: z.string().nullish().describe("PQRS type code. Absent means PQRS-PET."),
});

export const pqrsDetailSchema = z.object({
  pqrs: pqrsSchema,
});

export const pqrsStatusBodySchema = z.object({
  to_status: z.enum(pqrsStatusValues),
});

export const pqrsAssignBodySchema = z.object({
  assignee_user_id: z.string().min(1),
});

export const pqrsAnswerBodySchema = z.object({
  answer: z.string().trim().min(1).max(10000),
});

export const pqrsEscalateBodySchema = z.object({
  target_module: z.enum(["M11", "M21", "M25", "M33"]),
});

export const sacStatusValues = ["nuevo", "en_proceso", "pendiente_cliente", "escalado", "resuelto", "cerrado"] as const;

export const sacTicketSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  tier: z.enum(["L0", "L1", "L2"]),
  subject: z.string(),
  status: z.enum(sacStatusValues),
});

export const sacTicketsListSchema = z.object({
  items: z.array(sacTicketSchema),
});

export const sacTicketEventSchema = z.object({
  seq: z.number().int(),
  action: z.enum(["open", "status", "assign", "comment", "priority", "escalate"]),
  from_status: z.string().nullable(),
  to_status: z.string().nullable(),
  tier_from: z.string().nullable(),
  tier_to: z.string().nullable(),
  actor_user_id: z.string(),
  payload: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});

export const sacTicketResponseSchema = z.object({
  ticket: sacTicketSchema,
});

export const sacTicketDetailSchema = z.object({
  ticket: sacTicketSchema,
  events: z.array(sacTicketEventSchema),
});

export const sacTicketCommentResponseSchema = z.object({
  event: sacTicketEventSchema,
});

/**
 * POST /v1/sac/tickets. The handler trims the subject and needs at least 3 characters after trimming.
 * The tier comes from the actor (sac-policy openTierFor), never from the body.
 */
export const sacTicketCreateBodySchema = z.object({
  subject: z.string().trim().min(3),
});

export const sacTicketStatusBodySchema = z.object({
  status: z.enum(sacStatusValues),
});

export const sacTicketAssignBodySchema = z.object({
  assignee_user_id: z.string().trim().min(1).max(128),
});

export const sacTicketCommentBodySchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export const sacTicketPriorityBodySchema = z.object({
  priority: z.enum(["P0", "P1", "P2", "P3"]),
});

/** POST /v1/sac/tickets/:id/escalate. A missing category is a business 400 (category_required), not a schema error. */
export const sacTicketEscalationBodySchema = z.object({
  category_id: z.string().trim().min(1).optional(),
});

export const visitorLogSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  visitor_name: z.string(),
  checked_in_at: z.string(),
});

export const visitorsListSchema = z.object({
  items: z.array(visitorLogSchema),
});

export const parcelPendingSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  recipient_unit: z.string(),
  received_at: z.string(),
});

export const parcelsPendingListSchema = z.object({
  items: z.array(parcelPendingSchema),
});

export const parcelStatusValues = ["received", "notified", "delivered", "returned"] as const;

/** Body of POST /v1/parcels (parcel-handlers.ts): recipient_unit is required; the rest are optional (absent or null means null). */
export const parcelCreateBodySchema = z.object({
  recipient_unit: z.string().trim().min(1).max(32),
  unit_id: z.string().uuid().nullish(),
  carrier: z.string().trim().max(80).nullish(),
  tracking: z.string().trim().max(80).nullish(),
  client_event_id: z.string().uuid().nullish(),
});

/** Parcel as answered by the custody routes (parcelBody in parcel-handlers.ts). */
export const parcelRecordSchema = z.object({
  id: z.string(),
  status: z.enum(parcelStatusValues),
  recipient_unit: z.string(),
  unit_id: z.string().uuid().nullable(),
  carrier: z.string().nullable(),
  tracking: z.string().nullable(),
  client_event_id: z.string().uuid().nullable(),
  received_at: z.string(),
});

/** Parcel row as listed by GET /v1/parcels/by-unit (toParcel in operations/store.ts). */
export const parcelByUnitSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  recipient_unit: z.string(),
  received_at: z.string(),
  unit_id: z.string().uuid().nullable(),
  carrier: z.string().nullable(),
  tracking: z.string().nullable(),
  status: z.enum(parcelStatusValues),
  notified_at: z.string().nullable(),
  delivered_at: z.string().nullable(),
  client_event_id: z.string().uuid().nullable(),
});

export const parcelsByUnitListSchema = z.object({
  items: z.array(parcelByUnitSchema),
});

/** PATCH /v1/parcels/:id/deliver. The Idempotency-Key header (a UUID) is also required by the handler. */
export const parcelDeliverBodySchema = z.object({
  delivered_to_person: z.string().trim().min(1).max(120),
  proof: z.discriminatedUnion("method", [
    z.object({ method: z.literal("otp"), otp_code: z.string().regex(/^[0-9]{6}$/) }),
    z.object({ method: z.literal("signature"), signature_ref: z.string().trim().min(1).max(200) }),
  ]),
});

/** PATCH /v1/parcels/:id/return. The Idempotency-Key header (a UUID) is also required by the handler. */
export const parcelReturnBodySchema = z.object({
  reason: z.enum(["plazo_vencido", "rechazo", "otro"]),
});
