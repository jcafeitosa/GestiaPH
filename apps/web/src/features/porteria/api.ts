import { apiGet, apiPost } from "@/api/client.ts";
import { fetchSecurityIncidents } from "@/api/operations.ts";
import type { WalkInVisitorInput } from "@gestiaph/contracts/id-document";

/** POST /v1/porteria/visits for a walk-in. The body is the API allow-list only; the answer is not needed by the screen. */
export async function registerWalkInVisit(body: WalkInVisitorInput): Promise<void> {
  await apiPost("/v1/porteria/visits", body);
}

/** An open visit at the gate: a walk-in not yet out, or a pre-authorized visit checked in. No document data. */
export type OpenVisit = {
  id: string;
  kind: "walk_in" | "pre_registered";
  status: "checked_in";
  unit_id: string | null;
  visitor_name: string;
  destination: string | null;
  checked_in_at: string;
};

/** GET /v1/porteria/visits/open (portería and admin). */
export async function fetchOpenVisits(): Promise<OpenVisit[]> {
  const res = await apiGet<{ items: OpenVisit[] }>("/v1/porteria/visits/open");
  return res.items;
}

/** POST /v1/porteria/visits/:id/check-out. A repeated call is answered with the original instant, so retrying is safe. */
export async function checkOutVisit(id: string): Promise<void> {
  await apiPost(`/v1/porteria/visits/${encodeURIComponent(id)}/check-out`);
}

export const porteriaKeys = {
  openVisits: (copropertyId: string | null) => ["porteria", copropertyId, "open-visits"] as const,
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
