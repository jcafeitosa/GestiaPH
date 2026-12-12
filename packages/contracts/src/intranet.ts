import { z } from "zod";

// M69 intranet del residente. Shared by the API (OpenAPI catalog, validation docs) and the web client.

export const intranetPostKinds = ["news", "notice", "utility"] as const;
export const intranetPostAudiences = ["all", "owners"] as const;
export const intranetPostStatuses = ["draft", "published", "archived"] as const;

export const intranetPostSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(intranetPostKinds),
  title: z.string(),
  body: z.string(),
  audience: z.enum(intranetPostAudiences),
  pinned: z.boolean(),
  status: z.enum(intranetPostStatuses),
  published_at: z.string().nullable(),
  expires_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const intranetPostPageSchema = z.object({
  items: z.array(intranetPostSchema),
  next_cursor: z.string().nullable(),
});

export const intranetPostEnvelopeSchema = z.object({ post: intranetPostSchema });

export const intranetPostCreateBodySchema = z.object({
  kind: z.enum(intranetPostKinds),
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(20000),
  audience: z.enum(intranetPostAudiences).optional(),
  pinned: z.boolean().optional(),
  publish: z.boolean().optional(),
  expiresAt: z.string().nullable().optional(),
});

export const intranetPostPatchBodySchema = z.object({
  kind: z.enum(intranetPostKinds).optional(),
  title: z.string().min(1).max(200).optional(),
  body: z.string().min(1).max(20000).optional(),
  audience: z.enum(intranetPostAudiences).optional(),
  pinned: z.boolean().optional(),
  status: z.enum(intranetPostStatuses).optional(),
  expiresAt: z.string().nullable().optional(),
});

export type IntranetPost = z.infer<typeof intranetPostSchema>;
export type IntranetPostPage = z.infer<typeof intranetPostPageSchema>;

// M69 agenda (slice 2): events per coproperty and the session user's RSVP.
export const intranetEventStatuses = ["scheduled", "cancelled"] as const;
export const intranetRsvpResponses = ["going", "not_going"] as const;

export const intranetEventSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  location: z.string().nullable(),
  audience: z.enum(intranetPostAudiences),
  status: z.enum(intranetEventStatuses),
  starts_at: z.string(),
  ends_at: z.string(),
  my_rsvp: z.enum(intranetRsvpResponses).nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const intranetEventPageSchema = z.object({
  items: z.array(intranetEventSchema),
  next_cursor: z.string().nullable(),
});

export const intranetEventEnvelopeSchema = z.object({ event: intranetEventSchema });

export const intranetEventCreateBodySchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  location: z.string().min(1).max(200).nullable().optional(),
  audience: z.enum(intranetPostAudiences).optional(),
  starts_at: z.string(),
  ends_at: z.string(),
});

export const intranetEventPatchBodySchema = z
  .object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(5000).optional(),
    location: z.string().min(1).max(200).nullable().optional(),
    audience: z.enum(intranetPostAudiences).optional(),
    starts_at: z.string().optional(),
    ends_at: z.string().optional(),
    status: z.literal("cancelled").optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "at least one field" });

export const intranetRsvpBodySchema = z.object({ response: z.enum(intranetRsvpResponses) });

export const intranetRsvpEnvelopeSchema = z.object({
  rsvp: z.object({
    event_id: z.string().uuid(),
    response: z.enum(intranetRsvpResponses),
    updated_at: z.string(),
  }),
});

export type IntranetEvent = z.infer<typeof intranetEventSchema>;
export type IntranetEventPage = z.infer<typeof intranetEventPageSchema>;
