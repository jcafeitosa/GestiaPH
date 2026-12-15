// M13 fiscal routes (DIAN manual provider). Contract only: no table here.
// Provider is chosen per issuer (platform, administradora, condominio).
// CUFE/CUDE = SHA-384 (96 lowercase hex, Anexo 1.9 §11.2/§11.4).
// XML/PDF hashes = SHA-256 (64 hex).
// RN-5: rejection never bills; RN-6: production flag must be on; RN-23: fee kind never invoiceable.
import { z } from "zod";

/** Emission queue item states per the manual DIAN flow. */
export const fiscalQueueStateValues = ["a_emitir", "contingencia", "registrada", "faturada", "cancelada"] as const;
export const fiscalQueueStateSchema = z.enum(fiscalQueueStateValues);
export type FiscalQueueState = z.infer<typeof fiscalQueueStateSchema>;

/** Issuer scope for FE: platform, administradora, or condominio. */
export const issuerScopeValues = ["platform", "administradora", "condominio"] as const;
export const issuerScopeSchema = z.enum(issuerScopeValues);
export type IssuerScope = z.infer<typeof issuerScopeSchema>;

/** Document types handled by the manual flow. */
export const fiscalDocumentTypeValues = ["factura", "nota_credito", "nota_debito"] as const;
export const fiscalDocumentTypeSchema = z.enum(fiscalDocumentTypeValues);
export type FiscalDocumentType = z.infer<typeof fiscalDocumentTypeSchema>;

/** OFE status: obligated (ofe) or not (no_ofe). */
export const ofeStatusValues = ["ofe", "no_ofe"] as const;
export const ofeStatusSchema = z.enum(ofeStatusValues);
export type OfeStatus = z.infer<typeof ofeStatusSchema>;

/** Provider kind — currently only manual-dian. */
export const fiscalProviderKindValues = ["manual-dian"] as const;
export const fiscalProviderKindSchema = z.enum(fiscalProviderKindValues);
export type FiscalProviderKind = z.infer<typeof fiscalProviderKindSchema>;

/** Numbering range authorized by DIAN for one issuer (Res. 165/2023 art. 11 n.º 4). */
export const numberingRangeSchema = z
  .object({
    prefix: z.string().regex(/^[A-Z0-9]{1,4}$/, "prefix must be 1-4 uppercase alphanumeric"),
    from: z.number().int().positive(),
    to: z.number().int().positive(),
    validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "validUntil must be YYYY-MM-DD"),
  })
  .refine((r) => r.from <= r.to, { message: "from must be <= to", path: ["from"] });
export type NumberingRange = z.infer<typeof numberingRangeSchema>;

/** Issuer configuration for the manual-dian provider. */
export const fiscalIssuerConfigSchema = z
  .object({
    issuerScope: issuerScopeSchema,
    tenantId: z.string().uuid(),
    issuerNit: z.string().regex(/^\d{6,12}$/, "issuerNit must be 6-12 digits"),
    ofeStatus: ofeStatusSchema,
    providerKind: fiscalProviderKindSchema,
    numberingRange: numberingRangeSchema,
    documentLimitPerPeriod: z.number().int().positive().nullable(),
    contingencyDeadlineHours: z.number().int().positive(),
  })
  .strict();
export type FiscalIssuerConfig = z.infer<typeof fiscalIssuerConfigSchema>;

/**
 * Money in minor units over JSON: a positive safe integer or a decimal string (JSON has no bigint).
 * The API converts it to bigint before handing it to the fiscal domain.
 */
export const moneyMinorInputSchema = z.union([
  z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  z.string().regex(/^[1-9]\d{0,30}$/, "money must be a positive decimal string"),
]);
export type MoneyMinorInput = z.infer<typeof moneyMinorInputSchema>;

/** Money in minor units in responses: decimal string, so bigint values survive JSON. */
export const moneyMinorSchema = z.string().regex(/^\d+$/);

