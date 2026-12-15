/**
 * L0 platform routes: ops (health, incidents, flags, job retries), clients, finance (invoices, credit notes, MRR),
 * coproperty listings, compliance support-session log and support sessions. Schemas mirror the handlers in
 * apps/api/src/modules/platform (ops.ts, clients.ts, billing.ts, handlers.ts, compliance.ts) exactly:
 * snake_case keys, the trimming each handler applies, and the strict/lenient body rules.
 */
import { z } from "zod";
import { emissionRecordSchema, preInvoiceSchema } from "./fiscal.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const COUNTRY_RE = /^[A-Z]{2}$/;

const uuid = z.string().regex(UUID_RE);
const reasonField = z.string().trim().min(10).max(500);
/** Query `limit`: digits only, 1 to 100 (every platform list uses the same cap). */
const limitQuery = z
  .string()
  .regex(/^\d+$/)
  .refine((value) => Number(value) >= 1 && Number(value) <= 100, { message: "limit debe estar entre 1 y 100." });

// ---------------------------------------------------------------------------------------------------------------------
// Ops (M63)
// ---------------------------------------------------------------------------------------------------------------------

export const SEVERITIES = ["sev1", "sev2", "sev3", "sev4"] as const;
export const INCIDENT_STATUSES = ["open", "investigating", "resolved"] as const;
export const JOB_CODES = ["retention_purge", "counts_refresh", "outbox_relay"] as const;

/** GET /v1/platform/ops/health: service states and the latest run status per job. No payloads (RN-3). */
export const platformHealthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  services: z.array(
    z.object({
      name: z.enum(["api", "database", "mqtt", "wompi"]),
      status: z.enum(["ok", "error", "timeout", "unknown"]),
    }),
  ),
  jobs: z.array(
    z.object({
      job_code: z.enum(JOB_CODES),
      status: z.enum(["queued", "running", "succeeded", "failed", "none"]),
    }),
  ),
});

/** POST /v1/platform/ops/incidents. Extra keys are ignored by the handler. */
export const openIncidentBodySchema = z.object({
  severity: z.enum(SEVERITIES),
  title: z.string().trim().min(3).max(120),
});

export const openIncidentResponseSchema = z.object({
  incident: z.object({
    id: uuid,
    severity: z.enum(SEVERITIES),
    title: z.string(),
    status: z.literal("open"),
    owner_id: z.null(),
  }),
});

/** PATCH /v1/platform/ops/incidents/:id. `open` is not a target. Owner and root cause are checked by the RN-1 rules. */
export const moveIncidentBodySchema = z.object({
  status: z.enum(["investigating", "resolved"]),
  owner_id: z.string().min(1).max(64).optional(),
  root_cause: z.string().nullable().optional(),
});

export const moveIncidentResponseSchema = z.object({
  incident: z.object({
    id: uuid,
    status: z.enum(["investigating", "resolved"]),
    owner_id: z.string(),
    root_cause: z.string().nullable(),
  }),
});

/** PATCH /v1/platform/ops/flags/:key. `confirm_global` must equal the key for a global flag (C-1). */
export const setFlagBodySchema = z.object({
  value: z.string().min(1).max(64),
  reason: reasonField,
  expected_version: z.number().int().min(1),
  confirm_global: z.string().optional(),
});

export const setFlagResponseSchema = z.object({
  flag: z.object({
    key: z.string(),
    scope: z.enum(["global", "tenant"]),
    value: z.string(),
    version: z.number().int(),
  }),
});

/** POST /v1/platform/ops/jobs/:code/retry (no body). */
export const retryJobResponseSchema = z.object({
  run: z.object({
    id: uuid,
    job_code: z.enum(JOB_CODES),
    status: z.literal("queued"),
  }),
});

// ---------------------------------------------------------------------------------------------------------------------
// Clients (M59)
// ---------------------------------------------------------------------------------------------------------------------

