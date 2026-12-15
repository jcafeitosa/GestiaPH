import { z } from "zod";

// M53 anti-fraude, core slice (apps/api/src/modules/fraud, docs/specs/modulos/M53-anti-fraude.md §6). The enum values here are
// the single source: the API rules, the DB check constraints (migration 0200) and the route catalog all read them from here.

/** Acts with financial effect or access that are evaluated before they take effect (M53 RN-28). */
export const FRAUD_ACT_TYPES = [
  "vendor.bank_changed",
  "payment.outgoing",
  "payment.reversal",
  "membership.role_changed",
  "membership.invitation_create",
  "billing.charge_waived",
  "fund.movement",
] as const;

export const FRAUD_SUBJECT_TYPES = ["vendor", "payment_intent", "membership", "billing_charge", "fund_movement"] as const;

export const FRAUD_FINAL_DECISIONS = ["hold", "allow"] as const;
export const FRAUD_HOLD_STATUSES = ["open", "released", "rejected"] as const;
export const FRAUD_AI_STATUSES = ["ok", "ai_unavailable", "timeout", "invalid_output", "ai_quota_exceeded"] as const;
export const FRAUD_SEVERITIES = ["low", "medium", "high"] as const;

export const fraudActTypeSchema = z.enum(FRAUD_ACT_TYPES);
export const fraudSubjectTypeSchema = z.enum(FRAUD_SUBJECT_TYPES);
export const fraudHoldStatusSchema = z.enum(FRAUD_HOLD_STATUSES);

/**
 * Body of POST /v1/fraud/assessments. The caller states facts the module does not own (device, IP and payee account
 * registration); a null or absent fact means "unknown", which the rules treat as the risky side (fail-closed).
 * Time and velocity are computed by M53 on the server, never taken from the caller.
 */
export const fraudAssessmentBodySchema = z
  .object({
    act_type: fraudActTypeSchema,
    subject_type: fraudSubjectTypeSchema,
    subject_id: z.uuid(),
    payee_id: z.uuid().nullable().optional(),
    amount_minor: z.number().int().nonnegative().max(1_000_000_000_000).nullable().optional(),
    payee_account_registered: z.boolean().nullable().optional(),
    device_known: z.boolean().nullable().optional(),
    ip_known: z.boolean().nullable().optional(),
  })
  .strict();

export const fraudRuleSchema = z.object({
  code: z.string(),
  outcome: z.enum(["hold", "allow", "not_applicable"]),
  summary: z.string(),
});

export const fraudAiReasonSchema = z.object({
  code: z.string().max(64),
  summary: z.string().max(240),
});

export const fraudAiSchema = z.object({
  status: z.enum(FRAUD_AI_STATUSES),
  score: z.number().min(0).max(1).nullable(),
  severity: z.enum(FRAUD_SEVERITIES).nullable(),
  reasons: z.array(fraudAiReasonSchema).max(5),
});

/** Assessment summary carried by every hold view, so the consejo console (M53) decides without a second lookup. */
export const fraudHoldAssessmentSchema = z.object({
  act_type: fraudActTypeSchema,
  subject_type: fraudSubjectTypeSchema,
  subject_id: z.uuid(),
  amount_minor: z.number().int().nonnegative().nullable(),
  rule_outcome: z.enum(FRAUD_FINAL_DECISIONS),
  rules: z.array(fraudRuleSchema),
  ai: fraudAiSchema,
});

export const fraudHoldSchema = z.object({
  id: z.uuid(),
  assessment_id: z.uuid(),
  assessment: fraudHoldAssessmentSchema,
  status: fraudHoldStatusSchema,
  council_approval_id: z.string().nullable(),
  decided_at: z.string().nullable(),
  decision_reason: z.string().nullable(),
  created_at: z.string(),
});

export const fraudAssessmentResponseSchema = z.object({
  id: z.uuid(),
  act_type: fraudActTypeSchema,
  subject_type: fraudSubjectTypeSchema,
  subject_id: z.uuid(),
  final_decision: z.enum(FRAUD_FINAL_DECISIONS),
  rule_outcome: z.enum(FRAUD_FINAL_DECISIONS),
  rules: z.array(fraudRuleSchema),
  ai: fraudAiSchema,
  hold: fraudHoldSchema.nullable(),
  replayed: z.boolean(),
  created_at: z.string(),
});

export const fraudHoldsListSchema = z.object({ items: z.array(fraudHoldSchema) });

export const fraudHoldsQuerySchema = z.object({
  status: fraudHoldStatusSchema.optional(),
});

/** Release needs the council approval id that M36 issued for this hold (subject_type fraud_hold, subject_id = hold id). */
export const fraudHoldReleaseBodySchema = z
  .object({
    council_approval_id: z.string().min(1).max(128),
  })
  .strict();

export const fraudHoldRejectBodySchema = z
  .object({
    reason: z.string().trim().min(1).max(500),
  })
  .strict();

export type FraudAssessmentBody = z.infer<typeof fraudAssessmentBodySchema>;
export type FraudAssessmentResponse = z.infer<typeof fraudAssessmentResponseSchema>;
export type FraudHold = z.infer<typeof fraudHoldSchema>;
export type FraudHoldAssessment = z.infer<typeof fraudHoldAssessmentSchema>;
