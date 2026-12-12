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
