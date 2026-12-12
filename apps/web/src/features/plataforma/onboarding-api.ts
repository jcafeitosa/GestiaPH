import { apiGet, apiPost } from "@/api/client.ts";

export const STEP_CODES = ["account_linked", "tenant_created", "admin_invited", "units_imported", "sedes_configured"] as const;
export const CHECKLIST_ITEMS = ["admin_accepted", "units_checked", "sedes_checked", "go_live_reviewed"] as const;
/** Server routes (apps/api/src/app.ts 586-592): start and retry carry an Idempotency-Key; reads are GET. */
export const ONBOARDING_ROUTES = {
  start: { method: "POST", path: "/v1/platform/onboarding/runs", idempotent: true },
  read: { method: "GET", path: (id: string) => `/v1/platform/onboarding/runs/${encodeURIComponent(id)}`, idempotent: false },
  retry: { method: "POST", path: (runId: string, code: string) => `/v1/platform/onboarding/runs/${encodeURIComponent(runId)}/steps/${code}/retry`, idempotent: true },
  checklist: { method: "POST", path: (runId: string, item: string) => `/v1/platform/onboarding/runs/${encodeURIComponent(runId)}/checklist/${item}`, idempotent: false },
  ready: { method: "POST", path: (runId: string) => `/v1/platform/onboarding/runs/${encodeURIComponent(runId)}/ready`, idempotent: false },
} as const;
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
  return apiPost<{ run: { id: string } }>(ONBOARDING_ROUTES.start.path, { account_id: accountId }, { headers: { "Idempotency-Key": idempotencyKey } });
}

/** GET /v1/platform/onboarding/runs/:id. operator or support. */
export function fetchRun(id: string): Promise<OnboardingRun> {
  return apiGet<OnboardingRun>(ONBOARDING_ROUTES.read.path(id));
}

/** POST .../steps/:code/retry. Idempotency-Key required. */
export function retryStep(runId: string, code: StepCode, idempotencyKey: string) {
  return apiPost(ONBOARDING_ROUTES.retry.path(runId, code), undefined, { headers: { "Idempotency-Key": idempotencyKey } });
}

export function markChecklist(runId: string, item: ChecklistItem) {
  return apiPost(ONBOARDING_ROUTES.checklist.path(runId, item));
}

/** POST .../ready. 422 returns `missing` with the steps and checklist items still open. */
export function markReady(runId: string) {
  return apiPost<{ run: { id: string; status: string } }>(ONBOARDING_ROUTES.ready.path(runId));
}