/** Pre-invoice line as sent to the portal checklist. */
export const preInvoiceLineSchema = z
  .object({
    description: z.string().min(1),
    quantity: z.number().int().positive(),
    unitCode: z.string().min(1),
    unitPriceMinor: moneyMinorInputSchema,
    taxRateBps: z.number().int().min(0).max(10_000),
  })
  .strict();
export type PreInvoiceLine = z.infer<typeof preInvoiceLineSchema>;

/** Referenced document (credit/debit note original). */
export const referencedDocumentSchema = z
  .object({
    prefix: z.string().regex(/^[A-Z0-9]{1,4}$/),
    consecutive: z.string().regex(/^\d+$/),
    cufe: z.string().regex(/^[0-9a-f]{96}$/),
    issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .strict();
export type ReferencedDocument = z.infer<typeof referencedDocumentSchema>;

/** Paper (talonario) reference for contingency invoices (Anexo 1.9 FAI02/FAI05). */
export const paperReferenceSchema = z
  .object({
    prefix: z.string().regex(/^[A-Z0-9]{1,4}$/),
    consecutive: z.string().regex(/^\d+$/),
    issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    cufe: z.string().regex(/^[0-9a-f]{96}$/),
  })
  .strict();
export type PaperReference = z.infer<typeof paperReferenceSchema>;

/** Build pre-invoice input (operator fills the portal with this data). */
export const buildPreInvoiceInputSchema = z
  .object({
    documentType: fiscalDocumentTypeSchema,
    issuerNit: z.string().regex(/^\d{6,12}$/),
    issuerName: z.string().min(1),
    customerDocType: z.string().min(1),
    customerDocNumber: z.string().min(1),
    customerName: z.string().min(1),
    currency: z.string().regex(/^[A-Z]{3}$/),
    issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    paymentMeans: z.string().min(1),
    referencedDocument: referencedDocumentSchema.nullable(),
    lines: z.array(preInvoiceLineSchema).min(1),
  })
  .refine(
    (v) => (v.documentType === "factura" ? v.referencedDocument === null : v.referencedDocument !== null),
    { message: "invoice must not reference; notes must reference" },
  )
  .strict();
export type BuildPreInvoiceInput = z.infer<typeof buildPreInvoiceInputSchema>;

/** Pre-invoice returned by the provider (checklist for portal entry). */
export const preInvoiceSchema = z
  .object({
    provider: fiscalProviderKindSchema,
    documentType: fiscalDocumentTypeSchema,
    issuerNit: z.string(),
    issuerName: z.string(),
    customerDocType: z.string(),
    customerDocNumber: z.string(),
    customerName: z.string(),
    currency: z.string(),
    issueDate: z.string(),
    paymentMeans: z.string(),
    referencedDocument: referencedDocumentSchema.nullable(),
    lines: z.array(
      z.object({
        description: z.string(),
        quantity: z.number(),
        unitCode: z.string(),
        unitPriceMinor: moneyMinorSchema,
        baseMinor: moneyMinorSchema,
        taxRateBps: z.number(),
        taxMinor: moneyMinorSchema,
      }),
    ),
    subtotalMinor: moneyMinorSchema,
    taxMinor: moneyMinorSchema,
    totalMinor: moneyMinorSchema,
    portalChecklist: z.array(z.string()),
  })
  .strict();
export type PreInvoice = z.infer<typeof preInvoiceSchema>;

/** Emission record: what the operator brings back from the DIAN portal. */
export const emissionRecordSchema = z
  .object({
    prefix: z.string().regex(/^[A-Z0-9]{1,4}$/),
    consecutive: z.string().regex(/^\d+$/),
    cufe: z.string().regex(/^[0-9a-f]{96}$/),
    xmlSha256: z.string().regex(/^[0-9a-f]{64}$/),
    pdfSha256: z.string().regex(/^[0-9a-f]{64}$/),
    issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    operatorUserId: z.string().uuid(),
    contingency: z.boolean(),
    contingencyReference: paperReferenceSchema.nullable(),
  })
  .strict();
export type EmissionRecord = z.infer<typeof emissionRecordSchema>;

/** Queue item as seen by the API. */
export const queueItemSchema = z
  .object({
    id: z.string().uuid(),
    tenantId: z.string().uuid(),
    issuerNit: z.string(),
    state: fiscalQueueStateSchema,
    preInvoice: preInvoiceSchema,
    record: emissionRecordSchema.nullable(),
    reason: z.string().nullable(),
    anuladas: z.array(
      z.object({
        prefix: z.string(),
        consecutive: z.string(),
        reason: z.string(),
      }),
    ),
  })
  .strict();
export type QueueItem = z.infer<typeof queueItemSchema>;

/** Event to register an emission record. */
export const registerQueueEventSchema = z
  .object({
    record: emissionRecordSchema,
  })
  .strict();

/** Event to mark contingency. */
export const contingencyQueueEventSchema = z
  .object({
    reason: z.string().min(1).max(500),
  })
  .strict();

/** Event to reject (DIAN rejection). */
export const rejectQueueEventSchema = z
  .object({
    reason: z.string().min(1).max(500),
  })
  .strict();

/** Event to bill (requires fiscal flag on + issuer habilitado). */
export const billQueueEventSchema = z
  .object({
    fiscalFlagOn: z.boolean(),
    habilitated: z.boolean(),
  })
  .strict();

/** Event to cancel (only before registration). */
export const cancelQueueEventSchema = z.object({}).strict();

/** Union of all queue events. */
export const queueEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("register"), record: emissionRecordSchema }),
  z.object({ type: z.literal("contingency"), reason: z.string().min(1).max(500) }),
  z.object({ type: z.literal("reject"), reason: z.string().min(1).max(500) }),
  z.object({ type: z.literal("bill"), fiscalFlagOn: z.boolean(), habilitated: z.boolean() }),
  z.object({ type: z.literal("cancel") }),
]);
export type QueueEvent = z.infer<typeof queueEventSchema>;

