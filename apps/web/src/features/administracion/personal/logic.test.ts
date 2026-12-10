// M52 personal: reglas puras de la UI (vigencia, validación del formulario, payloads del contrato).
import { describe, expect, test } from "bun:test";
import { createStaffInputSchema, type StaffAssignmentDto, type StaffRoleDto } from "@gestiaph/contracts/staff";
import {
  buildCreateStaffInput,
  documentLabel,
  canFinishAssignment,
  currentAssignment,
  rolesForTeam,
  roleLabel,
  todayInBogota,
  validateNewStaff,
  type NewStaffValues,
} from "./logic.ts";

const STAFF_ID = "7d1c4b2e-1f0a-4c3b-9a8e-2b5d6e7f8a90";
const SUPERVISOR_ID = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

function assignment(overrides: Partial<StaffAssignmentDto> = {}): StaffAssignmentDto {
  return {
    id: "9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b",
    copropertyId: "0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
    staffId: STAFF_ID,
    teamCode: "operativo",
    roleCode: "vigilante",
    supervisorStaffId: null,
    validFrom: "2026-01-01",
    validTo: null,
    status: "active",
    ...overrides,
  };
}

const values: NewStaffValues = {
  fullName: "  María Pérez  ",
  countryCode: "CO",
  documentType: "",
  documentNumber: "",
  teamCode: "operativo",
  roleCode: "vigilante",
  supervisorStaffId: "",
  validFrom: "2026-12-10",
};

