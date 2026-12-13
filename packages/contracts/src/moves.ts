import { z } from "zod";

// M18 mudanzas (PR 1, move core). Shapes match apps/api/src/modules/moves/store.ts and handlers.ts.

const moveDirection = z.enum(["in", "out"]);
const moveStatus = z.enum(["requested", "approved", "rejected", "cancelled", "scheduled", "in_progress", "completed"]);
const isoInstant = z.string().datetime({ offset: true });

export const moveRequestRecordSchema = z.object({
  id: z.string().uuid(),
  unit_id: z.string().uuid(),
  direction: moveDirection,
  status: moveStatus,
  window_start: isoInstant,
  window_end: isoInstant,
  company_name: z.string(),
  has_vehicle: z.boolean(),
  decided_at: isoInstant.nullable(),
  decision_reason: z.string().nullable(),
  created_at: isoInstant,
});

export const movePolicySchema = z.object({
  max_moves_per_day: z.number().int().nullable(),
  allowed_start: z.string().nullable(),
  allowed_end: z.string().nullable(),
  blackout_dates: z.array(z.string()),
  lead_time_days: z.number().int().nullable(),
  updated_at: isoInstant.nullable(),
});

/** PUT /v1/move-policy. Null or absent clears a rule. Hours are HH:MM with start before end. */
export const movePolicyPutBodySchema = z.object({
  maxMovesPerDay: z.number().int().min(1).max(1000).nullable().optional(),
  leadTimeDays: z.number().int().min(0).max(365).nullable().optional(),
  allowedStart: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  allowedEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  blackoutDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(366).optional(),
});

export const movePolicyResponseSchema = z.object({ policy: movePolicySchema });

/** POST /v1/move-requests. The window must stay within one day in America/Bogota. */
export const moveRequestCreateBodySchema = z.object({
  unitId: z.string().uuid(),
  direction: moveDirection,
  windowStart: isoInstant,
  windowEnd: isoInstant,
  companyName: z.string().trim().min(1).max(120),
  vehiclePlate: z.string().nullable().optional(),
  clientEventId: z.string().min(1).max(100),
});

export const moveRequestCreateResponseSchema = z.object({
  move_request: moveRequestRecordSchema,
  replayed: z.boolean(),
});

export const moveRequestListResponseSchema = z.object({
  items: z.array(moveRequestRecordSchema),
});

/** GET /v1/move-requests/units. Units the caller actively holds; the create form picks from these. */
export const moveHeldUnitSchema = z.object({
  unit_id: z.string().uuid(),
  unit_code: z.string(),
  role: z.string(),
});
export const moveHeldUnitsResponseSchema = z.object({ items: z.array(moveHeldUnitSchema) });
export type MoveHeldUnit = z.infer<typeof moveHeldUnitSchema>;
export type MoveRequestRecord = z.infer<typeof moveRequestRecordSchema>;
export type MovePolicy = z.infer<typeof movePolicySchema>;

/** POST /v1/move-requests/:id/reject. The reason is required and capped at 500 characters. */
export const moveRequestRejectBodySchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export const moveRequestDecisionResponseSchema = z.object({
  move_request: moveRequestRecordSchema,
});

/** POST /v1/move-requests/:id/approve. The gate token is shown once and only its hash is stored. */
export const moveRequestApproveResponseSchema = z.object({
  move_request: moveRequestRecordSchema,
  gate_token: z.string(),
  gate_token_message: z.string(),
});