/**
 * Events the operator applies to an existing item. Register and bill are excluded on purpose: they run
 * through their own routes, which validate the numbering range, the consumed consecutives and the
 * production locks (RN-5, RN-6), so the event route can never bypass them.
 */
export const operatorQueueEventSchema = z.discriminatedUnion("type", [
  contingencyQueueEventSchema.extend({ type: z.literal("contingency") }),
  rejectQueueEventSchema.extend({ type: z.literal("reject") }),
  cancelQueueEventSchema.extend({ type: z.literal("cancel") }),
]);
export type OperatorQueueEvent = z.infer<typeof operatorQueueEventSchema>;

/** Query string of the queue list: optional state filter (all states when omitted). */
export const fiscalQueueQuerySchema = z
  .object({
    state: fiscalQueueStateSchema.optional(),
  })
  .strict();
export type FiscalQueueQuery = z.infer<typeof fiscalQueueQuerySchema>;

/** API error codes for fiscal routes. */
export const fiscalErrorCodes = [
  "forbiddenRole",
  "validationFailed",
  "conflict",
  "notFound",
  "providerRejected",
  "fiscalFlagOff",
] as const;

export const fiscalErrorSchema = z
  .object({
    error: z.enum(fiscalErrorCodes),
    message: z.string(),
  })
  .strict();

/** Response shapes. */
export const queueItemResponseSchema = z.object({ item: queueItemSchema }).strict();
export const queueListResponseSchema = z.object({ items: z.array(queueItemSchema) }).strict();
export const preInvoiceResponseSchema = z.object({ preInvoice: preInvoiceSchema }).strict();
export const registerResponseSchema = z.object({ record: emissionRecordSchema }).strict();
export const billResponseSchema = z.object({ item: queueItemSchema }).strict();