describe("todayInBogota", () => {
  test("uses the Colombia calendar day, not the UTC day", () => {
    // 03:00 UTC on 11 Dec is still 10 Dec in Bogota (UTC-5).
    expect(todayInBogota(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-10");
  });
});

describe("currentAssignment", () => {
  const today = "2026-12-10";

  test("returns the active assignment in force today", () => {
    const open = assignment();
    expect(currentAssignment([open], today)).toBe(open);
  });

  test("ignores suspended and revoked assignments", () => {
    const suspended = assignment({ id: "a", status: "suspended" });
    const revoked = assignment({ id: "b", status: "revoked" });
    expect(currentAssignment([suspended, revoked], today)).toBeNull();
  });

  test("ignores assignments that have not started or already ended", () => {
    const future = assignment({ id: "c", validFrom: "2027-01-01" });
    const ended = assignment({ id: "d", validFrom: "2025-01-01", validTo: "2025-06-30" });
    expect(currentAssignment([future, ended], today)).toBeNull();
  });

  test("prefers the most recent validFrom when several are in force", () => {
    const older = assignment({ id: "e", validFrom: "2025-03-01" });
    const newer = assignment({ id: "f", validFrom: "2026-02-01" });
    expect(currentAssignment([older, newer], today)).toBe(newer);
  });
});

describe("canFinishAssignment", () => {
  const today = "2026-12-10";

  test("an open, active assignment that already started can be finished", () => {
    expect(canFinishAssignment(assignment({ validFrom: "2026-01-01" }), today)).toBe(true);
  });

  test("an assignment starting today can be finished (validFrom on or before today)", () => {
    expect(canFinishAssignment(assignment({ validFrom: today }), today)).toBe(true);
  });

  test("a future assignment (validFrom after today) cannot be finished", () => {
    expect(canFinishAssignment(assignment({ validFrom: "2026-12-11" }), today)).toBe(false);
  });

  test("an already ended assignment cannot be finished again", () => {
    expect(canFinishAssignment(assignment({ validTo: "2026-12-01" }), today)).toBe(false);
  });

  test("a suspended or revoked assignment cannot be finished", () => {
    expect(canFinishAssignment(assignment({ status: "suspended" }), today)).toBe(false);
    expect(canFinishAssignment(assignment({ status: "revoked" }), today)).toBe(false);
  });
});

describe("roleLabel and rolesForTeam", () => {
  const roles: StaffRoleDto[] = [
    { id: "11111111-1111-4111-8111-111111111111", copropertyId: "0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f", roleCode: "vigilante", teamCode: "operativo", nameEs: "Vigilante" },
    { id: "22222222-2222-4222-8222-222222222222", copropertyId: "0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f", roleCode: "recepcion", teamCode: "administrativo_conjunto", nameEs: null },
  ];

  test("uses the catalog name, and a readable roleCode when the name is missing", () => {
    expect(roleLabel(roles, "vigilante")).toBe("Vigilante");
    expect(roleLabel(roles, "recepcion")).toBe("Recepcion");
    expect(roleLabel(roles, "jefe_mantenimiento")).toBe("Jefe mantenimiento");
  });

  test("filters the catalog by team", () => {
    expect(rolesForTeam(roles, "operativo").map((r) => r.roleCode)).toEqual(["vigilante"]);
    expect(rolesForTeam(roles, "")).toEqual([]);
  });
});

describe("validateNewStaff", () => {
  test("accepts the valid form", () => {
    expect(validateNewStaff(values)).toEqual({});
  });

  test("rejects an empty name, a bad country code, a missing team or role, and an invalid date", () => {
    const errors = validateNewStaff({
      ...values,
      fullName: "   ",
      countryCode: "colombia",
      teamCode: "",
      roleCode: "",
      validFrom: "2026-02-30",
    });
    expect(errors).toEqual({ fullName: true, countryCode: true, teamCode: true, roleCode: true, validFrom: true });
  });
});

describe("document (CC, CE, PA, NIT, PEP, PPT): optional, type and number together", () => {
  test("no document is valid, and the payload carries no document key", () => {
    expect(validateNewStaff(values)).toEqual({});
    expect(buildCreateStaffInput(values)).not.toHaveProperty("document");
  });

  test("a type without a number, or a number without a type, is refused on the field that is missing", () => {
    expect(validateNewStaff({ ...values, documentType: "CC" })).toEqual({ documentNumber: true });
    expect(validateNewStaff({ ...values, documentNumber: "1020304050" })).toEqual({ documentType: true });
  });

  test("a number must be 4 to 20 letters or digits after removing dots, spaces and hyphens", () => {
    expect(validateNewStaff({ ...values, documentType: "CC", documentNumber: "12/34" })).toEqual({ documentNumber: true });
    expect(validateNewStaff({ ...values, documentType: "CC", documentNumber: "123" })).toEqual({ documentNumber: true });
    expect(validateNewStaff({ ...values, documentType: "CC", documentNumber: "1.020 304-050" })).toEqual({});
  });

  test("the payload carries the canonical number, and the contract accepts it", () => {
    const input = buildCreateStaffInput({ ...values, documentType: "CC", documentNumber: " 1.020.304.050 " });
    expect(input.document).toEqual({ type: "CC", number: "1020304050" });
    expect(createStaffInputSchema.safeParse(input).success).toBe(true);
  });

  test("the list label is the type and the mask; the number is never in it", () => {
    expect(documentLabel({ documentType: "CC", documentMasked: "••••4050" })).toBe("CC ••••4050");
    expect(documentLabel({ documentType: null, documentMasked: null })).toBeNull();
  });
});

describe("payloads match the M52 contract", () => {
  test("the one-call payload carries the trimmed member and its first assignment", () => {
    const input = buildCreateStaffInput(values);
    expect(input).toEqual({
      employment: "direct",
      countryCode: "CO",
      fullName: "María Pérez",
      assignment: { teamCode: "operativo", roleCode: "vigilante", supervisorStaffId: null, validFrom: "2026-12-10" },
    });
    expect(createStaffInputSchema.safeParse(input).success).toBe(true);
  });

  test("the payload carries the chosen supervisor", () => {
    const input = buildCreateStaffInput({ ...values, supervisorStaffId: SUPERVISOR_ID });
    expect(input.assignment?.supervisorStaffId).toBe(SUPERVISOR_ID);
    expect(createStaffInputSchema.safeParse(input).success).toBe(true);
  });

  test("the assignment never carries validTo: a new assignment starts open", () => {
    const input = buildCreateStaffInput(values);
    expect(input.assignment).not.toHaveProperty("validTo");
    expect(createStaffInputSchema.safeParse({ ...input, assignment: { ...input.assignment, validTo: "2027-01-01" } }).success).toBe(false);
  });
});
