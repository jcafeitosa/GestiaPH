import { fetchSecurityIncidents } from "@/api/operations.ts";

export const porteriaKeys = {
  visitors: ["porteria", "visitors"] as const,
  parcels: ["porteria", "parcels"] as const,
  incidents: ["porteria", "incidents"] as const,
};

export const incidentKinds = ["novedad", "incidente", "hallazgo", "entrega_turno"] as const;
export const incidentSeverities = ["low", "medium", "high", "critical"] as const;

export type IncidentKind = (typeof incidentKinds)[number];
export type IncidentSeverity = (typeof incidentSeverities)[number];
export type SecurityIncident = Awaited<ReturnType<typeof fetchSecurityIncidents>>["items"][number];
