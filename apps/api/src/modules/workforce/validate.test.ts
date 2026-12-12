// M52 staff core: pure validation. No database; every assertion is decided before the first query.
import { describe, expect, test } from "bun:test";
import {
  isIsoDate,
  staffDocumentAad,
  staffDocumentIndexValue,
  parseNewStaffAssignment,
  parseStaffDocumentInput,
  parseStaffAssignmentInput,
  parseStaffAssignmentPatch,
  parseStaffMemberInput,
  userLinkRefusal,
} from "./validate.ts";

const STAFF_ID = "22222222-2222-4222-8222-222222222222";
const SUP_ID = "33333333-3333-4333-8333-333333333333";

const member = { employment: "direct", countryCode: "CO", fullName: "  Luz Marina Gómez ", userId: null };
const assignment = {
  staffId: STAFF_ID,
  teamCode: "operativo",
  roleCode: "aseadora",
  supervisorStaffId: SUP_ID,
  validFrom: "2026-01-15",
  validTo: null,
};

describe("staff member validation (M52)", () => {
  test("accepts a direct member and trims the name", () => {
    expect(parseStaffMemberInput(member)).toEqual({
      countryCode: "CO",
      fullName: "Luz Marina Gómez",
      userId: null,
      document: null,
      assignment: null,
    });
  });

  test("employment defaults to direct when omitted, and any other employment is refused", () => {
    expect(parseStaffMemberInput({ countryCode: "CO", fullName: "Ana" })).not.toBeNull();
    expect(parseStaffMemberInput({ ...member, employment: "agent" })).toBeNull();
    expect(parseStaffMemberInput({ ...member, employment: "management_company" })).toBeNull();
  });

  test("country_code is required and must be two uppercase letters", () => {
    expect(parseStaffMemberInput({ ...member, countryCode: undefined })).toBeNull();
    expect(parseStaffMemberInput({ ...member, countryCode: "co" })).toBeNull();
    expect(parseStaffMemberInput({ ...member, countryCode: "COL" })).toBeNull();
  });

  test("the document is an optional object {type, number}; flat document keys are refused, not dropped", () => {
    expect(parseStaffMemberInput({ ...member, document_number: "1020304050" })).toBeNull();
    expect(parseStaffMemberInput({ ...member, documentNumber: "1020304050" })).toBeNull();
    expect(parseStaffMemberInput({ ...member, document: { type: "CC", number: "1020304050" } })).toMatchObject({
      document: { type: "CC", number: "1020304050" },
    });
  });

  test("name is required and at most 200 characters", () => {
    expect(parseStaffMemberInput({ ...member, fullName: "   " })).toBeNull();
    expect(parseStaffMemberInput({ ...member, fullName: "a".repeat(201) })).toBeNull();
  });
});

describe("staff document validation (M52)", () => {
  test("accepts the six catalog types and returns the canonical number", () => {
    for (const type of ["CC", "CE", "PA", "NIT", "PEP", "PPT"] as const) {
      expect(parseStaffDocumentInput({ type, number: "1.020 304-050" })).toEqual({ type, number: "1020304050" });
    }
  });

  test("an unknown type, a missing key or an extra key is refused", () => {
    expect(parseStaffDocumentInput({ type: "DNI", number: "1020304050" })).toBeNull();
    expect(parseStaffDocumentInput({ type: "CC" })).toBeNull();
    expect(parseStaffDocumentInput({ number: "1020304050" })).toBeNull();
    expect(parseStaffDocumentInput({ type: "CC", number: "1020304050", extra: true })).toBeNull();
  });

  test("the number must be 4 to 20 letters or digits after normalization", () => {
    expect(parseStaffDocumentInput({ type: "CC", number: "123" })).toBeNull();
    expect(parseStaffDocumentInput({ type: "CC", number: "1".repeat(21) })).toBeNull();
    expect(parseStaffDocumentInput({ type: "CC", number: "12/34" })).toBeNull();
    expect(parseStaffDocumentInput({ type: "PA", number: "ab12" })).toEqual({ type: "PA", number: "AB12" });
  });

  test("a non-object document is refused", () => {
    expect(parseStaffDocumentInput("1020304050")).toBeNull();
    expect(parseStaffDocumentInput([{ type: "CC", number: "1020304050" }])).toBeNull();
  });
});

