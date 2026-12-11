import { z } from "zod";

// M70 slice 2b: NAS (hotspot controller) administration. admin_ph only. Plain credentials are returned once.
export const nasCreateBodySchema = z.object({
  nasIdentifier: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/),
  model: z.enum(["mikrotik", "unifi"]),
});
export const nasCreatedSchema = z.object({
  nas: z.object({
    id: z.string().uuid(),
    nasIdentifier: z.string(),
    apiKey: z.string(),
    radiusSecret: z.string(),
  }),
});
export const nasApiKeyRotatedSchema = z.object({ apiKey: z.string() });
export const nasRadiusSecretRotatedSchema = z.object({ radiusSecret: z.string() });
/** Body of the rlm_rest call (key and NAS id travel in Authorization: Bearer and X-Radius-Nas). */
export const radiusAuthorizeBodySchema = z.object({ username: z.string(), password: z.string() });
export const radiusAuthorizeResponseSchema = z.object({
  control: z.object({ "Auth-Type": z.enum(["Accept", "Reject"]) }),
  reply: z.object({}).optional(),
});
