import { z } from "zod";

export const securityIncidentSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  kind: z.enum(["novedad", "incidente", "hallazgo", "entrega_turno"]),
  severity: z.enum(["low", "medium", "high", "critical"]),
  summary: z.string(),
  status: z.enum([
    "radicado",
    "en_investigacion",
    "en_tramite",
    "cerrado",
    "archivado",
  ]),
  created_at: z.string(),
});

export const securityIncidentsListSchema = z.object({
  items: z.array(securityIncidentSchema),
});

/** POST /v1/security/incidents. The summary is trimmed and needs at least 5 characters. */
export const securityIncidentCreateBodySchema = z.object({
  kind: z.enum(["novedad", "incidente", "hallazgo", "entrega_turno"]),
  severity: z.enum(["low", "medium", "high", "critical"]),
  summary: z.string().trim().min(5),
});

export const securityIncidentCreateResponseSchema = z.object({
  incident: securityIncidentSchema,
});

export const securityAlertKindValues = ["panic", "emergency_broadcast"] as const;

/**
 * POST /v1/security/alerts. Any member may press panic; emergency_broadcast needs a porteria, staff or admin_ph role
 * and a non-empty message. message (max 280) and location (max 120) are optional and trimmed; blank means null.
 */
export const securityAlertBodySchema = z
  .object({
    kind: z.enum(securityAlertKindValues),
    message: z.string().max(280).nullish(),
    location: z.string().max(120).nullish(),
  })
  .refine((body) => body.kind !== "emergency_broadcast" || (body.message ?? "").trim().length > 0, {
    message: "message_required",
    path: ["message"],
  });

export const securityAlertCreatedSchema = z.object({
  id: z.string(),
  kind: z.enum(securityAlertKindValues),
  createdAt: z.string(),
});
