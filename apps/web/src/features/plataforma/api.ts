import { ApiError, apiGetParsed, apiPost } from "@/api/client.ts";
import {
  clientStatusResponseSchema,
  clientsListResponseSchema,
  platformCopropertiesResponseSchema,
  type ClientAccount,
} from "@gestiaph/contracts/platform-ops";
import type { z } from "zod";

/** Re-exported for the pages; the shape is derived from the M59 contract, never kept by hand. */
export type { ClientAccount };

export type Coproperty = z.infer<typeof platformCopropertiesResponseSchema>["coproperties"][number];

export type SupportSession = {
  coproperty_id: string;
  country_code: string;
  reason: string;
  operator: { id: string; name: string; email: string };
};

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
  const raw = await apiPost<{ support_session?: SupportSession }>("/v1/platform/support-sessions", {
    coproperty_id,
    reason,
  });
  const session = raw.support_session;
  if (!session || typeof session.coproperty_id !== "string" || typeof session.operator?.name !== "string") {
    throw new Error("Respuesta inesperada de /v1/platform/support-sessions");
  }
  return session;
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

/** POST /v1/platform/clients/:id/suspend or /reactivate. platform_operator only; `reason` is 10 to 500 characters. */
export async function changeClientStatus(
  id: string,
  action: "suspend" | "reactivate",
  reason: string,
): Promise<{ id: string; status: ClientAccount["status"] }> {
  const raw = await apiPost(`/v1/platform/clients/${encodeURIComponent(id)}/${action}`, { reason });
  const parsed = clientStatusResponseSchema.safeParse(raw);
  if (!parsed.success) throw new Error("Respuesta inesperada al cambiar el estado del cliente");
  return parsed.data.client;
}
