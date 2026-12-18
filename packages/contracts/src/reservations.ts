import { z } from "zod";

export const commonAreaSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  name: z.string(),
  max_occupancy: z.number().int().positive(),
  approval_mode: z.enum(["auto", "manual"]),
});

export const reservationSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  area_id: z.string(),
  unit_id: z.string().uuid(),
  starts_at: z.string(),
  ends_at: z.string(),
  guest_count: z.number().int().nonnegative(),
  status: z.enum(["pending", "confirmed", "rejected", "cancelled"]),
});

export const commonAreasListSchema = z.object({
  items: z.array(commonAreaSchema),
});

export const reservationsListSchema = z.object({
  items: z.array(reservationSchema),
  next_cursor: z.string().nullable().optional(),
});

/** GET /v1/reservations query (#351): keyset pagination, limit 1..100 (default 50 in the handler). */
export const reservationsListQuerySchema = z.object({
  limit: z.string().regex(/^(?:[1-9]\d?|100)$/).optional(),
  cursor: z.string().min(1).optional(),
});

/** POST /v1/reservations/:id/approve, reject and cancel: the reservation after the transition. */
export const reservationActionResponseSchema = z.object({
  reservation: reservationSchema,
});

/**
 * POST /v1/reservations. All five fields are required. guest_count must be an integer of at least 1. The handler
 * checks the date range (starts_at before ends_at) and the area, capacity and overlap rules; those answer 400 or 409.
 */
export const reservationCreateBodySchema = z.object({
  area_id: z.string().min(1),
  unit_id: z.string().uuid(),
  starts_at: z.string().min(1),
  ends_at: z.string().min(1),
  guest_count: z.number().int().min(1),
  // RN-6: required by the handler only when a unit-wide actor books for a unit they do not hold.
  motivo: z.string().min(1).max(500).optional(),
});

export const reservationCreateResponseSchema = z.object({
  reservation: reservationSchema,
});

/** One blackout window of a common area (reservation_blackout, migration 0130; work-order rows since 0141, #867). */
export const reservationBlackoutSchema = z.object({
  id: z.string().uuid(),
  copropertyId: z.string().uuid(),
  area_id: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
  reason: z.string().nullable(),
  source: z.enum(["admin", "work_order"]),
  work_task_id: z.string().nullable().optional(),
});

export const reservationBlackoutsListSchema = z.object({
  items: z.array(reservationBlackoutSchema),
});

/**
 * POST /v1/common-areas/:id/blackouts. starts_at must be before ends_at (400 invalid_range); an
 * overlap with another blackout of the area answers 409 blackout_overlap.
 */
export const reservationBlackoutCreateBodySchema = z.object({
  starts_at: z.string().min(1),
  ends_at: z.string().min(1),
  reason: z.string().min(1).max(500).optional(),
});

export const reservationBlackoutCreateResponseSchema = z.object({
  blackout: reservationBlackoutSchema,
});

/** DELETE /v1/common-areas/:id/blackouts/:blackoutId. */
export const reservationBlackoutRemoveResponseSchema = z.object({
  removed: z.boolean(),
});

/** POST /v1/reservations/reminders: one scheduler run for the caller's tenant. */
export const reservationRemindersResponseSchema = z.object({
  emitted: z.number().int().nonnegative(),
  reservationIds: z.array(z.string()),
});
