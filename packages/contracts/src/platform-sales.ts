import { z } from "zod";

/**
 * Platform sales (M61, L0) and onboarding (M62) request and response shapes.
 * Mirrors apps/api/src/modules/platform/sales.ts, sales-proposals.ts and onboarding.ts. Keys are snake_case as emitted.
 */

export const LEAD_STAGES = ["new", "qualified", "proposal", "won", "lost"] as const;
export const LEAD_SOURCES = ["referral", "website", "partner", "event", "other"] as const;
export const SALES_PLAN_CODES = ["basic", "pro"] as const;
export const PROPOSAL_STATUSES = ["draft", "sent", "accepted", "rejected"] as const;
export const ONBOARDING_RUN_STATUSES = ["running", "ready", "failed", "cancelled"] as const;
/** Terminal outcomes an operator can close a stuck run with (#408): `cancelled` (abandoned) or `failed` (gave up on errors). */
export const ONBOARDING_CANCEL_OUTCOMES = ["cancelled", "failed"] as const;
export const ONBOARDING_STEP_CODES = [
  "account_linked",
  "tenant_created",
  "admin_invited",
  "units_imported",
  "sedes_configured",
  "payments_configured",
  "fiscal_configured",
  "users_invited",
  "migration_completed",
] as const;
export const ONBOARDING_STEP_STATUSES = ["pending", "running", "done", "failed", "cancelled"] as const;
export const ONBOARDING_CHECKLIST_ITEMS = ["admin_accepted", "units_checked", "sedes_checked", "go_live_reviewed"] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AMOUNT_MAX = 1_000_000_000_000;

// ---------- Leads ----------

/** POST /v1/platform/sales/leads. B2B: company_name is required. */
export const salesLeadCreateBodySchema = z.object({
  company_name: z.string().trim().min(2).max(200),
  contact_name: z.string().trim().min(2).max(120),
  contact_email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE),
  contact_phone: z.string().max(30).nullish(),
  source: z.enum(LEAD_SOURCES),
  /** Two uppercase letters. Defaults to CO when omitted or null. */
  country_code: z.string().regex(/^[A-Z]{2}$/).nullish(),
});

/** 201 body of POST /v1/platform/sales/leads. */
export const salesLeadCreatedSchema = z.object({
  lead: z.object({
    id: z.string().uuid(),
    company_name: z.string(),
    stage: z.enum(LEAD_STAGES),
    source: z.enum(LEAD_SOURCES),
    country_code: z.string(),
  }),
});

/** PATCH /v1/platform/sales/leads/:id/stage. `won` is rejected here (use the won endpoint). */
export const salesLeadStageBodySchema = z.object({
  stage: z.enum(LEAD_STAGES),
});

export const salesLeadStageChangedSchema = z.object({
  lead: z.object({
    id: z.string().uuid(),
    stage: z.enum(LEAD_STAGES),
  }),
});

/** POST /v1/platform/sales/leads/:id/won. Only a lead in `proposal` can be won. */
export const salesLeadWinBodySchema = z.object({
  plan_code: z.enum(SALES_PLAN_CODES),
});

/** 201 body of POST /v1/platform/sales/leads/:id/won: the M59 account starts in `provisioning`. */
export const salesLeadWonSchema = z.object({
  account: z.object({
    id: z.string().uuid(),
    status: z.literal("provisioning"),
    plan_code: z.enum(SALES_PLAN_CODES),
  }),
  lead: z.object({
    id: z.string().uuid(),
    stage: z.literal("won"),
  }),
});

/** GET /v1/platform/sales/pipeline query. */
export const salesPipelineQuerySchema = z.object({
  stage: z.enum(LEAD_STAGES).optional(),
});

/** A lead as listed in the pipeline. Contact PII is masked (T-5). */
export const salesMaskedLeadSchema = z.object({
  id: z.string().uuid(),
  company_name: z.string(),
  contact_name: z.string(),
  contact_email: z.string(),
  source: z.enum(LEAD_SOURCES),
  stage: z.enum(LEAD_STAGES),
  owner_id: z.string(),
  country_code: z.string(),
  created_at: z.string(),
});

export const salesPipelineSchema = z.object({
  stages: z.array(
    z.object({
      stage: z.enum(LEAD_STAGES),
      count: z.number().int().nonnegative(),
    }),
  ),
  /** At most 50 leads, newest first. */
  leads: z.array(salesMaskedLeadSchema),
});

// ---------- Proposals ----------

/** POST /v1/platform/sales/leads/:id/proposals. amount_minor is an integer from 0 to 10^12, or omitted. */
export const salesProposalCreateBodySchema = z.object({
  plan_code: z.enum(SALES_PLAN_CODES),
  amount_minor: z.number().int().min(0).max(AMOUNT_MAX).nullish(),
});

/** A proposal row. amount_minor is a string of digits so bigint values survive JSON. */
export const salesProposalSchema = z.object({
  id: z.string().uuid(),
  lead_id: z.string().uuid(),
  version: z.number().int().min(1),
  status: z.enum(PROPOSAL_STATUSES),
  plan_code: z.enum(SALES_PLAN_CODES),
  amount_minor: z.string().regex(/^\d+$/).nullable(),
  sent_at: z.string().nullable(),
  accepted_at: z.string().nullable(),
  created_at: z.string(),
});

