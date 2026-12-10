import { apiGet, apiPost } from "@/api/client.ts";

export const STEP_CODES = ["account_linked", "tenant_created", "admin_invited", "units_imported", "sedes_configured"] as const;
export const CHECKLIST_ITEMS = ["admin_accepted", "units_checked", "sedes_checked", "go_live_reviewed"] as const;
export type StepCode = (typeof STEP_CODES)[number];
export type ChecklistItem = (typeof CHECKLIST_ITEMS)[number];

export type OnboardingStep = { step_code: StepCode; status: "pending" | "running" | "done" | "failed"; attempts: number; last_error_code: string | null };
export type OnboardingRun = {
  run: { id: string; account_id: string; status: "running" | "ready"; started_at: string; finished_at: string | null };
  steps: OnboardingStep[];
  checklist: { item_code: ChecklistItem; done_at: string }[];
};

/** POST /v1/platform/onboarding/runs. Idempotency-Key required; a replay returns the same run. */
export function startRun(accountId: string, idempotencyKey: string) {
  return apiPost<{ run: { id: string } }>("/v1/platform/onboarding/runs", { account_id: accountId }, { headers: { "Idempotency-Key": idempotencyKey } });
}

/** GET /v1/platform/onboarding/runs/:id. operator or support. */
export function fetchRun(id: string): Promise<OnboardingRun> {
  return apiGet<OnboardingRun>(`/v1/platform/onboarding/runs/${encodeURIComponent(id)}`);
}

/** POST .../steps/:code/retry. Idempotency-Key required. */
export function retryStep(runId: string, code: StepCode, idempotencyKey: string) {
  return apiPost(`/v1/platform/onboarding/runs/${encodeURIComponent(runId)}/steps/${code}/retry`, undefined, { headers: { "Idempotency-Key": idempotencyKey } });
}

export function markChecklist(runId: string, item: ChecklistItem) {
  return apiPost(`/v1/platform/onboarding/runs/${encodeURIComponent(runId)}/checklist/${item}`);
}

/** POST .../ready. 422 returns `missing` with the steps and checklist items still open. */
export function markReady(runId: string) {
  return apiPost<{ run: { id: string; status: string } }>(`/v1/platform/onboarding/runs/${encodeURIComponent(runId)}/ready`);
}
