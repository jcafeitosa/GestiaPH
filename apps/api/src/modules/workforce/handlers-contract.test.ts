// M52 staff: the JSON that the handlers produce must parse with the zod contract in @gestiaph/contracts/staff.
// The service is replaced by spies that return rows in the service's own shape, so the handler's response body is
// what is parsed. No database: this file runs in every environment. Dev auth is active (admin_ph in coproperty A).
import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import {
  createAssignmentResponseSchema,
  createStaffInputSchema,
  createStaffResponseSchema,
  staffCatalogResponseSchema,
  staffListResponseSchema,
} from "@gestiaph/contracts/staff";
import { DEV_COPROPERTY_A, DEV_USER_ALPHA, DEV_USER_ZETA, resetDevTenantStore } from "../../tenant/dev-store.ts";
import { handleCreateStaffAssignment, handleCreateStaffMember, handleListStaffMembers, handleListStaffTeams } from "./handlers.ts";
import * as service from "./service.ts";
import { StaffDomainError } from "./service.ts";

const STAFF_ID = "22222222-2222-4222-8222-222222222222";
const SUP_ID = "33333333-3333-4333-8333-333333333333";
const ASSIGNMENT_ID = "44444444-4444-4444-8444-444444444444";
const TEAM_ID = "55555555-5555-4555-8555-555555555555";
const ROLE_ID = "66666666-6666-4666-8666-666666666666";
const NOW = "2026-12-10T12:00:00.000Z";

const staffRow = {
  id: STAFF_ID,
  copropertyId: DEV_COPROPERTY_A,
  employment: "direct" as const,
  countryCode: "CO",
  fullName: "Luz Marina Gómez",
  userId: null,
  active: true,
  documentType: null,
  documentMasked: null,
  createdAt: NOW,
  updatedAt: NOW,
};

const assignmentRow = {
  id: ASSIGNMENT_ID,
  copropertyId: DEV_COPROPERTY_A,
  staffId: STAFF_ID,
  teamCode: "operativo",
  roleCode: "aseadora",
  supervisorStaffId: SUP_ID,
  validFrom: "2026-01-15",
  validTo: null,
  status: "active",
};

