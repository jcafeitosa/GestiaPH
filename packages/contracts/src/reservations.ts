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
  // Q-5/#868: present only on the titular-scoped list (GET /v1/reservations/mine), the Ley 1581
  // art. 8 access right of the unit holder. Null once retention purged the text (migration 0139).
  motivo: z.string().nullable().optional(),
  motivo_purged_at: z.string().nullable().optional(),
  motivo_retention_expires_at: z.string().optional(),
});

export const commonAreasListSchema = z.object({
  items: z.array(commonAreaSchema),
});

export const reservationsListSchema = z.object({
  items: z.array(reservationSchema),
});

/** POST /v1/reservations/:id/approve, reject and cancel: the reservation after the transition. */
export const reservationActionResponseSchema = z.object({
  reservation: reservationSchema,
});

/** DELETE /v1/reservations/:id/motivo (Q-5/#868): titular suppression of the on-behalf motivo text. */
export const reservationMotivoEraseResponseSchema = z.object({
  erased: z.literal(true),
  already_purged: z.boolean(),
  reservation_id: z.string(),
  motivo_retention_expires_at: z.string(),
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

/** One blackout window of a common area (reservation_blackout, migration 0130). */
export const reservationBlackoutSchema = z.object({
  id: z.string().uuid(),
  copropertyId: z.string().uuid(),
  area_id: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
  reason: z.string().nullable(),
  source: z.enum(["admin", "work_order"]),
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
