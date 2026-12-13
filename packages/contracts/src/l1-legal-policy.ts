import { z } from "zod";

const nonEmptyTextSchema = z.string().trim().min(1);
const isoDateTimeSchema = z.iso.datetime();

const l1LegalEvidenceRequirementSchema = z.object({
  kind: nonEmptyTextSchema,
  criteria: z.array(nonEmptyTextSchema).min(1),
}).strict();

const l1LegalPolicyApprovalSchema = z.object({
  reviewer_id: z.uuid(),
  management_company_id: z.uuid(),
  decision: z.literal("approved"),
  approved_at: isoDateTimeSchema,
}).strict();

const serverVerifiedL1EvidenceSchema = z.object({
  evidence_reference: nonEmptyTextSchema,
  management_company_id: z.uuid(),
  policy_version: z.number().int().positive(),
  kind: nonEmptyTextSchema,
  origin: nonEmptyTextSchema,
  verification_status: z.literal("verified"),
  revalidation_status: z.enum(["clear", "pending"]),
  verified_by_reference: nonEmptyTextSchema,
  verified_at: isoDateTimeSchema,
}).strict();
const l1LegalPolicyRevocationSchema = z.object({
  management_company_id: z.uuid(),
  policy_version: z.number().int().positive(),
  effective_at: isoDateTimeSchema,
}).strict();

/**
 * Versioned L1 legal-policy configuration. It contains no product defaults for evidence,
 * revalidation, or retention; approval identity facts are recorded, not authenticated here.
 */
export const l1LegalPolicyVersionSchema = z.object({
  management_company_id: z.uuid(),
  version: z.number().int().positive(),
  status: z.enum(["draft", "approved", "superseded"]),
  effective_from: isoDateTimeSchema,
  effective_until: isoDateTimeSchema,
  evidence_requirements: z.array(l1LegalEvidenceRequirementSchema).min(1),
  revalidation_triggers: z.array(nonEmptyTextSchema),
  retention: z.object({
    purpose: nonEmptyTextSchema,
    data_categories: z.array(nonEmptyTextSchema).min(1),
    rule: nonEmptyTextSchema,
    disposal_rule: nonEmptyTextSchema,
  }).strict(),
  approval: l1LegalPolicyApprovalSchema.optional(),
}).strict().superRefine((policy, context) => {
  if (policy.status === "approved" && !policy.approval) {
    context.addIssue({
      code: "custom",
      path: ["approval"],
      message: "Approved policy versions require an auditable approval record",
    });
  }

  if (policy.approval && policy.approval.management_company_id !== policy.management_company_id) {
    context.addIssue({
      code: "custom",
      path: ["approval", "management_company_id"],
      message: "Approval scope must match the policy scope",
    });
  }

  if (policy.approval && Date.parse(policy.approval.approved_at) > Date.parse(policy.effective_from)) {
    context.addIssue({
      code: "custom",
      path: ["approval", "approved_at"],
      message: "Policy approval must precede or coincide with its effective start",
    });
  }

  if (Date.parse(policy.effective_until) <= Date.parse(policy.effective_from)) {
    context.addIssue({
      code: "custom",
      path: ["effective_until"],
      message: "Policy end must be later than its effective start",
    });
  }
});

export type L1LegalPolicyVersionInput = z.input<typeof l1LegalPolicyVersionSchema>;
export type L1LegalPolicyVersion = z.output<typeof l1LegalPolicyVersionSchema>;
export type ServerVerifiedL1Evidence = z.output<typeof serverVerifiedL1EvidenceSchema>;

const validateL1LegalPolicyConfigurationInputSchema = z.object({
  management_company_id: z.uuid(),
  at: isoDateTimeSchema,
  versions: z.array(l1LegalPolicyVersionSchema),
  evidence: z.array(serverVerifiedL1EvidenceSchema),
  revocations: z.array(l1LegalPolicyRevocationSchema),
}).strict();

export type L1LegalPolicyConfigurationResult =
  | { status: "valid_configuration"; policy: L1LegalPolicyVersion }
  | {
      status:
        | "invalid_configuration"
        | "invalid_scope"
        | "invalid_version"
        | "no_applicable_policy"
        | "ambiguous_versions"
        | "evidence_mismatch"
        | "revalidation_pending";
    };

/**
 * Validates which approved configuration applies to an L1 scope and instant, and checks
 * server-verified evidence references match that version, scope, and evidence kind.
 * Revocations are required server-side configuration input; this validator checks structure and references,
 * but not source authenticity or completeness, so callers must never pass client payloads.
 * Current `superseded` status cannot reconstruct historical state; prior evaluation requires its original immutable snapshot.
 * This does not authenticate reviewers/evidence, authorize an actor, or authorize an operation.
 * The spec names flows but defines no flow taxonomy; flow-specific integration remains blocked.
 */
export function validateL1LegalPolicyConfiguration(input: unknown): L1LegalPolicyConfigurationResult {
  const parsed = validateL1LegalPolicyConfigurationInputSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid_configuration" };

  const { management_company_id, at, versions, evidence, revocations } = parsed.data;
  if (versions.some((policy) => policy.management_company_id !== management_company_id)) {
    return { status: "invalid_scope" };
  }

  const seenVersions = new Set<number>();
  for (const policy of versions) {
    if (seenVersions.has(policy.version)) return { status: "invalid_version" };
    seenVersions.add(policy.version);
  }

  const seenRevocations = new Set<number>();
  for (const revocation of revocations) {
    if (revocation.management_company_id !== management_company_id) {
      return { status: "invalid_scope" };
    }
    if (!seenVersions.has(revocation.policy_version)) return { status: "invalid_version" };
    if (seenRevocations.has(revocation.policy_version)) {
      return { status: "invalid_configuration" };
    }
    seenRevocations.add(revocation.policy_version);
  }

  const evaluationTime = Date.parse(at);
  const applicable = versions.filter((policy) =>
    policy.status === "approved"
    && policy.approval
    && Date.parse(policy.effective_from) <= evaluationTime
    && Date.parse(policy.effective_until) > evaluationTime
    && Date.parse(policy.approval.approved_at) <= evaluationTime
    && !revocations.some((revocation) =>
      revocation.management_company_id === policy.management_company_id
      && revocation.policy_version === policy.version
      && Date.parse(revocation.effective_at) <= evaluationTime
    )
  );

  if (applicable.length === 0) return { status: "no_applicable_policy" };
  if (applicable.length > 1) return { status: "ambiguous_versions" };

  // At this point applicable.length === 1 is guaranteed by the checks above
  const policy = applicable[0];
  if (evidence.some((item) =>
    item.management_company_id !== policy.management_company_id
    || item.policy_version !== policy.version
    || Date.parse(item.verified_at) > evaluationTime
    || !policy.evidence_requirements.some((requirement) => requirement.kind === item.kind)
  )) {
    return { status: "evidence_mismatch" };
  }

  for (const requirement of policy.evidence_requirements) {
    const matchingEvidence = evidence.filter((item) => item.kind === requirement.kind);
    if (matchingEvidence.length === 0) return { status: "evidence_mismatch" };
    if (matchingEvidence.some((item) => item.revalidation_status === "pending")) {
      return { status: "revalidation_pending" };
    }
  }

  return { status: "valid_configuration", policy };
}
