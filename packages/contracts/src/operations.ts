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

export const pqrsSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  radicado_number: z.number().int().positive(),
  subject: z.string(),
  type_code: z.string(),
  routed_to: z.enum(["M5", "M11", "M21", "M25", "M33"]),
  status: z.enum(["open", "in_progress", "closed"]),
  created_at: z.string(),
});

export const pqrsListSchema = z.object({
  items: z.array(pqrsSchema),
});