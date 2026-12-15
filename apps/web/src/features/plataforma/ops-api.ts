import { apiGet, apiPatch, apiPost } from "@/api/client.ts";

export const JOB_CODES = ["retention_purge", "counts_refresh", "outbox_relay"] as const;
export type JobCode = (typeof JOB_CODES)[number];
export const SEVERITIES = ["sev1", "sev2", "sev3", "sev4"] as const;

export type Health = {
  status: "ok" | "degraded";
  services: { name: "api" | "database" | "mqtt" | "wompi"; status: "ok" | "error" | "timeout" | "unknown" }[];
  jobs: { job_code: JobCode; status: "queued" | "running" | "succeeded" | "failed" | "none" }[];
};

/** GET /v1/platform/ops/health. operator, support or compliance. States only; no payloads. */
export function fetchHealth(): Promise<Health> {
  return apiGet<Health>("/v1/platform/ops/health");
}

export function openIncident(severity: (typeof SEVERITIES)[number], title: string) {
  return apiPost<{ incident: { id: string } }>("/v1/platform/ops/incidents", { severity, title });
}

export function moveIncident(
  id: string,
  body: { status: "investigating" | "resolved"; owner_id?: string; root_cause?: string },
) {
  return apiPatch<{ incident: { id: string; status: string } }>(`/v1/platform/ops/incidents/${encodeURIComponent(id)}`, body);
}

/** PATCH /v1/platform/ops/flags/:key. `confirm_global` must equal the key for a global flag. */
export function setFlag(
  key: string,
  body: { value: string; reason: string; expected_version: number; confirm_global?: string },
) {
  return apiPatch<{ flag: { key: string; version: number } }>(`/v1/platform/ops/flags/${encodeURIComponent(key)}`, body);
}

export function retryJob(code: JobCode) {
  return apiPost<{ run: { id: string; status: string } }>(`/v1/platform/ops/jobs/${code}/retry`);
}
