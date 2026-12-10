import { z } from "zod";

// NAS administration (M70 slice 2b, apps/api/src/modules/wifi/nas-handlers.ts). The clear-text secrets appear only in the
// response that creates or rotates them; later reads never return them.

export const nasDeviceCreateBodySchema = z.object({
  nasIdentifier: z
    .string()
    .regex(/^[A-Za-z0-9._-]{1,64}$/)
    .describe("NAS identifier, unique within the coproperty."),
  model: z.enum(["mikrotik", "unifi"]),
});

export const nasCredentialsSchema = z.object({
  id: z.string(),
  nasIdentifier: z.string(),
  apiKey: z.string().describe("Clear-text API key. Shown once; only its hash is stored."),
  radiusSecret: z.string().describe("Clear-text RADIUS shared secret. Shown once; stored encrypted."),
});

export const nasDeviceCreatedSchema = z.object({
  nas: nasCredentialsSchema,
});

export const nasApiKeyRotatedSchema = z.object({
  apiKey: z.string().describe("New clear-text API key. The previous key stops working immediately."),
});

export const nasRadiusSecretRotatedSchema = z.object({
  radiusSecret: z.string().describe("New clear-text RADIUS secret. The NAS and the daemon must be reconfigured together."),
});
