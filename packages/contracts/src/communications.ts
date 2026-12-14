import { z } from "zod";

// M6 comunicaciones. Shapes match apps/api/src/modules/communications/*.ts.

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
 * GET /v1/communications/announcements/:id/deliveries returns in-app READ RECEIPTS (`reads`) next to
 * per-channel DELIVERY ATTEMPTS (`attempts`, spec M6 §5 `delivery_attempt`). A read receipt is not
 * proof that another channel delivered: each channel reports its own status.
 */
export const announcementDeliverySchema = z.object({
  channel: z.literal("in-app"),
  user_id: z.string(),
  read_at: z.string().datetime({ offset: true }),
});

/** Channels of a persisted delivery attempt (spec M6 §5). */
export const deliveryChannelSchema = z.enum(["in-app", "push", "email", "whatsapp", "sms"]);

/** Attempt lifecycle of ADR-020 item 8. */
export const deliveryStatusSchema = z.enum(["queued", "sent", "delivered", "read", "failed", "dead"]);

export const deliveryAttemptSchema = z.object({
  channel: deliveryChannelSchema,
  recipient_id: z.string(),
  status: deliveryStatusSchema,
  attempts: z.number().int().nonnegative(),
  provider_ref: z.string().nullable(),
  read_at: z.string().datetime({ offset: true }).nullable(),
  created_at: z.string().datetime({ offset: true }),
});

export const announcementDeliveriesResponseSchema = z.object({
  reads: z.array(announcementDeliverySchema),
  attempts: z.array(deliveryAttemptSchema),
});

/**
 * PUT /v1/communications/preferences/:channel: the caller manages their own preference.
 * `consent` is the Habeas data consent (Ley 1581): opting in to WhatsApp without it answers
 * 422 whatsapp_consent_required (RN-7).
 */
export const contactPreferenceChannelSchema = deliveryChannelSchema;

export const contactPreferenceCategorySchema = z.enum(["operativa", "comercial"]);

export const contactPreferenceUpdateBodySchema = z.object({
  category: contactPreferenceCategorySchema,
  opt_in: z.boolean(),
  consent: z.boolean().optional(),
});

export const contactPreferenceRecordSchema = z.object({
  person_id: z.string().uuid(),
  coproperty_id: z.string().uuid(),
  country_code: z.string().length(2),
  channel: contactPreferenceChannelSchema,
  category: contactPreferenceCategorySchema,
  opt_in_at: z.string().datetime({ offset: true }).nullable(),
  opt_out_at: z.string().datetime({ offset: true }).nullable(),
  source: z.string(),
});

export const contactPreferenceResponseSchema = z.object({ preference: contactPreferenceRecordSchema });
