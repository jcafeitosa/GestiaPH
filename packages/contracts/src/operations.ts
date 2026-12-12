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

export const sacTicketSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  tier: z.literal("L2"),
  subject: z.string(),
  status: z.enum(["open", "escalated"]),
});

export const sacTicketsListSchema = z.object({
  items: z.array(sacTicketSchema),
});

export const visitorLogSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  visitor_name: z.string().nullable(),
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

// M3 portería: visit registration (walk-in or pre-registered), open visits and check-out. Bodies are strict: the
// handlers refuse any key outside the allow-list (visitor-policy.ts), and this schema documents the same shape.
const visitRecordSchema = z.object({ id: z.string() }).passthrough();

export const visitRegisterBodySchema = z.union([
  z
    .object({
      kind: z.literal("walk_in").optional(),
      document_type: z.literal("CC").optional(),
      document_number: z.string().min(1).max(64).optional(),
      visitor_name: z.string().min(1).max(120),
      client_event_id: z.string().uuid().optional(),
      unit_id: z.string().uuid().optional(),
      destination: z.string().max(80).optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("pre_registered"),
      unit_id: z.string().uuid(),
      visitor_name: z.string().min(1).max(120),
      valid_from: z.string().datetime(),
      valid_to: z.string().datetime(),
      client_event_id: z.string().uuid().optional(),
    })
    .strict(),
]);

export const visitRegisterResponseSchema = z.object({ visit: visitRecordSchema, replayed: z.boolean().optional() });
export const openVisitsListSchema = z.object({ items: z.array(visitRecordSchema) });
export const visitCheckOutResponseSchema = z.object({ visit: visitRecordSchema, replayed: z.boolean().optional() });