describe("staff assignment validation (M52)", () => {
  test("accepts a complete open assignment", () => {
    expect(parseStaffAssignmentInput(assignment)).toEqual({
      teamCode: "operativo",
      roleCode: "aseadora",
      supervisorStaffId: SUP_ID,
      validFrom: "2026-01-15",
      validTo: null,
    });
  });

  test("team must be one of the two teams", () => {
    expect(parseStaffAssignmentInput({ ...assignment, teamCode: "seguridad" })).toBeNull();
  });

  test("role code must match the catalog format", () => {
    expect(parseStaffAssignmentInput({ ...assignment, roleCode: "Aseadora" })).toBeNull();
    expect(parseStaffAssignmentInput({ ...assignment, roleCode: "a" })).toBeNull();
    expect(parseStaffAssignmentInput({ ...assignment, roleCode: undefined })).toBeNull();
  });

  test("an invalid date range is refused: validTo before validFrom", () => {
    expect(parseStaffAssignmentInput({ ...assignment, validTo: "2025-12-31" })).toBeNull();
    expect(parseStaffAssignmentInput({ ...assignment, validTo: "2026-01-15" })).not.toBeNull();
  });

  test("dates must be real calendar dates in YYYY-MM-DD", () => {
    expect(isIsoDate("2026-02-31")).toBe(false);
    expect(isIsoDate("2026-2-3")).toBe(false);
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(parseStaffAssignmentInput({ ...assignment, validFrom: "2026-02-31" })).toBeNull();
  });

  test("supervisor is optional but must be a uuid when given", () => {
    expect(parseStaffAssignmentInput({ ...assignment, supervisorStaffId: null })).not.toBeNull();
    expect(parseStaffAssignmentInput({ ...assignment, supervisorStaffId: "nobody" })).toBeNull();
  });

  test("a staffId in the body must be a uuid, and unknown keys are refused", () => {
    expect(parseStaffAssignmentInput({ ...assignment, staffId: "x" })).toBeNull();
    expect(parseStaffAssignmentInput({ ...assignment, status: "active" })).toBeNull();
  });
});

describe("staff assignment patch validation (M52)", () => {
  test("ends an assignment with validTo, or changes its status", () => {
    expect(parseStaffAssignmentPatch({ validTo: "2026-06-30" })).toEqual({ validTo: "2026-06-30" });
    expect(parseStaffAssignmentPatch({ status: "suspended" })).toEqual({ status: "suspended" });
  });

  test("an empty patch, an unknown status or an invalid date is refused", () => {
    expect(parseStaffAssignmentPatch({})).toBeNull();
    expect(parseStaffAssignmentPatch({ status: "deleted" })).toBeNull();
    expect(parseStaffAssignmentPatch({ validTo: "2026-13-01" })).toBeNull();
  });

  test("fields outside the patch contract are refused", () => {
    expect(parseStaffAssignmentPatch({ roleCode: "portero" })).toBeNull();
    expect(parseStaffAssignmentPatch({ validTo: "2026-06-30", teamCode: "operativo" })).toBeNull();
  });
});

