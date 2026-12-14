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
