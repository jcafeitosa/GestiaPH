import { describe, expect, test } from "bun:test";
import {
  validateL1LegalPolicyConfiguration,
  type L1LegalPolicyVersionInput,
} from "@gestiaph/contracts/l1-legal-policy";

const managementCompanyId = "00000000-0000-4000-8000-000000000001";
const otherManagementCompanyId = "00000000-0000-4000-8000-000000000099";
const reviewerId = "00000000-0000-4000-8000-000000000002";
const evaluationTime = "2026-12-11T12:00:00.000Z";

function approvedPolicy(overrides: Partial<L1LegalPolicyVersionInput> = {}): L1LegalPolicyVersionInput {
  return {
    management_company_id: managementCompanyId,
    version: 1,
    status: "approved",
    effective_from: "2026-12-01T00:00:00.000Z",
    effective_until: "2026-12-20T00:00:00.000Z",
    evidence_requirements: [
      { kind: "legal-authority", criteria: ["criteria set by the approved policy"] },
    ],
    revalidation_triggers: ["trigger set by the approved policy"],
    retention: {
      purpose: "purpose set by the approved policy",
      data_categories: ["evidence-reference"],
      rule: "retention rule set by the approved policy",
      disposal_rule: "disposal rule set by the approved policy",
    },
    approval: {
      reviewer_id: reviewerId,
      management_company_id: managementCompanyId,
      decision: "approved",
      approved_at: "2026-11-30T15:00:00.000Z",
    },
    ...overrides,
  };
}

function verifiedEvidence(overrides: Record<string, unknown> = {}) {
  return {
    evidence_reference: "opaque-evidence-reference",
    management_company_id: managementCompanyId,
    policy_version: 1,
    kind: "legal-authority",
    origin: "server-verified-source",
    verification_status: "verified",
    revalidation_status: "clear",
    verified_by_reference: "opaque-verifier-reference",
    verified_at: "2026-12-10T12:00:00.000Z",
    ...overrides,
  };
}

function revocation(overrides: Record<string, unknown> = {}) {
  return {
    management_company_id: managementCompanyId,
    policy_version: 1,
    effective_at: "2026-12-11T12:00:00.000Z",
    ...overrides,
  };
}

function validate(
  versions: unknown[],
  overrides: Record<string, unknown> = {},
) {
  return validateL1LegalPolicyConfiguration({
    management_company_id: managementCompanyId,
    at: evaluationTime,
    versions,
    evidence: [verifiedEvidence()],
    revocations: [],
    ...overrides,
  });
}

