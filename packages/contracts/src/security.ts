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