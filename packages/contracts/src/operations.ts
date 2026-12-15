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
  /** Final human answer (RF-115): the resident receives it on her own case. Null while open. */
  answer_text: z.string().nullable().optional(),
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

/**
 * L0 desk view (#304, GET /v1/platform/sac/queue and /v1/platform/sac/tickets/:id).
 * PII is masked unless the support session is break-glass and the reader holds support_break_glass.
 */
export const sacL0TicketSchema = z.object({
  id: z.string(),
  coproperty_id: z.string().uuid(),
  tier: z.literal("L0"),
  status: z.enum(sacStatusValues),
  priority: z.enum(["P0", "P1", "P2", "P3"]).nullable(),
  subject: z.string(),
  requester_user_id: z.string().nullable(),
  assignee_user_id: z.string().nullable(),
  opened_at: z.string(),
  first_response_due_at: z.string().nullable(),
  resolution_due_at: z.string().nullable(),
  pii: z.enum(["masked", "full"]),
});

export const sacL0QueueSchema = z.object({
  tier: z.literal("L0"),
  items: z.array(sacL0TicketSchema),
});

export const sacL0TicketResponseSchema = z.object({
  ticket: sacL0TicketSchema,
});

export const visitorLogSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  // Null only after the retention purge anonymises the row (migration 0124).
  visitor_name: z.string().nullable(),
  checked_in_at: z.string(),
});

export const visitorsListSchema = z.object({
  items: z.array(visitorLogSchema),
});

/** Walk-in body (POST /v1/porteria/visits, kind omitted or "walk_in"). The API allow-list refuses any other key. */
export const walkInVisitBodySchema = z.object({
  kind: z.literal("walk_in").optional(),
  document_type: z.literal("CC").optional(),
  document_number: z.string().trim().min(1),
  visitor_name: z.string().trim().min(1),
  client_event_id: z.string().uuid().optional(),
  unit_id: z.string().uuid().optional(),
  destination: z.string().trim().min(1).max(80).optional(),
});

/** Pre-authorized body (POST /v1/porteria/visits, kind "pre_registered"). No document number is sent or stored. */
export const preRegisteredVisitBodySchema = z.object({
  kind: z.literal("pre_registered"),
  unit_id: z.string().uuid(),
  visitor_name: z.string().trim().min(1),
  valid_from: z.string().datetime(),
  valid_to: z.string().datetime(),
  client_event_id: z.string().uuid().optional(),
});

/** POST /v1/porteria/visits body: a walk-in (default kind) or a pre-authorization.
 *
 * Consumed by the OpenAPI catalog (ROUTE_CATALOG body/response meta in src/api/src/openapi/catalog.ts).
 * Runtime field validation stays in visitor-policy.ts (`checkWalkInFields` /
 * `checkPreAuthorizationFields`, then `checkWalkInIdentity`) because CISO review P1 requires 400 answers to name
 * no key and no value, and the policy functions emit the exact error codes asserted by visitor-routes.test.ts
 * (`invalid_field`, `document_required`, `name_required`, `invalid_client_event_id`, ...). Swapping runtime
 * validation to Zod would change observable behavior and echo field names in errors.
 */
export const visitRegisterBodySchema = z.union([preRegisteredVisitBodySchema, walkInVisitBodySchema]);

/** Answered walk-in visit: checked in only. No document data ever leaves the gatehouse. */
export const walkInVisitSchema = z.object({
  id: z.string(),
  kind: z.literal("walk_in"),
  status: z.literal("checked_in"),
  visitor_name: z.string().nullable(),
  checked_in_at: z.string(),
});

/** Answered pre-authorized visit (planned at creation, or the stored row on an idempotent replay). */
export const preRegisteredVisitSchema = z.object({
  id: z.string().uuid(),
  kind: z.literal("pre_registered"),
  unit_id: z.string().uuid(),
  visitor_name: z.string(),
  status: z.string(),
  valid_from: z.string(),
  valid_to: z.string(),
});

/** POST /v1/porteria/visits response (201 created, 200 on idempotent replay). */
export const visitRegisterResponseSchema = z.object({
  visit: z.union([walkInVisitSchema, preRegisteredVisitSchema]),
});

/** One open visit at the gate (GET /v1/porteria/visits/open). No document data. */
export const openVisitSchema = z.object({
  id: z.string(),
  kind: z.enum(["walk_in", "pre_registered"]),
  status: z.literal("checked_in"),
  unit_id: z.string().uuid().nullable(),
  visitor_name: z.string(),
  destination: z.string().nullable(),
  checked_in_at: z.string(),
});

export const openVisitsListSchema = z.object({
  items: z.array(openVisitSchema),
});

/** POST /v1/porteria/visits/:id/check-out response. Repeated calls answer the original instant (200). */
export const visitCheckOutResponseSchema = z.object({
  visit: z.object({
    id: z.string(),
    kind: z.enum(["walk_in", "pre_registered"]),
    status: z.literal("checked_out"),
    checked_out_at: z.string(),
  }),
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