function req(method: string, body?: unknown): Request {
  const headers: Record<string, string> = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ALPHA };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request("http://localhost/v1/workforce/staff", {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const json = async (res: Response): Promise<unknown> => JSON.parse(await res.text()) as unknown;

beforeEach(() => {
  resetDevTenantStore();
});

afterEach(() => {
  mock.restore();
});

describe("M52 handler JSON matches the staff contract", () => {
  test("GET /v1/workforce/staff answers { items } with members and their assignments", async () => {
    spyOn(service, "listStaffMembers").mockResolvedValue([{ ...staffRow, assignments: [assignmentRow] }]);
    const res = await handleListStaffMembers(req("GET"));
    expect(res.status).toBe(200);
    const body = staffListResponseSchema.parse(await json(res));
    expect(body.items[0]?.assignments).toHaveLength(1);
  });

  test("GET /v1/workforce/teams answers { teams, roles } with roles at the top and copropertyId on each row", async () => {
    spyOn(service, "listStaffTeams").mockResolvedValue({
      teams: [{ id: TEAM_ID, copropertyId: DEV_COPROPERTY_A, teamCode: "operativo", nameEs: "Operativo" }],
      roles: [{ id: ROLE_ID, copropertyId: DEV_COPROPERTY_A, roleCode: "aseadora", teamCode: "operativo", nameEs: null }],
    });
    const res = await handleListStaffTeams(req("GET"));
    const raw = (await json(res)) as Record<string, unknown>;
    expect(Object.keys(raw).sort()).toEqual(["roles", "teams"]);
    const body = staffCatalogResponseSchema.parse(raw);
    expect(body.roles[0]?.roleCode).toBe("aseadora");
  });

  test("POST /v1/workforce/staff with an assignment answers staff and assignment, parsed by the contract", async () => {
    spyOn(service, "createStaffMember").mockResolvedValue({ staff: staffRow, assignment: assignmentRow });
    const input = createStaffInputSchema.parse({
      employment: "direct",
      countryCode: "CO",
      fullName: "Luz Marina Gómez",
      assignment: { teamCode: "operativo", roleCode: "aseadora", supervisorStaffId: null, validFrom: "2026-01-15" },
    });
    const res = await handleCreateStaffMember(req("POST", input));
    expect(res.status).toBe(201);
    const body = createStaffResponseSchema.parse(await json(res));
    expect(body.assignment?.roleCode).toBe("aseadora");
  });

  test("POST /v1/workforce/staff without an assignment answers assignment: null", async () => {
    spyOn(service, "createStaffMember").mockResolvedValue({ staff: staffRow, assignment: null });
    const res = await handleCreateStaffMember(req("POST", { countryCode: "CO", fullName: "Luz" }));
    expect(res.status).toBe(201);
    expect(createStaffResponseSchema.parse(await json(res)).assignment).toBeNull();
  });

  test("POST /v1/workforce/staff/:id/assignments answers { assignment }", async () => {
    spyOn(service, "createStaffAssignment").mockResolvedValue(assignmentRow);
    const res = await handleCreateStaffAssignment(
      req("POST", { teamCode: "operativo", roleCode: "aseadora", validFrom: "2026-01-15" }),
      STAFF_ID,
    );
    expect(res.status).toBe(201);
    createAssignmentResponseSchema.parse(await json(res));
  });
});

describe("M52 handler answers the document as type and mask only", () => {
  const NUMBER = "1020304050";

  test("POST with a document answers documentType and documentMasked, and the number appears nowhere in the body", async () => {
    const masked = { ...staffRow, documentType: "CC" as const, documentMasked: "••••4050" };
    spyOn(service, "createStaffMember").mockResolvedValue({ staff: masked, assignment: null });
    const res = await handleCreateStaffMember(
      req("POST", { countryCode: "CO", fullName: "Luz", document: { type: "CC", number: "1.020.304.050" } }),
    );
    expect(res.status).toBe(201);
    const text = await res.text();
    expect(text).not.toContain(NUMBER);
    expect(text).not.toContain("1.020.304.050");
    const body = createStaffResponseSchema.parse(JSON.parse(text));
    expect(body.staff.documentType).toBe("CC");
    expect(body.staff.documentMasked).toBe("••••4050");
  });

  test("a document already registered in the coproperty answers 409 staff_document_taken", async () => {
    spyOn(service, "createStaffMember").mockRejectedValue(new StaffDomainError("staffDocumentTaken"));
    const res = await handleCreateStaffMember(
      req("POST", { countryCode: "CO", fullName: "Luz", document: { type: "CC", number: NUMBER } }),
    );
    expect(res.status).toBe(409);
    expect(((await json(res)) as { error: string }).error).toBe("staff_document_taken");
  });

  test("a document with an unknown type is refused before the service runs", async () => {
    const spy = spyOn(service, "createStaffMember");
    const res = await handleCreateStaffMember(
      req("POST", { countryCode: "CO", fullName: "Luz", document: { type: "DNI", number: NUMBER } }),
    );
    expect(res.status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("M52 handler refusals carry the contract error keys", () => {
  test("a user without membership in the coproperty answers 400 user_not_in_tenant", async () => {
    spyOn(service, "createStaffMember").mockRejectedValue(new StaffDomainError("userNotInTenant"));
    const res = await handleCreateStaffMember(req("POST", { countryCode: "CO", fullName: "Luz", userId: DEV_USER_ZETA }));
    expect(res.status).toBe(400);
    expect(((await json(res)) as { error: string }).error).toBe("user_not_in_tenant");
  });

  test("a user already linked to another staff member answers 409 staff_user_taken", async () => {
    spyOn(service, "createStaffMember").mockRejectedValue(new StaffDomainError("staffUserTaken"));
    const res = await handleCreateStaffMember(req("POST", { countryCode: "CO", fullName: "Luz", userId: DEV_USER_ZETA }));
    expect(res.status).toBe(409);
    expect(((await json(res)) as { error: string }).error).toBe("staff_user_taken");
  });

  test("an assignment with a field outside the create contract is refused before the service runs", async () => {
    const spy = spyOn(service, "createStaffMember");
    const res = await handleCreateStaffMember(
      req("POST", {
        countryCode: "CO",
        fullName: "Luz",
        assignment: { teamCode: "operativo", roleCode: "aseadora", validFrom: "2026-01-15", validTo: "2026-06-30" },
      }),
    );
    expect(res.status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });

  test("a residente still gets 403 and the service is not called", async () => {
    const spy = spyOn(service, "listStaffMembers");
    const headers = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ZETA };
    const res = await handleListStaffMembers(new Request("http://localhost/v1/workforce/staff", { headers }));
    expect(res.status).toBe(403);
    expect(spy).not.toHaveBeenCalled();
  });
});