describe("L1 legal policy configuration contract", () => {
  test("rejects missing server-side revocations input", () => {
    expect(validateL1LegalPolicyConfiguration({
      management_company_id: managementCompanyId,
      at: evaluationTime,
      versions: [approvedPolicy()],
      evidence: [verifiedEvidence()],
    })).toEqual({ status: "invalid_configuration" });
  });

  test("accepts an explicit empty server-side revocations list", () => {
    const policy = approvedPolicy();

    expect(validate([policy], { revocations: [] }))
      .toEqual({ status: "valid_configuration", policy });
  });

  test("accepts evidence matched to the applicable version and scope, as configuration only", () => {
    const policy = approvedPolicy();
    const result = validate([policy]);

    expect(result).toEqual({ status: "valid_configuration", policy });
    expect(result).not.toHaveProperty("authorized");
  });

  test("requires an explicitly configured end of validity", () => {
    expect(validate([approvedPolicy({ effective_until: undefined })]))
      .toEqual({ status: "invalid_configuration" });
  });

  test("treats the configured start instant as inclusive", () => {
    const policy = approvedPolicy();

    expect(validate([policy], {
      at: policy.effective_from,
      evidence: [verifiedEvidence({ verified_at: policy.effective_from })],
    })).toEqual({ status: "valid_configuration", policy });
  });

  test("treats the configured end instant as exclusive", () => {
    const policy = approvedPolicy();

    expect(validate([policy], { at: policy.effective_until }))
      .toEqual({ status: "no_applicable_policy" });
  });

  test("rejects a policy whose configured start is still in the future", () => {
    expect(validate([approvedPolicy()], { at: "2026-11-30T23:59:59.999Z" }))
      .toEqual({ status: "no_applicable_policy" });
  });

  test("does not apply a superseded policy even within its date interval", () => {
    expect(validate([approvedPolicy({ status: "superseded" })]))
      .toEqual({ status: "no_applicable_policy" });
  });

  test("rejects an absent policy", () => {
    expect(validate([])).toEqual({ status: "no_applicable_policy" });
  });

  test("rejects a policy that has not been approved", () => {
    expect(validate([approvedPolicy({ status: "draft", approval: undefined })]))
      .toEqual({ status: "no_applicable_policy" });
  });

  test("rejects invalid versions and policy scopes", () => {
    expect(validate([approvedPolicy({ version: 0 })]))
      .toEqual({ status: "invalid_configuration" });

    expect(validate([approvedPolicy(), approvedPolicy()]))
      .toEqual({ status: "invalid_version" });

    expect(validate([approvedPolicy({
      management_company_id: otherManagementCompanyId,
      approval: {
        reviewer_id: reviewerId,
        management_company_id: otherManagementCompanyId,
        decision: "approved",
        approved_at: "2026-11-30T15:00:00.000Z",
      },
    })])).toEqual({ status: "invalid_scope" });
  });

  test("rejects evidence that belongs to a different policy version", () => {
    expect(validate([approvedPolicy({ version: 2 })]))
      .toEqual({ status: "evidence_mismatch" });
  });

  test("rejects evidence that belongs to a different management-company scope", () => {
    expect(validate([approvedPolicy()], {
      evidence: [verifiedEvidence({ management_company_id: otherManagementCompanyId })],
    })).toEqual({ status: "evidence_mismatch" });
  });

  test("rejects evidence whose kind is not required by the applicable policy", () => {
    expect(validate([approvedPolicy()], {
      evidence: [verifiedEvidence({ kind: "unmatched-kind" })],
    })).toEqual({ status: "evidence_mismatch" });
  });

  test("rejects evidence with pending revalidation", () => {
    expect(validate([approvedPolicy()], {
      evidence: [verifiedEvidence({ revalidation_status: "pending" })],
    })).toEqual({ status: "revalidation_pending" });
  });

  test("rejects evidence verified after the injected evaluation instant", () => {
    expect(validate([approvedPolicy()], {
      evidence: [verifiedEvidence({ verified_at: "2026-12-11T12:00:00.001Z" })],
    })).toEqual({ status: "evidence_mismatch" });
  });

  test("accepts evidence verified exactly at the injected evaluation instant", () => {
    const policy = approvedPolicy();

    expect(validate([policy], {
      evidence: [verifiedEvidence({ verified_at: evaluationTime })],
    })).toEqual({ status: "valid_configuration", policy });
  });

  test("rejects malformed evidence verification timestamps", () => {
    expect(validate([approvedPolicy()], {
      evidence: [verifiedEvidence({ verified_at: "not-a-timestamp" })],
    })).toEqual({ status: "invalid_configuration" });
  });

  test("rejects evidence that is not marked verified", () => {
    expect(validate([approvedPolicy()], {
      evidence: [verifiedEvidence({ verification_status: "unverified" })],
    })).toEqual({ status: "invalid_configuration" });
  });

  test("does not accept an unsupported flow selector as a contract field", () => {
    expect(validate([{
      ...approvedPolicy(),
      flow: "unsupported-flow-label",
    }])).toEqual({ status: "invalid_configuration" });
  });

  test("rejects multiple simultaneously applicable approved versions", () => {
    expect(validate([approvedPolicy(), approvedPolicy({ version: 2 })]))
      .toEqual({ status: "ambiguous_versions" });
  });

  test("does not revoke a policy before its effective instant", () => {
    const policy = approvedPolicy();

    expect(validate([policy], {
      revocations: [revocation({ effective_at: "2026-12-11T12:00:00.001Z" })],
    })).toEqual({ status: "valid_configuration", policy });
  });

  test("revokes a policy at its effective instant", () => {
    expect(validate([approvedPolicy()], {
      at: "2026-12-11T12:00:00.000Z",
      revocations: [revocation()],
    })).toEqual({ status: "no_applicable_policy" });
  });

  test("keeps a policy revoked after its effective instant", () => {
    expect(validate([approvedPolicy()], {
      at: "2026-12-11T12:00:00.001Z",
      revocations: [revocation()],
    })).toEqual({ status: "no_applicable_policy" });
  });

  test("requires revocations to reference the exact management-company scope", () => {
    expect(validate([approvedPolicy()], {
      revocations: [revocation({ management_company_id: otherManagementCompanyId })],
    })).toEqual({ status: "invalid_scope" });
  });

  test("requires revocations to reference an existing exact policy version", () => {
    expect(validate([approvedPolicy()], {
      revocations: [revocation({ policy_version: 99 })],
    })).toEqual({ status: "invalid_version" });
  });

  test("rejects malformed revocations and ambiguous repeated references", () => {
    expect(validate([approvedPolicy()], {
      revocations: [revocation({ effective_at: "not-a-timestamp" })],
    })).toEqual({ status: "invalid_configuration" });

    expect(validate([approvedPolicy()], {
      revocations: [revocation(), revocation({ effective_at: "2026-12-12T12:00:00.000Z" })],
    })).toEqual({ status: "invalid_configuration" });
  });

  test("does not apply a revocation for one policy version to another version", () => {
    const nextPolicy = approvedPolicy({
      version: 2,
      effective_from: "2026-12-11T00:00:00.000Z",
    });

    expect(validate([
      approvedPolicy({ status: "superseded" }),
      nextPolicy,
    ], {
      evidence: [verifiedEvidence({ policy_version: 2 })],
      revocations: [revocation()],
    })).toEqual({ status: "valid_configuration", policy: nextPolicy });
  });


  test("requires auditable approval and rejects unknown fields", () => {
    expect(validate([approvedPolicy({ approval: undefined })]))
      .toEqual({ status: "invalid_configuration" });

    expect(validate([{
      ...approvedPolicy(),
      legal_deadline_days: 30,
    }])).toEqual({ status: "invalid_configuration" });
  });
});
