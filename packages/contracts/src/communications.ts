import { z } from "zod";

// M6 comunicaciones (PR 1). Shapes match apps/api/src/modules/communications/*.ts.

export const announcementAudienceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("conjunto") }),
  z.object({ kind: z.literal("torre"), tower: z.string().trim().min(1).max(40) }),
  z.object({ kind: z.literal("unidad"), unitId: z.string().uuid() }),
]);

/** POST /v1/communications/announcements. Requires an Idempotency-Key header (8 to 128 characters). PR 1 accepts informativo, urgente and crisis only. */
export const announcementCreateBodySchema = z.object({
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(4000),
  layer: z.enum(["informativo", "urgente", "crisis"]),
  audience: announcementAudienceSchema,
  crisisCategory: z.literal("physical_safety").nullable().optional(),
  justification: z.string().trim().min(1).max(500).nullable().optional(),
  /** Crisis only: the member who approves it. Must differ from the publisher (RN-6). */
  approverId: z.string().trim().min(1).max(128).nullable().optional(),
});

export const announcementRecordSchema = z.object({
  id: z.string().uuid(),
  layer: z.string(),
  title: z.string(),
  body: z.string(),
  audience: announcementAudienceSchema,
  crisis_category: z.string().nullable(),
  justification: z.string().nullable(),
  approved_by: z.string().nullable(),
  published_at: z.string().datetime({ offset: true }),
  created_at: z.string().datetime({ offset: true }),
});

export const announcementCreateResponseSchema = z.object({ announcement: announcementRecordSchema });

export const announcementListResponseSchema = z.object({ items: z.array(announcementRecordSchema) });

/**
 * GET /v1/communications/announcements/:id/deliveries returns READ RECEIPTS (`reads`), not delivery
 * attempts: `delivery_attempt` (spec M6 §5) has no table yet, so no push/email delivery can be
 * reported, and an in-app read must never be read as proof that another channel delivered.
 */
export const announcementDeliverySchema = z.object({
  channel: z.literal("in-app"),
  user_id: z.string(),
  read_at: z.string().datetime({ offset: true }),
});

export const announcementDeliveriesResponseSchema = z.object({ reads: z.array(announcementDeliverySchema) });
