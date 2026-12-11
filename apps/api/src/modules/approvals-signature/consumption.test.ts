import { describe, expect, test } from "bun:test";
import {
  type ApprovalForConsumption,
  assertApprovalConsumable,
  assertSubjectRef,
  type ConsumeApprovalInput,
  SUBJECT_TYPE_PATTERN,
} from "./consumption.ts";
import { DomainError } from "./domain.ts";

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return "no_error";
}

const CONSUMED_AT = new Date("2026-12-10T12:00:00Z");

const approved: ApprovalForConsumption = {
  id: "apr-1",
  copropertyId: "cop-1",
  status: "approved",
  subjectType: "document_asset",
  subjectId: "doc-42",
  consumedAt: null,
};

const input: ConsumeApprovalInput = {
  approvalId: "apr-1",
  copropertyId: "cop-1",
  subjectType: "document_asset",
  subjectId: "doc-42",
  consumedBy: "person-7",
};

describe("subject pattern and ref", () => {
  test("pattern accepts document_asset, asset and insurance_policy", () => {
    expect(SUBJECT_TYPE_PATTERN.test("document_asset")).toBe(true);
    expect(SUBJECT_TYPE_PATTERN.test("asset")).toBe(true);
    expect(SUBJECT_TYPE_PATTERN.test("insurance_policy")).toBe(true);
  });

  test("pattern rejects 'Asset', '1x' and empty string", () => {
    expect(SUBJECT_TYPE_PATTERN.test("Asset")).toBe(false);
    expect(SUBJECT_TYPE_PATTERN.test("1x")).toBe(false);
    expect(SUBJECT_TYPE_PATTERN.test("")).toBe(false);
  });

  test("assertSubjectRef accepts a valid ref", () => {
    expect(() => assertSubjectRef({ subjectType: "asset", subjectId: "a1" })).not.toThrow();
  });

  test("assertSubjectRef rejects invalid subjectType with invalid_subject", () => {
    expect(codeOf(() => assertSubjectRef({ subjectType: "Asset", subjectId: "a1" }))).toBe("invalid_subject");
    expect(codeOf(() => assertSubjectRef({ subjectType: "1x", subjectId: "a1" }))).toBe("invalid_subject");
    expect(codeOf(() => assertSubjectRef({ subjectType: "", subjectId: "a1" }))).toBe("invalid_subject");
  });

  test("assertSubjectRef rejects empty or whitespace-only subjectId with invalid_subject", () => {
    expect(codeOf(() => assertSubjectRef({ subjectType: "asset", subjectId: "" }))).toBe("invalid_subject");
    expect(codeOf(() => assertSubjectRef({ subjectType: "asset", subjectId: "   " }))).toBe("invalid_subject");
    expect(codeOf(() => assertSubjectRef({ subjectType: "asset", subjectId: "\t\n" }))).toBe("invalid_subject");
  });
});

describe("assertApprovalConsumable", () => {
  test("happy path returns without throwing", () => {
    expect(() => assertApprovalConsumable(approved, input)).not.toThrow();
    expect(assertApprovalConsumable(approved, input)).toBeUndefined();
  });

  test("null approval gives approval_not_found", () => {
    expect(codeOf(() => assertApprovalConsumable(null, input))).toBe("approval_not_found");
  });

  test("cross-tenant approval returns approval_not_found, same as missing", () => {
    const otherTenant = { ...approved, copropertyId: "cop-2" };
    expect(codeOf(() => assertApprovalConsumable(otherTenant, input))).toBe("approval_not_found");
    expect(codeOf(() => assertApprovalConsumable(null, input))).toBe(
      codeOf(() => assertApprovalConsumable(otherTenant, input)),
    );
  });

  test("non-approved statuses give approval_not_approved", () => {
    for (const status of ["pending", "rejected"] as const) {
      expect(codeOf(() => assertApprovalConsumable({ ...approved, status }, input))).toBe("approval_not_approved");
    }
  });

  test("subjectType or subjectId mismatch gives approval_subject_mismatch", () => {
    expect(codeOf(() => assertApprovalConsumable(approved, { ...input, subjectType: "asset" }))).toBe(
      "approval_subject_mismatch",
    );
    expect(codeOf(() => assertApprovalConsumable(approved, { ...input, subjectId: "doc-99" }))).toBe(
      "approval_subject_mismatch",
    );
  });

  test("already consumed gives approval_already_consumed", () => {
    expect(codeOf(() => assertApprovalConsumable({ ...approved, consumedAt: CONSUMED_AT }, input))).toBe(
      "approval_already_consumed",
    );
  });

  test("checks run in listed order: not_found before not_approved", () => {
    const otherTenantRejected = { ...approved, copropertyId: "cop-2", status: "rejected" as const };
    expect(codeOf(() => assertApprovalConsumable(otherTenantRejected, input))).toBe("approval_not_found");
  });

  test("checks run in listed order: not_approved before subject_mismatch", () => {
    const rejectedWrongSubject = { ...approved, status: "rejected" as const, subjectId: "x" };
    expect(codeOf(() => assertApprovalConsumable(rejectedWrongSubject, input))).toBe("approval_not_approved");
  });

  test("checks run in listed order: subject_mismatch before already_consumed", () => {
    const consumedWrongSubject = { ...approved, subjectType: "asset", consumedAt: CONSUMED_AT };
    expect(codeOf(() => assertApprovalConsumable(consumedWrongSubject, input))).toBe("approval_subject_mismatch");
  });

  test("does not mutate the inputs", () => {
    const snapshot = JSON.stringify({ approved, input });
    assertApprovalConsumable(approved, input);
    expect(JSON.stringify({ approved, input })).toBe(snapshot);
  });
});
