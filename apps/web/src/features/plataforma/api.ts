import { ApiError, apiGet, apiPost } from "@/api/client.ts";

export type Coproperty = {
  id: string;
  display_name: string;
  country_code: string;
  management_company_id: string;
  created_at: string;
};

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
  const raw = await apiGet<{ coproperties?: unknown }>(
    `/v1/platform/coproperties?country_code=${PLATFORM_COUNTRY_CODE}&limit=50`,
  );
  if (!Array.isArray(raw.coproperties)) {
    throw new Error("Respuesta inesperada de /v1/platform/coproperties");
  }
  return raw.coproperties as Coproperty[];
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
