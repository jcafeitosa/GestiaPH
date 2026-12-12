import { apiGet, apiPatch, apiPost } from "@/api/client.ts";

export const LEAD_STAGES = ["new", "qualified", "proposal", "won", "lost"] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];
export const LEAD_SOURCES = ["referral", "website", "partner", "event", "other"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];
export const PLAN_CODES = ["basic", "pro"] as const;

/** Server routes (apps/api/src/app.ts) for the sales funnel, one place for paths and methods. */
export const SALES_ROUTES = {
  pipeline: { method: "GET", path: "/v1/platform/sales/pipeline" },
  createLead: { method: "POST", path: "/v1/platform/sales/leads" },
  moveLead: { method: "PATCH", path: (id: string) => `/v1/platform/sales/leads/${encodeURIComponent(id)}/stage` },
  winLead: { method: "POST", path: (id: string) => `/v1/platform/sales/leads/${encodeURIComponent(id)}/won` },
} as const;

export type PipelineLead = {
  id: string;
  company_name: string;
  contact_name: string;
  contact_email: string;
  source: LeadSource;
  stage: LeadStage;
  owner_id: string;
  country_code: string;
  created_at: string;
};

export type Pipeline = { stages: { stage: LeadStage; count: number }[]; leads: PipelineLead[] };

/** GET /v1/platform/sales/pipeline. Contacts arrive masked; the full e-mail is never listed. */
export function fetchPipeline(): Promise<Pipeline> {
  return apiGet<Pipeline>(SALES_ROUTES.pipeline.path);
}

export type NewLead = {
  company_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  source: LeadSource;
};

/** POST /v1/platform/sales/leads. 422 for a missing company or a bad e-mail; 409 for a duplicate. */
export function createLead(input: NewLead) {
  return apiPost<{ lead: { id: string } }>(SALES_ROUTES.createLead.path, input);
}

/** PATCH /v1/platform/sales/leads/:id/stage. */
export function moveLead(id: string, stage: LeadStage) {
  return apiPatch<{ lead: { id: string; stage: LeadStage } }>(SALES_ROUTES.moveLead.path(id), { stage });
}

/** POST /v1/platform/sales/leads/:id/won. The lead must be in proposal; the account opens in provisioning. */
export function winLead(id: string, plan: (typeof PLAN_CODES)[number]) {
  return apiPost<{ account: { id: string; status: string }; lead: { id: string; stage: LeadStage } }>(
    SALES_ROUTES.winLead.path(id),
    { plan_code: plan },
  );
}
