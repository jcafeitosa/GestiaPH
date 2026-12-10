import { apiPost } from "@/api/client.ts";
import { fetchSecurityIncidents } from "@/api/operations.ts";
import type { WalkInVisitorInput } from "@gestiaph/contracts/id-document";

/** POST /v1/porteria/visits for a walk-in. The body is the API allow-list only; the answer is not needed by the screen. */
export async function registerWalkInVisit(body: WalkInVisitorInput): Promise<void> {
  await apiPost("/v1/porteria/visits", body);
}

export const porteriaKeys = {
  visitors: (copropertyId: string | null) => ["porteria", copropertyId, "visitors"] as const,
  parcels: (copropertyId: string | null) => ["porteria", copropertyId, "parcels"] as const,
  incidents: (copropertyId: string | null) => ["porteria", copropertyId, "incidents"] as const,
  guestWifi: (copropertyId: string | null) => ["porteria", copropertyId, "guest-wifi"] as const,
};

export const incidentKinds = ["novedad", "incidente", "hallazgo", "entrega_turno"] as const;
export const incidentSeverities = ["low", "medium", "high", "critical"] as const;

export type IncidentKind = (typeof incidentKinds)[number];
export type IncidentSeverity = (typeof incidentSeverities)[number];
export type SecurityIncident = Awaited<ReturnType<typeof fetchSecurityIncidents>>["items"][number];