export const ACCOUNT_KINDS = ["management_company", "coproperty"] as const;
/** Ordered by lifecycle. `provisioning` is set by a won sales lead (M59 RN-2) and cleared by the M62 onboarding run. */
export const ACCOUNT_STATUSES = ["provisioning", "active", "suspended", "closing", "closed"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** GET /v1/platform/clients query: status and kind filters, limit 1 to 100 (default 50). */
export const clientsListQuerySchema = z.object({
  status: z.enum(ACCOUNT_STATUSES).optional(),
  kind: z.enum(ACCOUNT_KINDS).optional(),
  limit: limitQuery.optional(),
});

export const clientSchema = z.object({
  id: uuid,
  kind: z.enum(ACCOUNT_KINDS),
  ref_id: z.string(),
  status: z.enum(ACCOUNT_STATUSES),
  plan_code: z.string(),
  country_code: z.string(),
  created_at: z.string(),
});

export type ClientAccount = z.infer<typeof clientSchema>;

export const clientsListResponseSchema = z.object({
  clients: z.array(clientSchema),
});

export const clientResponseSchema = z.object({
  client: clientSchema,
});

/** POST /v1/platform/clients/:id/suspend and /reactivate. The reason is required. */
export const clientStatusBodySchema = z.object({
  reason: reasonField,
});

export const clientStatusResponseSchema = z.object({
  client: z.object({
    id: uuid,
    status: z.enum(["active", "suspended"]),
  }),
});

// ---------------------------------------------------------------------------------------------------------------------
// Coproperty listings (platform and platform_finance)
// ---------------------------------------------------------------------------------------------------------------------

/** GET /v1/platform/coproperties query. */
export const platformCopropertiesQuerySchema = z.object({
  country_code: z.string().regex(COUNTRY_RE),
  limit: limitQuery.optional(),
});

export const platformCopropertiesResponseSchema = z.object({
  country_code: z.string(),
  coproperties: z.array(
    z.object({
      id: uuid,
      display_name: z.string(),
      country_code: z.string(),
      management_company_id: uuid,
      created_at: z.string(),
    }),
  ),
});

/** GET /v1/platform/finance/coproperties query. */
export const financeCopropertiesQuerySchema = z.object({
  country_code: z.string().regex(COUNTRY_RE),
});

export const financeCopropertiesResponseSchema = z.object({
  country_code: z.string(),
  coproperties: z.number().int().nonnegative(),
});

/** Minor units cross JSON as a number when safe, or a decimal string for a bigint above 2^53. */
const minorUnitsJson = z.union([z.number().int(), z.string().regex(/^\d+$/)]);

// ---------------------------------------------------------------------------------------------------------------------
// Finance (M60)
// ---------------------------------------------------------------------------------------------------------------------

export const invoiceSchema = z.object({
  id: uuid,
  number: z.string(),
  account_id: uuid,
  period: z.string().regex(PERIOD_RE),
  subtotal_minor: minorUnitsJson,
  tax_minor: minorUnitsJson,
  total_minor: minorUnitsJson,
  currency: z.string(),
  country_code: z.string(),
  plan_code: z.string(),
  issued_at: z.string(),
});

/** GET /v1/platform/finance/invoices query. */
export const invoicesListQuerySchema = z.object({
  account_id: uuid.optional(),
  period: z.string().regex(PERIOD_RE).optional(),
  limit: limitQuery.optional(),
});

export const invoicesListResponseSchema = z.object({
  invoices: z.array(invoiceSchema),
});

/** POST /v1/platform/finance/invoices. Strict: resident or card fields are refused (422 unknown_field). Needs an Idempotency-Key header. */
export const issueInvoiceBodySchema = z.strictObject({
  account_id: uuid,
  period: z.string().regex(PERIOD_RE),
});

/** 201 for a new invoice, 200 with replayed: true when the Idempotency-Key was already used. */
export const issueInvoiceResponseSchema = z.object({
  invoice: invoiceSchema,
  replayed: z.boolean(),
});

/** POST /v1/platform/finance/credit-notes. Strict. Needs an Idempotency-Key header. */
export const creditNoteBodySchema = z.strictObject({
  invoice_id: uuid,
  reason: reasonField,
  /**
   * Partial credit in minor units. Omitted = the whole remaining balance of the invoice.
   * Several notes may exist for one invoice; their sum never exceeds its total (#400).
   */
  amount_minor: z.number().int().positive().optional(),
});

/**
 * 201 with amount_minor for a new credit note. A replay (200, replayed: true) returns only invoice_id,
 * so amount_minor is optional here.
 */
export const creditNoteResponseSchema = z.object({
  credit_note: z.object({
    invoice_id: uuid,
    amount_minor: minorUnitsJson.optional(),
  }),
  replayed: z.boolean(),
});

/** GET /v1/platform/finance/mrr query: the period is required. */
export const mrrQuerySchema = z.object({
  period: z.string().regex(PERIOD_RE),
});

export const mrrResponseSchema = z.object({
  period: z.string(),
  currency: z.string(),
  net_minor: minorUnitsJson,
  breakdown: z.array(
    z.object({
      country_code: z.string(),
      plan_code: z.string(),
      invoices: z.number().int().nonnegative(),
      total_minor: minorUnitsJson,
      credited_minor: minorUnitsJson,
      net_minor: minorUnitsJson,
    }),
  ),
});

/**
 * FE ledger of the platform issuer (M60, #297): one factura document per invoice and one
 * nota_credito per credit note. Money inside pre_invoice crosses JSON as decimal strings
 * (the fiscal wire codec); emission_record is the portal record once registrada.
 */
export const platformFiscalDocumentSchema = z.object({
  id: uuid,
  invoice_id: uuid,
  credit_note_id: uuid.nullable(),
  document_type: z.enum(["factura", "nota_credito"]),
  state: z.enum(["pendente_configuracao", "a_emitir", "registrada", "faturada", "anulada"]),
  reason: z.string().nullable(),
  pre_invoice: preInvoiceSchema.nullable(),
  emission_record: emissionRecordSchema.nullable(),
  created_at: z.string(),
});

/** GET /v1/platform/finance/fe-documents query: the invoice is required. */
export const feDocumentsQuerySchema = z.object({
  invoice_id: uuid,
});

export const feDocumentsResponseSchema = z.object({
  documents: z.array(platformFiscalDocumentSchema),
});

/** POST /v1/platform/finance/fe-documents/:id/register body. Strict: the operator and the
 * non-contingency flags come from the session, never from the body. */
export const registerFiscalDocumentBodySchema = z.strictObject({
  prefix: z.string().regex(/^[A-Z0-9]{1,4}$/),
  consecutive: z.string().regex(/^\d{1,12}$/),
  cufe: z.string().regex(/^[0-9a-f]{96}$/),
  xmlSha256: z.string().regex(/^[0-9a-f]{64}$/),
  pdfSha256: z.string().regex(/^[0-9a-f]{64}$/),
  issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const registerFiscalDocumentResponseSchema = z.object({
  document: platformFiscalDocumentSchema,
});

// ---------------------------------------------------------------------------------------------------------------------
// Compliance and support sessions (PLAT-15, PLAT-16)
// ---------------------------------------------------------------------------------------------------------------------

export const supportSessionRowSchema = z.object({
  id: uuid,
  operator_user_id: z.string(),
  coproperty_id: uuid,
  reason: z.string(),
  started_at: z.string(),
  expires_at: z.string(),
});

/** GET /v1/platform/compliance/support-sessions query. */
export const complianceSupportSessionsQuerySchema = z.object({
  limit: limitQuery.optional(),
});

export const complianceSupportSessionsResponseSchema = z.object({
  support_sessions: z.array(supportSessionRowSchema),
});

/** POST /v1/platform/support-sessions. coproperty_id must be a UUID v4 (no trimming, as the handler). */
export const startSupportSessionBodySchema = z.object({
  coproperty_id: z.string().regex(UUID_V4_RE),
  reason: reasonField,
  /** #304: open the audited session as break-glass (requires support_break_glass). */
  break_glass: z.boolean().optional(),
});

/** GET /v1/platform/support-sessions/active query. Own unexpired sessions only (B1.2). */
export const activeSupportSessionsQuerySchema = z.object({
  limit: limitQuery.optional(),
});

export const activeSupportSessionsResponseSchema = z.object({
  support_sessions: z.array(
    supportSessionRowSchema.extend({
      /** #304: break-glass session (full PII), allowed only with the support_break_glass grant. */
      break_glass: z.boolean(),
    }),
  ),
});

export const startSupportSessionResponseSchema = z.object({
  support_session: z.object({
    coproperty_id: uuid,
    country_code: z.string().regex(COUNTRY_RE),
    reason: z.string(),
    expires_at: z.string(),
    break_glass: z.boolean(),
    operator: z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
    }),
  }),
});
