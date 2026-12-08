import {
  obligationsListSchema,
  pqrsListSchema,
} from "@gestiaph/contracts/operations";
import { reservationsListSchema } from "@gestiaph/contracts/reservations";
import { workTasksListSchema } from "@gestiaph/contracts/workforce";
import { securityIncidentsListSchema } from "@gestiaph/contracts/security";
import { apiGet, apiPost } from "./client.ts";

export async function fetchObligations() {
  const raw = await apiGet<unknown>("/v1/obligations");
  return obligationsListSchema.parse(raw);
}

export async function fetchPqrs() {
  const raw = await apiGet<unknown>("/v1/pqrs");
  return pqrsListSchema.parse(raw);
}

export async function createPqrs(subject: string, type_code?: string) {
  return apiPost<{ pqrs: unknown }>("/v1/pqrs", { subject, type_code });
}

export async function fetchReservations() {
  const raw = await apiGet<unknown>("/v1/reservations");
  return reservationsListSchema.parse(raw);
}

export async function createReservation(payload: {
  area_id: string;
  unit_id: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
}) {
  return apiPost<{ reservation: unknown }>("/v1/reservations", payload);
}

export async function fetchWorkTasks() {
  const raw = await apiGet<unknown>("/v1/workforce/tasks");
  return workTasksListSchema.parse(raw);
}

export async function fetchSecurityIncidents() {
  const raw = await apiGet<unknown>("/v1/security/incidents");
  return securityIncidentsListSchema.parse(raw);
}

export async function createSecurityIncident(payload: {
  kind: string;
  severity: string;
  summary: string;
}) {
  return apiPost<{ incident: unknown }>("/v1/security/incidents", payload);
}

export async function fetchSacTickets() {
  return apiGet<{ items: unknown[] }>("/v1/sac/tickets");
}

export async function fetchVisitors() {
  return apiGet<{ items: unknown[] }>("/v1/porteria/visitors");
}

export async function fetchParcels() {
  return apiGet<{ items: unknown[] }>("/v1/parcels/pending");
}