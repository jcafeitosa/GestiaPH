import { obligationsListSchema } from "@gestiaph/contracts/operations";
import { securityIncidentsListSchema } from "@gestiaph/contracts/security";
import { isCalendarDate } from "../lib/format.ts";
import { apiGet, apiPost } from "./client.ts";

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

export async function fetchVisitors() {
  return itemsOf(await apiGet("/v1/porteria/visitors"), isVisitorLog);
}

export async function fetchParcels() {
  return itemsOf(await apiGet("/v1/parcels/pending"), isParcelPending);
}
