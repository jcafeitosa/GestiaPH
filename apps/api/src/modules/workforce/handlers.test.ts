// M52 staff core: auth, role and input validation that answer before any database query.
// Handlers are called directly (not through app.handle), because app.handle wraps each route in a transaction and
// would need a database even for refusals. Dev auth is active for this file.
import { beforeEach, describe, expect, test } from "bun:test";
import { getTableColumns } from "drizzle-orm";
import { staffMemberSchema } from "@gestiaph/contracts/staff";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { staffAssignments, staffChangeLog, staffMembers, staffRoleCatalog, staffTeams } from "../../db/schema.ts";
import {
  canReadOwnStaff,
  canReadTeams,
  canWriteStaff,
  handleCreateStaffAssignment,
  handleCreateStaffMember,
  handleGetOwnStaff,
  handleListStaffMembers,
  handleListStaffTeams,
  handleUpdateStaffAssignment,
} from "./handlers.ts";
import { toStaffAssignmentRow, toStaffMemberRow } from "./service.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const STAFF_ID = "22222222-2222-4222-8222-222222222222";
const ASSIGNMENT_ID = "44444444-4444-4444-8444-444444444444";

function req(method: string, user: string | null, body?: unknown): Request {
  const headers: Record<string, string> = { "x-coproperty-id": DEV_COPROPERTY_A };
  if (user) headers["x-dev-user-id"] = user;
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request("http://localhost/v1/workforce", {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const member = { countryCode: "CO", fullName: "Luz Marina Gómez" };
const assignment = {
  teamCode: "operativo",
  roleCode: "aseadora",
  validFrom: "2026-01-15",
};

describe("M52 staff routes: auth", () => {
  test("every route is refused without a session", async () => {
    expect((await handleListStaffTeams(req("GET", null))).status).toBe(401);
    expect((await handleCreateStaffMember(req("POST", null, member))).status).toBe(401);
    expect((await handleListStaffMembers(req("GET", null))).status).toBe(401);
    expect((await handleGetOwnStaff(req("GET", null))).status).toBe(401);
    expect((await handleCreateStaffAssignment(req("POST", null, assignment), STAFF_ID)).status).toBe(401);
    expect((await handleUpdateStaffAssignment(req("PATCH", null, { status: "revoked" }), STAFF_ID, ASSIGNMENT_ID)).status).toBe(401);
  });
});

describe("M52 staff routes: residente is refused on every route", () => {
  test("reads and writes answer 403", async () => {
    expect((await handleListStaffTeams(req("GET", DEV_USER_ZETA))).status).toBe(403);
    expect((await handleCreateStaffMember(req("POST", DEV_USER_ZETA, member))).status).toBe(403);
    expect((await handleListStaffMembers(req("GET", DEV_USER_ZETA))).status).toBe(403);
    expect((await handleGetOwnStaff(req("GET", DEV_USER_ZETA))).status).toBe(403);
    expect((await handleCreateStaffAssignment(req("POST", DEV_USER_ZETA, assignment), STAFF_ID)).status).toBe(403);
    expect(
      (await handleUpdateStaffAssignment(req("PATCH", DEV_USER_ZETA, { status: "revoked" }), STAFF_ID, ASSIGNMENT_ID))
        .status,
    ).toBe(403);
  });
});

describe("M52 staff routes: role guards (pure, no dev user needed)", () => {
  test("teams are readable by admin_ph and porteria only", () => {
    expect(canReadTeams([Role.ADMIN_PH])).toBe(true);
    expect(canReadTeams([Role.PORTERIA])).toBe(true);
    expect(canReadTeams([Role.STAFF])).toBe(false);
    expect(canReadTeams([Role.PRESIDENTE_CONSEJO, Role.CONSEJERO])).toBe(false);
  });

  test("writes are admin_ph only, including porteria and the council", () => {
    expect(canWriteStaff([Role.ADMIN_PH])).toBe(true);
    expect(canWriteStaff([Role.PORTERIA])).toBe(false);
    expect(canWriteStaff([Role.DIRECTOR])).toBe(false);
    expect(canWriteStaff([Role.PRESIDENTE_CONSEJO])).toBe(false);
  });

  test("own record is for staff only", () => {
    expect(canReadOwnStaff([Role.STAFF])).toBe(true);
    expect(canReadOwnStaff([Role.ADMIN_PH])).toBe(false);
  });

  test("copropietario and residente are refused by every guard", () => {
    for (const guard of [canReadTeams, canWriteStaff, canReadOwnStaff]) {
      expect(guard([Role.COPROPIETARIO])).toBe(false);
      expect(guard([Role.RESIDENTE])).toBe(false);
    }
  });

  test("a staff user who is not admin_ph cannot write (writes stay admin only)", async () => {
    expect((await handleCreateStaffMember(req("POST", DEV_USER_THETA, member))).status).toBe(403);
    expect((await handleListStaffTeams(req("GET", DEV_USER_THETA))).status).toBe(403);
  });
});

describe("M52 staff routes: input validation (admin_ph, before the database)", () => {
  test("create member without country_code is refused", async () => {
    const res = await handleCreateStaffMember(req("POST", DEV_USER_ALPHA, { fullName: "Ana" }));
    expect(res.status).toBe(400);
  });

  test("create member with employment other than direct is refused", async () => {
    const res = await handleCreateStaffMember(req("POST", DEV_USER_ALPHA, { ...member, employment: "agent" }));
    expect(res.status).toBe(400);
  });

  test("create member with a document field is refused", async () => {
    const res = await handleCreateStaffMember(
      req("POST", DEV_USER_ALPHA, { ...member, document_number: "1020304050" }),
    );
    expect(res.status).toBe(400);
  });

  test("assignment with an invalid date range is refused", async () => {
    const res = await handleCreateStaffAssignment(
      req("POST", DEV_USER_ALPHA, { ...assignment, validTo: "2025-01-01" }),
      STAFF_ID,
    );
    expect(res.status).toBe(400);
  });

  test("assignment whose body staffId differs from the path is refused", async () => {
    const other = "55555555-5555-4555-8555-555555555555";
    const res = await handleCreateStaffAssignment(req("POST", DEV_USER_ALPHA, { ...assignment, staffId: other }), STAFF_ID);
    expect(res.status).toBe(400);
  });

  test("assignment on a malformed staff id answers not found without querying", async () => {
    const res = await handleCreateStaffAssignment(req("POST", DEV_USER_ALPHA, assignment), "not-a-uuid");
    expect(res.status).toBe(404);
  });

  test("patch on a malformed id answers not found without querying", async () => {
    const res = await handleUpdateStaffAssignment(
      req("PATCH", DEV_USER_ALPHA, { status: "revoked" }),
      "not-a-uuid",
      ASSIGNMENT_ID,
    );
    expect(res.status).toBe(404);
  });

  test("patch with an empty body is refused", async () => {
    const res = await handleUpdateStaffAssignment(req("PATCH", DEV_USER_ALPHA, {}), STAFF_ID, ASSIGNMENT_ID);
    expect(res.status).toBe(400);
  });
});

describe("M52 staff API never returns the document number", () => {
  const ALLOWED_DOCUMENT_COLUMNS = ["document_type", "document_ciphertext", "document_blind_index"];

  test("the only document columns are the encrypted set; no column holds the plaintext number", () => {
    for (const table of [staffMembers, staffAssignments, staffChangeLog, staffTeams, staffRoleCatalog]) {
      const columns = Object.values(getTableColumns(table)) as Array<{ name: string }>;
      for (const column of columns) {
        if (!/document/i.test(column.name)) continue;
        expect(ALLOWED_DOCUMENT_COLUMNS).toContain(column.name);
      }
    }
  });

  test("the contract for a member exposes documentType and documentMasked, never the number or its ciphertext", () => {
    const keys = Object.keys(staffMemberSchema.shape);
    expect(keys).toContain("documentType");
    expect(keys).toContain("documentMasked");
    expect(keys.some((k) => /number|cipher|blind|last4|^document$/i.test(k))).toBe(false);
  });

  test("the response mappers emit only the listed fields, and the mask instead of the number", () => {
    const row = toStaffMemberRow(
      {
        id: STAFF_ID,
        copropertyId: DEV_COPROPERTY_A,
        employment: "direct",
        countryCode: "CO",
        fullName: "Luz",
        userId: null,
        active: true,
        documentType: "CC",
        documentCiphertext: "v1:k1:AAAA:AAAA:AAAA",
        documentBlindIndex: "ab".repeat(32),
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-01T00:00:00Z"),
      } as never,
      "••••4050",
    );
    expect(Object.keys(row).sort()).toEqual(
      [
        "active",
        "copropertyId",
        "countryCode",
        "createdAt",
        "documentMasked",
        "documentType",
        "employment",
        "fullName",
        "id",
        "updatedAt",
        "userId",
      ].sort(),
    );
    expect(row.documentType).toBe("CC");
    expect(row.documentMasked).toBe("••••4050");
    expect(JSON.stringify(row)).not.toContain("v1:k1");
    const a = toStaffAssignmentRow({
      id: ASSIGNMENT_ID,
      copropertyId: DEV_COPROPERTY_A,
      staffId: STAFF_ID,
      teamCode: "operativo",
      roleCode: "aseadora",
      supervisorStaffId: null,
      validFrom: "2026-01-15",
      validTo: null,
      status: "active",
    });
    expect(Object.keys(a).some((k) => /document/i.test(k))).toBe(false);
  });
});
