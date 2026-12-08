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
  unit_id: z.string(),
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