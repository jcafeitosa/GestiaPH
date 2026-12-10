import {
  obligationsListSchema,
  pqrsListSchema,
} from "@gestiaph/contracts/operations";
import { reservationsListSchema } from "@gestiaph/contracts/reservations";
import { workTasksListSchema } from "@gestiaph/contracts/workforce";
import { securityIncidentsListSchema } from "@gestiaph/contracts/security";
import { isCalendarDate } from "../lib/format.ts";
import { apiGet, apiPost } from "./client.ts";

export type SacTicket = {
  id: string;
  subject: string;
  status: "open" | "escalated";
};

export type VisitorLog = {
  id: string;
  visitor_name: string;
  checked_in_at: string;
};

export type ParcelPending = {
  id: string;
  recipient_unit: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSacTicket(value: unknown): value is SacTicket {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.subject === "string" &&
    (value.status === "open" || value.status === "escalated")
  );
}

function isVisitorLog(value: unknown): value is VisitorLog {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.visitor_name === "string" &&
    typeof value.checked_in_at === "string"
  );
}

function isParcelPending(value: unknown): value is ParcelPending {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.recipient_unit === "string"
  );
}

/** Checks `{ items: T[] }` at runtime; these endpoints have no zod schema in @gestiaph/contracts yet. */
function itemsOf<T>(
  raw: unknown,
  isItem: (value: unknown) => value is T,
): { items: T[] } {
  if (isRecord(raw) && Array.isArray(raw.items) && raw.items.every(isItem)) {
    return { items: raw.items };
  }
  throw new Error("Respuesta con forma inesperada");
}

export async function fetchObligations() {
  const parsed = obligationsListSchema.parse(await apiGet("/v1/obligations"));
  if (!parsed.items.every((item) => isCalendarDate(item.due_date))) {
    throw new Error("Respuesta con forma inesperada");
  }
  return parsed;
}

export async function fetchPqrs() {
  const raw = await apiGet("/v1/pqrs");
  return pqrsListSchema.parse(raw);
}

export async function createPqrs(subject: string): Promise<void> {
  await apiPost("/v1/pqrs", { subject });
}

export async function fetchReservations() {
  const raw = await apiGet("/v1/reservations");
  return reservationsListSchema.parse(raw);
}

export async function fetchWorkTasks() {
  const raw = await apiGet("/v1/workforce/tasks");
  return workTasksListSchema.parse(raw);
}

export async function fetchSecurityIncidents() {
  const raw = await apiGet("/v1/security/incidents");
  return securityIncidentsListSchema.parse(raw);
}

export async function createSecurityIncident(payload: {
  kind: string;
  severity: string;
  summary: string;
}): Promise<void> {
  await apiPost("/v1/security/incidents", payload);
}

export async function fetchSacTickets() {
  return itemsOf(await apiGet("/v1/sac/tickets"), isSacTicket);
}

export async function fetchVisitors() {
  return itemsOf(await apiGet("/v1/porteria/visitors"), isVisitorLog);
}

export async function fetchParcels() {
  return itemsOf(await apiGet("/v1/parcels/pending"), isParcelPending);
}
