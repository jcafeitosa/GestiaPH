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