describe("staff member with a first assignment (M52, one request)", () => {
  const newAssignment = { teamCode: "operativo", roleCode: "aseadora", supervisorStaffId: SUP_ID, validFrom: "2026-01-15" };

  test("an assignment is optional; when present it becomes an open assignment for the new member", () => {
    expect(parseStaffMemberInput({ ...member, assignment: newAssignment })).toEqual({
      countryCode: "CO",
      fullName: "Luz Marina Gómez",
      userId: null,
      document: null,
      assignment: { teamCode: "operativo", roleCode: "aseadora", supervisorStaffId: SUP_ID, validFrom: "2026-01-15", validTo: null },
    });
  });

  test("the assignment accepts no staffId and no validTo", () => {
    expect(parseNewStaffAssignment({ ...newAssignment, staffId: STAFF_ID })).toBeNull();
    expect(parseNewStaffAssignment({ ...newAssignment, validTo: "2026-06-30" })).toBeNull();
    expect(parseNewStaffAssignment({ ...newAssignment, status: "active" })).toBeNull();
  });

  test("the assignment's own rules still apply: team, role format, date, supervisor", () => {
    expect(parseNewStaffAssignment({ ...newAssignment, teamCode: "seguridad" })).toBeNull();
    expect(parseNewStaffAssignment({ ...newAssignment, roleCode: "Aseadora" })).toBeNull();
    expect(parseNewStaffAssignment({ ...newAssignment, validFrom: "2026-02-31" })).toBeNull();
    expect(parseNewStaffAssignment({ ...newAssignment, supervisorStaffId: "nobody" })).toBeNull();
  });

  test("a non-object assignment is refused; null means no assignment", () => {
    expect(parseStaffMemberInput({ ...member, assignment: "operativo" })).toBeNull();
    expect(parseStaffMemberInput({ ...member, assignment: [newAssignment] })).toBeNull();
    expect(parseStaffMemberInput({ ...member, assignment: null })?.assignment).toBeNull();
  });
});

describe("user link refusal (M52): decided from the membership and duplicate lookups", () => {
  test("a user without membership in the coproperty is refused as user_not_in_tenant", () => {
    expect(userLinkRefusal({ membershipInCoproperty: false, alreadyLinkedInCoproperty: false })).toBe("userNotInTenant");
    expect(userLinkRefusal({ membershipInCoproperty: false, alreadyLinkedInCoproperty: true })).toBe("userNotInTenant");
  });

  test("a member of the coproperty already linked to other staff is refused as staff_user_taken", () => {
    expect(userLinkRefusal({ membershipInCoproperty: true, alreadyLinkedInCoproperty: true })).toBe("staffUserTaken");
  });

  test("a member of the coproperty not yet linked may be linked", () => {
    expect(userLinkRefusal({ membershipInCoproperty: true, alreadyLinkedInCoproperty: false })).toBeNull();
  });
});

describe("document AAD and blind-index value (M52): tenant and row binding", () => {
  const TENANT_A = "11111111-1111-4111-8111-111111111111";
  const TENANT_B = "44444444-4444-4444-8444-444444444444";
  const STAFF_X = "22222222-2222-4222-8222-222222222222";

  test("the AAD names the tenant, the staff row and the field, and is lower-cased", () => {
    expect(staffDocumentAad(TENANT_A, STAFF_X)).toBe(`${TENANT_A}|${STAFF_X}|document`);
    expect(staffDocumentAad(TENANT_A.toUpperCase(), STAFF_X.toUpperCase())).toBe(staffDocumentAad(TENANT_A, STAFF_X));
    expect(staffDocumentAad(TENANT_B, STAFF_X)).not.toBe(staffDocumentAad(TENANT_A, STAFF_X));
  });

  test("the index value includes the tenant: the same document in another coproperty is another value", () => {
    const inA = staffDocumentIndexValue(TENANT_A, "CC", "1.020.304.050");
    const inB = staffDocumentIndexValue(TENANT_B, "CC", "1020304050");
    expect(inA).toBe(`${TENANT_A}|CC|1020304050`);
    expect(inA).not.toBe(inB);
  });

  test("the index value uses the canonical number and keeps the type: CC and CE differ", () => {
    expect(staffDocumentIndexValue(TENANT_A, "CC", " a-1.2 3 ")).toBe(staffDocumentIndexValue(TENANT_A, "CC", "A123"));
    expect(staffDocumentIndexValue(TENANT_A, "CC", "1020304050")).not.toBe(staffDocumentIndexValue(TENANT_A, "CE", "1020304050"));
  });
});
