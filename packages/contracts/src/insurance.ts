import { z } from "zod";

// M26 seguros y riesgos (apps/api/src/modules/insurance, docs/specs/modulos/M26-seguros.md §6). Responses are the views the
// service returns. Amounts are integers of minor units (bigint in the database, RN-8). Dates are calendar dates (YYYY-MM-DD).
// Nothing here promises or interprets coverage (RN-6): `coverage_summary` is text written by the administration.

const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Calendar date, YYYY-MM-DD, in the coproperty's time zone.");
const minorUnits = z.number().int().nonnegative().describe("Integer amount in minor units of the coproperty currency (RN-8). COP minor unit is the centavo: 1 peso = 100 units (COP x 100).");
const uuid = z.string().uuid();

export const insurancePolicyStatusSchema = z.enum(["vigente", "renovada", "cancelada"]);
export const insurancePolicyStateSchema = z.enum(["vigente", "por_vencer", "vencida", "renovada", "cancelada"]);
export const insuranceClaimStatusSchema = z.enum([
  "reported",
  "under_review",
  "approved",
  "partially_paid",
  "paid",
  "rejected",
  "closed",
]);
export const insuranceClaimDocumentKindSchema = z.enum(["reclamacion", "peritaje", "pago"]);
export const insurancePayeeKindSchema = z.enum(["copropiedad", "proveedor", "tercero"]);

export const insurancePolicySchema = z.object({
  id: uuid,
  insurerName: z.string(),
  policyNumber: z.string(),
  policyKind: z.string().describe("Policy kind from the country package (jurisdiction_rule insurance.package)."),
  coverageSummary: z.string().nullable(),
  startDate: calendarDate,
  endDate: calendarDate,
  premiumMinor: minorUnits,
  deductibleMinor: minorUnits,
  currencyCode: z.string().length(3),
  status: insurancePolicyStatusSchema.describe("Stored lifecycle."),
  state: insurancePolicyStateSchema.describe("RN-9 state computed on read from end_date and the local date."),
  daysToEnd: z.number().int(),
  renewedFromPolicyId: uuid.nullable(),
  cancelledOn: calendarDate.nullable(),
  createdAt: z.string(),
});

export const insurancePolicyDetailSchema = insurancePolicySchema.extend({
  assetIds: z.array(z.string()).describe("M23 asset ids linked to the policy (plain ids until M23 exists)."),
  alerts: z.array(z.object({ thresholdDays: z.number().int(), sentAt: z.string() })),
});

/** Body of POST /v1/insurance/policies. Required: insurer_name, policy_number, policy_kind, start_date, end_date, premium_minor, deductible_minor. */
export const insurancePolicyCreateSchema = z.object({
  insurer_name: z.string().min(1).max(200),
  policy_number: z.string().min(1).max(60),
  policy_kind: z.string().min(1).max(40).describe("Must be on the country package list."),
  coverage_summary: z.string().min(1).max(1000).nullable().optional().describe("Recorded as written. Not an interpretation of coverage."),
  start_date: calendarDate,
  end_date: calendarDate.describe("Must be on or after start_date."),
  premium_minor: minorUnits,
  deductible_minor: minorUnits,
});

/** Body of POST /v1/insurance/policies/:id/renewals: the same fields, plus the council approval by acta (D-3). */
export const insurancePolicyRenewalSchema = insurancePolicyCreateSchema.extend({
  council_approval_id: z.string().min(1).max(64).describe("Approved M36 approval id (council acta). Used once."),
});

export const insurancePolicyCancelSchema = z.object({
  council_approval_id: z.string().min(1).max(64).describe("Approved M36 approval id (council acta). Used once."),
});

/** Body of POST .../commissions. Not accepted until D-2 is decided (RN-7): the route answers 409 commission_blocked. */
export const insuranceCommissionBodySchema = z.object({
  broker_name: z.string().min(1).max(200),
  commission_minor: minorUnits,
}).describe("Not accepted until decision D-2 (brokerage commission regime) is made.");

export const insurancePolicyAssetLinkSchema = z.object({ asset_id: uuid.describe("M23 asset id.") });

export const insurancePolicyListSchema = z.object({
  items: z.array(insurancePolicySchema),
  nextCursor: z.string().nullable(),
});

