import { z } from "zod";

// M27 Vitrine, contract F5 (docs/specs/modulos/M27-vitrine.md §6). The M69 intranet is a consumer only:
// it never owns provider or review data. Reading these routes and sending contact requests is all it does.

export const vitrineContactChannels = ["contact", "service"] as const;
export const vitrineContactOrigins = ["vitrine_listing", "intranet_ficha"] as const;

export const vitrineProfessionalSchema = z.object({
  profile_id: z.string().uuid(),
  display_name: z.string(),
  category_code: z.string(),
  area_code: z.string().nullable(),
  aggregate_rating: z.number().nullable(),
  review_count: z.number().int().nonnegative(),
  recommending_count: z.number().int().nonnegative(),
  badge_code: z.string().nullable(),
});

export const vitrineProfessionalPageSchema = z.object({
  items: z.array(vitrineProfessionalSchema),
  next_cursor: z.string().nullable(),
});

export const vitrineReviewSchema = z.object({
  id: z.string().uuid(),
  profile_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string(),
  service_kind: z.string().nullable(),
  service_month: z.string().nullable(),
  created_at: z.string(),
  author_label: z.string(),
});

export const vitrineReviewPageSchema = z.object({
  items: z.array(vitrineReviewSchema),
  next_cursor: z.string().nullable(),
});

export const vitrineContactRequestBodySchema = z.object({
  channel: z.enum(vitrineContactChannels),
  origin: z.enum(vitrineContactOrigins),
});

export const vitrineContactRequestResultSchema = z.object({
  id: z.string().uuid(),
  profile_id: z.string().uuid(),
  channel: z.enum(vitrineContactChannels),
  requested_at: z.string(),
});

export type VitrineProfessional = z.infer<typeof vitrineProfessionalSchema>;
export type VitrineProfessionalPage = z.infer<typeof vitrineProfessionalPageSchema>;
export type VitrineReview = z.infer<typeof vitrineReviewSchema>;
export type VitrineReviewPage = z.infer<typeof vitrineReviewPageSchema>;
export type VitrineContactRequestBody = z.infer<typeof vitrineContactRequestBodySchema>;
export type VitrineContactRequestResult = z.infer<typeof vitrineContactRequestResultSchema>;