export const salesProposalCreatedSchema = z.object({
  proposal: salesProposalSchema,
});

export const salesProposalListSchema = z.object({
  /** Newest version first. */
  proposals: z.array(salesProposalSchema),
});

/** PATCH /v1/platform/sales/proposals/:id/status. draft -> sent -> accepted | rejected. */
export const salesProposalStatusBodySchema = z.object({
  status: z.enum(PROPOSAL_STATUSES),
});

export const salesProposalStatusChangedSchema = z.object({
  proposal: salesProposalSchema,
});

/** POST /v1/platform/sales/leads/:id/contact-reveal. The reason is written to the audit row. */
export const salesContactRevealBodySchema = z.object({
  reason: z.string().trim().min(10).max(500),
});

export const salesContactRevealSchema = z.object({
  lead: z.object({
    id: z.string().uuid(),
    contact_name: z.string(),
    contact_email: z.string(),
    contact_phone: z.string().nullable(),
  }),
  revealed: z.literal(true),
});

// ---------- Onboarding ----------

/** POST /v1/platform/onboarding/runs. Also requires an Idempotency-Key header (8 to 128 characters). */
export const onboardingRunStartBodySchema = z.object({
  account_id: z.string().uuid(),
});

/**
 * Body of POST /v1/platform/onboarding/runs: 201 on a new run, 200 with replayed true when the same
 * Idempotency-Key is sent again. `status` is the run's current status (running or ready).
 */
export const onboardingRunStartedSchema = z.object({
  run: z.object({
    id: z.string().uuid(),
    account_id: z.string().uuid(),
    status: z.enum(ONBOARDING_RUN_STATUSES),
  }),
  replayed: z.boolean(),
});

/** GET /v1/platform/onboarding/runs/:id. Steps and checklist only, no free text. */
export const onboardingRunDetailSchema = z.object({
  run: z.object({
    id: z.string().uuid(),
    account_id: z.string().uuid(),
    status: z.enum(ONBOARDING_RUN_STATUSES),
    started_at: z.string(),
    finished_at: z.string().nullable(),
  }),
  steps: z.array(
    z.object({
      step_code: z.enum(ONBOARDING_STEP_CODES),
      status: z.enum(ONBOARDING_STEP_STATUSES),
      attempts: z.number().int().nonnegative(),
      last_error_code: z.string().nullable(),
    }),
  ),
  checklist: z.array(
    z.object({
      item_code: z.enum(ONBOARDING_CHECKLIST_ITEMS),
      done_at: z.string(),
    }),
  ),
  /** #301: latest real administrator acceptance (terms + DPA), if any. */
  administrator_acceptance: z
    .object({
      terms_version: z.string(),
      dpa_version: z.string(),
      accepted_by_user_id: z.string(),
      accepted_at: z.string(),
    })
    .nullable()
    .optional(),
});

/** POST /v1/onboarding/admin-invitation/accept: the invited administrator accepts terms + DPA. */
export const adminAcceptanceBodySchema = z.object({
  token: z.string().min(20).max(200),
  terms_version: z.string().min(1).max(32),
  dpa_version: z.string().min(1).max(32),
});

export const adminAcceptanceAcceptedSchema = z.object({
  accepted: z.literal(true),
  account_id: z.string().uuid(),
  terms_version: z.string(),
  dpa_version: z.string(),
});

/** POST /v1/platform/onboarding/runs/:id/steps/:code/retry. Requires an Idempotency-Key header. No body. */
export const onboardingStepRetriedSchema = z.object({
  step: z.object({
    step_code: z.enum(ONBOARDING_STEP_CODES),
    status: z.enum(ONBOARDING_STEP_STATUSES),
    attempts: z.number().int().nonnegative(),
    last_error_code: z.string().nullable(),
  }),
  replayed: z.boolean(),
});

/** POST /v1/platform/onboarding/runs/:id/checklist/:item. No body. */
export const onboardingChecklistItemSchema = z.object({
  checklist: z.object({
    item_code: z.enum(ONBOARDING_CHECKLIST_ITEMS),
    done: z.literal(true),
  }),
});

/**
 * Body of POST /v1/platform/onboarding/runs/:id/cancel (#408). Optional: absent means `cancelled`.
 * `failed` closes the run as failed; both leave the account in `provisioning` so a fresh run can start.
 */
export const onboardingRunCancelBodySchema = z.object({
  outcome: z.enum(ONBOARDING_CANCEL_OUTCOMES).optional(),
});

/** POST /v1/platform/onboarding/runs/:id/cancel. A repeat with the same outcome answers 200 replayed. */
export const onboardingRunCancelledSchema = z.object({
  run: z.object({
    id: z.string().uuid(),
    account_id: z.string().uuid(),
    status: z.enum(ONBOARDING_CANCEL_OUTCOMES),
  }),
  replayed: z.boolean(),
});

/** POST /v1/platform/onboarding/runs/:id/ready. No body. Succeeds only when every step and checklist item is complete. */
export const onboardingRunReadySchema = z.object({
  run: z.object({
    id: z.string().uuid(),
    account_id: z.string().uuid(),
    status: z.literal("ready"),
  }),
});
