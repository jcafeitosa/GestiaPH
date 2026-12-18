import { ApiError, apiGetParsed, apiPost } from "@/api/client.ts";
import {
  activeSupportSessionsResponseSchema,
  clientStatusResponseSchema,
  clientsListResponseSchema,
  complianceSupportSessionsResponseSchema,
  platformCopropertiesResponseSchema,
  startSupportSessionResponseSchema,
  type ClientAccount,
} from "@gestiaph/contracts/platform-ops";
import type { z } from "zod";
import { complianceSupportSessionsPath } from "./support-access.ts";

/** Re-exported for the pages; the shape is derived from the M59 contract, never kept by hand. */
export type { ClientAccount };

export type Coproperty = z.infer<typeof platformCopropertiesResponseSchema>["coproperties"][number];

export type SupportSession = z.infer<typeof startSupportSessionResponseSchema>["support_session"];
export type ActiveSupportSession = z.infer<
  typeof activeSupportSessionsResponseSchema
>["support_sessions"][number];

/** The platform console lists Colombia only (es-CO). The API requires an explicit country. */
export const PLATFORM_COUNTRY_CODE = "CO";

/** Only the fields the page reads are checked at the boundary; the rest is trusted from the API contract. */
export async function fetchCoproperties(): Promise<Coproperty[]> {
  const raw = await apiGetParsed(
    `/v1/platform/coproperties?country_code=${PLATFORM_COUNTRY_CODE}&limit=50`,
    platformCopropertiesResponseSchema,
  );
  return raw.coproperties;
}

export async function createSupportSession(
  coproperty_id: string,
  reason: string,
): Promise<SupportSession> {
  const raw = await apiPost("/v1/platform/support-sessions", { coproperty_id, reason });
  const parsed = startSupportSessionResponseSchema.safeParse(raw);
  if (!parsed.success) throw new Error("Respuesta inesperada de /v1/platform/support-sessions");
  return parsed.data.support_session;
}

/** Client errors (4xx) will not change on retry; only server and network failures are retried. */
export function retryOnServerError(failureCount: number, error: unknown): boolean {
  return !(error instanceof ApiError && error.status < 500) && failureCount < 2;
}

export type ClientStatusFilter = ClientAccount["status"] | "";

/** GET /v1/platform/clients. Every L0 role may read; the list never carries tenant fields. */
export async function fetchClients(status: ClientStatusFilter): Promise<ClientAccount[]> {
  const query = status ? `&status=${encodeURIComponent(status)}` : "";
  const raw = await apiGetParsed(`/v1/platform/clients?limit=100${query}`, clientsListResponseSchema);
  return raw.clients;
}

/** POST /v1/platform/clients/:id/<action>. platform_operator only; `reason` is 10 to 500 characters. */
export async function changeClientStatus(
  id: string,
  action: "suspend" | "reactivate" | "begin-closing" | "finish-closing",
  reason: string,
): Promise<{ id: string; status: ClientAccount["status"] }> {
  const raw = await apiPost(`/v1/platform/clients/${encodeURIComponent(id)}/${action}`, { reason });
  const parsed = clientStatusResponseSchema.safeParse(raw);
  if (!parsed.success) throw new Error("Respuesta inesperada al cambiar el estado del cliente");
  return parsed.data.client;
}

/** GET /v1/platform/support-sessions/active. Own unexpired sessions; operator or support only. */
export async function fetchActiveSupportSessions(): Promise<ActiveSupportSession[]> {
  const raw = await apiGetParsed(
    "/v1/platform/support-sessions/active?limit=50",
    activeSupportSessionsResponseSchema,
  );
  return raw.support_sessions;
}

export type ComplianceSupportSession = z.infer<
  typeof complianceSupportSessionsResponseSchema
>["support_sessions"][number];

/** GET /v1/platform/compliance/support-sessions. Audit log; platform_compliance only (segregation, D16 read-only pilot). */
export async function fetchComplianceSupportSessions(limit = 50): Promise<ComplianceSupportSession[]> {
  const raw = await apiGetParsed(
    complianceSupportSessionsPath(limit),
    complianceSupportSessionsResponseSchema,
  );
  return raw.support_sessions;
}