export const insurancePoliciesQuerySchema = z.object({
  cursor: z.string().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const insurancePolicyResponseSchema = z.object({ policy: insurancePolicyDetailSchema });
export const insurancePolicyCreatedSchema = z.object({ policy: insurancePolicySchema });
export const insurancePolicyAssetLinkedSchema = z.object({ link: z.object({ policyId: uuid, assetId: uuid }) });

export const insuranceClaimSchema = z.object({
  id: uuid,
  policyId: uuid,
  incidentId: z.string().nullable().describe("M21 security incident id, same coproperty."),
  assetId: uuid.nullable().describe("M23 asset id (plain id until M23 exists)."),
  insurerClaimNumber: z.string().nullable(),
  occurredOn: calendarDate,
  description: z.string(),
  insurerStatus: insuranceClaimStatusSchema,
  amountClaimedMinor: minorUnits,
  amountPaidMinor: minorUnits.nullable(),
  payeeKind: insurancePayeeKindSchema.nullable(),
  payeeRef: z.string().nullable().describe("Neutral reference of the payee. Never a personal name."),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const insuranceClaimDetailSchema = insuranceClaimSchema.extend({
  documents: z.array(z.object({ id: uuid, documentAssetId: uuid, kind: insuranceClaimDocumentKindSchema })),
  payments: z.array(z.object({ id: uuid, amountMinor: minorUnits, cumulativeMinor: minorUnits, createdAt: z.string() })),
});

export const insuranceClaimCreateSchema = z.object({
  policy_id: uuid,
  incident_id: z.string().min(1).max(40).nullable().optional().describe("M21 security incident id of this coproperty."),
  asset_id: uuid.nullable().optional().describe("M23 asset id."),
  insurer_claim_number: z.string().min(1).max(60).nullable().optional().describe("Radicado given by the insurer."),
  occurred_on: calendarDate.describe("Must be covered by the policy in force on that date (RN-4) and not in the future."),
  description: z.string().min(1).max(2000),
  amount_claimed_minor: z.number().int().positive(),
});

export const insuranceClaimsQuerySchema = z.object({
  policy_id: uuid.optional(),
  cursor: z.string().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const insuranceClaimListSchema = z.object({ items: z.array(insuranceClaimSchema), nextCursor: z.string().nullable() });
export const insuranceClaimResponseSchema = z.object({ claim: insuranceClaimDetailSchema });
export const insuranceClaimCreatedSchema = z.object({ claim: insuranceClaimSchema });

export const insuranceClaimStatusBodySchema = z.object({
  insurer_status: insuranceClaimStatusSchema.exclude(["partially_paid"]).describe("partially_paid comes only from the payments route."),
  insurer_claim_number: z.string().min(1).max(60).nullable().optional(),
});

export const insuranceClaimPayeeBodySchema = z.object({
  payee_kind: insurancePayeeKindSchema,
  payee_ref: z.string().min(1).max(64).nullable().optional(),
});

export const insuranceClaimPaymentBodySchema = z.object({
  amount_minor: z.number().int().positive().describe("Amount of this payment in minor units. The total paid may not exceed the claimed amount."),
});

export const insuranceClaimPaymentCreatedSchema = z.object({
  claim: insuranceClaimSchema,
  payment: z.object({ id: uuid, amountMinor: minorUnits, cumulativeMinor: minorUnits }),
});

export const insuranceClaimDocumentBodySchema = z.object({
  document_asset_id: uuid.describe("M16 document asset id (same coproperty)."),
  kind: insuranceClaimDocumentKindSchema,
});

export const insuranceClaimDocumentCreatedSchema = z.object({
  document: z.object({ id: uuid, documentAssetId: uuid, kind: insuranceClaimDocumentKindSchema }),
});

export const insuranceRiskItemSchema = z.object({
  id: uuid,
  area: z.string(),
  riskDescription: z.string(),
  probability: z.number().int().min(1).max(5),
  impact: z.number().int().min(1).max(5),
  score: z.number().int().describe("probability x impact, stored at write."),
  mitigationPlan: z.string(),
  reviewDueOn: calendarDate,
  ownerUserId: z.string(),
  updatedAt: z.string(),
});

export const insuranceRiskItemBodySchema = z.object({
  area: z.string().min(1).max(60),
  risk_description: z.string().min(1).max(500),
  probability: z.number().int().min(1).max(5),
  impact: z.number().int().min(1).max(5),
  mitigation_plan: z.string().min(1).max(1000),
  review_due_on: calendarDate,
  owner_user_id: z.string().min(1).max(64),
});

export const insuranceRiskItemsQuerySchema = z.object({
  cursor: z.string().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const insuranceRiskItemListSchema = z.object({ items: z.array(insuranceRiskItemSchema), nextCursor: z.string().nullable() });
export const insuranceRiskItemResponseSchema = z.object({ item: insuranceRiskItemSchema });
