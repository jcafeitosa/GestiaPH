// HTTP tests for the M52 staff core routes through app.handle: POST/GET /v1/workforce/staff, GET /v1/workforce/staff/me,
// GET /v1/workforce/teams, POST /v1/workforce/staff/:id/assignments, PATCH /v1/workforce/staff/:id/assignments/:aid.
// Each suite covers the happy path with the right role, a 403 for a residente, a 404 for a row of another coproperty,
// and a 400 for an invalid body. Responses are parsed with the contract schemas. Needs TEST_DATABASE_URL and the staff
// tables (migration 0101); otherwise the whole suite is skipped.
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";
import { beforeAll, beforeEach, afterAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import {
  createAssignmentResponseSchema,
  createStaffResponseSchema,
  staffCatalogResponseSchema,
  staffListResponseSchema,
  staffOwnResponseSchema,
  updateAssignmentResponseSchema,
} from "@gestiaph/contracts/staff";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import {
  copropertyManagements,
  memberships,
  staffAssignments,
  staffChangeLog,
  staffMembers,
  staffRoleCatalog,
  staffTeams,
  user,
} from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const COPROPERTIES = [DEV_COPROPERTY_A, DEV_COPROPERTY_B];
const RUN = crypto.randomUUID().slice(0, 8);

// [user, coproperty, roles] for the memberships this suite needs. ALPHA and BETA are admin_ph of A and B.
const MEMBERSHIPS = [
  { userId: DEV_USER_ALPHA, copropertyId: DEV_COPROPERTY_A, roles: ["admin_ph"] },
  { userId: DEV_USER_BETA, copropertyId: DEV_COPROPERTY_B, roles: ["admin_ph"] },
  { userId: DEV_USER_DELTA, copropertyId: DEV_COPROPERTY_A, roles: ["porteria"] },
  { userId: DEV_USER_ZETA, copropertyId: DEV_COPROPERTY_A, roles: ["residente"] },
  { userId: DEV_USER_THETA, copropertyId: DEV_COPROPERTY_A, roles: ["staff"] },
] as const;

describe.skipIf(!enabled)("M52 staff routes (HTTP, Postgres)", () => {
  const app = createApp();
  const asAdmin = { user: DEV_USER_ALPHA, copro: DEV_COPROPERTY_A };
  const asAdminB = { user: DEV_USER_BETA, copro: DEV_COPROPERTY_B };
  const asPorteria = { user: DEV_USER_DELTA, copro: DEV_COPROPERTY_A };
  const asResidente = { user: DEV_USER_ZETA, copro: DEV_COPROPERTY_A };
  const asStaff = { user: DEV_USER_THETA, copro: DEV_COPROPERTY_A };

  type Opts = { user?: string; copro?: string; method: string; body?: unknown; raw?: string };
  function call(path: string, opts: Opts): Promise<Response> {
    const headers = new Headers();
    if (opts.user) headers.set("x-dev-user-id", opts.user);
    if (opts.copro) headers.set("x-coproperty-id", opts.copro);
    const body = opts.raw !== undefined ? opts.raw : opts.body !== undefined ? JSON.stringify(opts.body) : undefined;
    if (body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: opts.method, headers, body })));
  }

  const validFrom = "2026-01-15";
  const member = (name: string) => ({ countryCode: "CO", fullName: `${name} ${RUN}` });

  /** Creates a member in A through the route (as admin_ph) and returns its id. */
  async function createMemberInA(name = "Luz"): Promise<string> {
    const res = await call("/v1/workforce/staff", { ...asAdmin, method: "POST", body: member(name) });
    expect(res.status).toBe(201);
    return createStaffResponseSchema.parse(await res.json()).staff.id;
  }

  /** Adds an open assignment to a member of A through the route and returns the assignment id. */
  async function addAssignmentInA(staffId: string): Promise<string> {
    const res = await call(`/v1/workforce/staff/${staffId}/assignments`, {
      ...asAdmin,
      method: "POST",
      body: { teamCode: "operativo", roleCode: "aseadora", validFrom },
    });
    expect(res.status).toBe(201);
    return createAssignmentResponseSchema.parse(await res.json()).assignment.id;
  }

  beforeAll(async () => {
    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCopropertiesLinked([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ]);
    for (const id of [DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_DELTA, DEV_USER_ZETA, DEV_USER_THETA]) {
      await db
        .insert(user)
        .values({ id, name: "staff-http", email: `${id}@test.local`, emailVerified: true, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    for (const m of MEMBERSHIPS) {
      await ownerTx(m.copropertyId, (tx) =>
        tx
          .insert(memberships)
          .values({ ...m, roles: [...m.roles], managementCompanyId: DEV_MANAGEMENT_COMPANY_ID })
          .onConflictDoNothing(),
      );
    }
  });

  // Each test starts from an empty staff table with the team and role catalog seeded in both coproperties.
  beforeEach(async () => {
    for (const c of COPROPERTIES) {
      await ownerTx(c, async (tx) => {
        await tx.delete(staffChangeLog);
        await tx.delete(staffAssignments);
        await tx.delete(staffMembers);
        await tx.delete(staffRoleCatalog);
        await tx.delete(staffTeams);
      });
      await ownerTx(c, async (tx) => {
        await tx.insert(staffTeams).values({ copropertyId: c, teamCode: "operativo", nameEs: "Operativo" });
        await tx
          .insert(staffRoleCatalog)
          .values({ copropertyId: c, roleCode: "aseadora", teamCode: "operativo", nameEs: "Aseadora" });
      });
    }
  });

  afterAll(async () => {
    for (const c of COPROPERTIES) {
      await ownerTx(c, async (tx) => {
        await tx.delete(staffChangeLog);
        await tx.delete(staffAssignments);
        await tx.delete(staffMembers);
        await tx.delete(staffRoleCatalog);
        await tx.delete(staffTeams);
      });
    }
    for (const m of MEMBERSHIPS) {
      await ownerTx(m.copropertyId, (tx) => tx.delete(memberships).where(eq(memberships.userId, m.userId)));
    }
    // Remove the A/B links to the dev management company this suite created: the cross-tenant probe
    // owns B through a different company, and a leftover B link to A's company reads as a leak there.
    for (const c of COPROPERTIES) {
      await ownerTx(c, async (tx) => {
        await tx.execute(sql`select set_config('app.management_company_id', ${DEV_MANAGEMENT_COMPANY_ID}, true)`);
        await tx
          .delete(copropertyManagements)
          .where(
            and(
              eq(copropertyManagements.copropertyId, c),
              eq(copropertyManagements.managementCompanyId, DEV_MANAGEMENT_COMPANY_ID),
            ),
          );
      });
    }
  });

  // ---- POST /v1/workforce/staff ----

  test("create staff: admin_ph gets 201 with the member and its first assignment (contract shape)", async () => {
    const res = await call("/v1/workforce/staff", {
      ...asAdmin,
      method: "POST",
      body: { ...member("Ana"), assignment: { teamCode: "operativo", roleCode: "aseadora", validFrom } },
    });
    expect(res.status).toBe(201);
    const parsed = createStaffResponseSchema.safeParse(await res.json());
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.assignment?.roleCode).toBe("aseadora");
  });

  test("create staff: a residente gets 403 forbidden_role and nothing is written", async () => {
    const res = await call("/v1/workforce/staff", { ...asResidente, method: "POST", body: member("Zeta") });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
    const list = await call("/v1/workforce/staff", { ...asAdmin, method: "GET" });
    expect(((await list.json()) as { items: unknown[] }).items).toEqual([]);
  });

  test("create staff: an unknown key (document_number) or a non-object body is 400 validation_failed", async () => {
    const extra = await call("/v1/workforce/staff", {
      ...asAdmin,
      method: "POST",
      body: { ...member("Bea"), document_number: "123" },
    });
    expect(extra.status).toBe(400);
    expect(((await extra.json()) as { error: string }).error).toBe("validation_failed");
    const notObject = await call("/v1/workforce/staff", { ...asAdmin, method: "POST", raw: "[1,2]" });
    expect(notObject.status).toBe(400);
  });

  // ---- GET /v1/workforce/staff ----

  test("list staff: admin_ph sees the member with its assignments; a residente gets 403", async () => {
    const id = await createMemberInA("Listada");
    await addAssignmentInA(id);
    const ok = await call("/v1/workforce/staff", { ...asAdmin, method: "GET" });
    expect(ok.status).toBe(200);
    const parsed = staffListResponseSchema.parse(await ok.json());
    const row = parsed.items.find((s) => s.id === id);
    expect(row?.assignments).toHaveLength(1);
    const denied = await call("/v1/workforce/staff", { ...asResidente, method: "GET" });
    expect(denied.status).toBe(403);
  });

  test("list staff: a user of B sees none of A's members (tenant isolation, not a 404)", async () => {
    await createMemberInA("Solo A");
    const res = await call("/v1/workforce/staff", { ...asAdminB, method: "GET" });
    expect(res.status).toBe(200);
    expect(staffListResponseSchema.parse(await res.json()).items).toEqual([]);
  });

  // ---- GET /v1/workforce/staff/me ----

  test("own record: the linked staff user gets 200 with its own member", async () => {
    const created = await call("/v1/workforce/staff", {
      ...asAdmin,
      method: "POST",
      body: { ...member("Theta"), userId: DEV_USER_THETA },
    });
    expect(created.status).toBe(201);
    const res = await call("/v1/workforce/staff/me", { ...asStaff, method: "GET" });
    expect(res.status).toBe(200);
    const parsed = staffOwnResponseSchema.parse(await res.json());
    expect(parsed.staff.userId).toBe(DEV_USER_THETA);
  });

  test("own record: a residente gets 403 forbidden_role; a coproperty header of B is refused 403 forbidden_coproperty", async () => {
    const denied = await call("/v1/workforce/staff/me", { ...asResidente, method: "GET" });
    expect(denied.status).toBe(403);
    expect(((await denied.json()) as { error: string }).error).toBe("forbidden_role");
    const otherTenant = await call("/v1/workforce/staff/me", { user: DEV_USER_THETA, copro: DEV_COPROPERTY_B, method: "GET" });
    expect(otherTenant.status).toBe(403);
    expect(((await otherTenant.json()) as { error: string }).error).toBe("forbidden_coproperty");
  });

  // ---- GET /v1/workforce/teams ----

  test("teams: porteria gets 200 with the teams and roles of its coproperty only", async () => {
    const res = await call("/v1/workforce/teams", { ...asPorteria, method: "GET" });
    expect(res.status).toBe(200);
    const parsed = staffCatalogResponseSchema.parse(await res.json());
    // First catalog read provisions the closed spec catalog (2 teams, 12 roles) for that coproperty.
    expect(parsed.teams.map((t) => t.teamCode)).toEqual(["administrativo_conjunto", "operativo"]);
    expect(parsed.roles).toHaveLength(12);
    expect(parsed.roles.map((r) => r.roleCode)).toContain("aseadora");
    expect(parsed.teams.every((t) => t.copropertyId === DEV_COPROPERTY_A)).toBe(true);
  });

  test("teams: a residente gets 403; a user of B gets B's catalog, never A's", async () => {
    expect((await call("/v1/workforce/teams", { ...asResidente, method: "GET" })).status).toBe(403);
    const res = await call("/v1/workforce/teams", { ...asAdminB, method: "GET" });
    expect(res.status).toBe(200);
    const parsed = staffCatalogResponseSchema.parse(await res.json());
    expect(parsed.teams.every((t) => t.copropertyId === DEV_COPROPERTY_B)).toBe(true);
  });

  // ---- POST /v1/workforce/staff/:id/assignments ----

  test("add assignment: admin_ph gets 201 with the assignment on its member", async () => {
    const id = await createMemberInA();
    const res = await call(`/v1/workforce/staff/${id}/assignments`, {
      ...asAdmin,
      method: "POST",
      body: { teamCode: "operativo", roleCode: "aseadora", validFrom },
    });
    expect(res.status).toBe(201);
    const parsed = createAssignmentResponseSchema.parse(await res.json());
    expect(parsed.assignment.staffId).toBe(id);
    expect(parsed.assignment.status).toBe("active");
  });

  test("add assignment: a residente gets 403; a member of A seen from B answers 404 staff_member_not_found", async () => {
    const id = await createMemberInA();
    const body = { teamCode: "operativo", roleCode: "aseadora", validFrom };
    const denied = await call(`/v1/workforce/staff/${id}/assignments`, { ...asResidente, method: "POST", body });
    expect(denied.status).toBe(403);
    const foreign = await call(`/v1/workforce/staff/${id}/assignments`, { ...asAdminB, method: "POST", body });
    expect(foreign.status).toBe(404);
    expect(((await foreign.json()) as { error: string }).error).toBe("staff_member_not_found");
  });

  test("add assignment: an invalid body is 400 validation_failed (validTo before validFrom, or a bad team)", async () => {
    const id = await createMemberInA();
    const reversed = await call(`/v1/workforce/staff/${id}/assignments`, {
      ...asAdmin,
      method: "POST",
      body: { teamCode: "operativo", roleCode: "aseadora", validFrom, validTo: "2025-12-01" },
    });
    expect(reversed.status).toBe(400);
    expect(((await reversed.json()) as { error: string }).error).toBe("validation_failed");
    const badTeam = await call(`/v1/workforce/staff/${id}/assignments`, {
      ...asAdmin,
      method: "POST",
      body: { teamCode: "gerencia", roleCode: "aseadora", validFrom },
    });
    expect(badTeam.status).toBe(400);
  });

  // ---- PATCH /v1/workforce/staff/:id/assignments/:aid ----

  test("patch assignment: admin_ph ends it with validTo and gets 200 with the new state", async () => {
    const id = await createMemberInA();
    const aid = await addAssignmentInA(id);
    const res = await call(`/v1/workforce/staff/${id}/assignments/${aid}`, {
      ...asAdmin,
      method: "PATCH",
      body: { validTo: "2026-06-30" },
    });
    expect(res.status).toBe(200);
    const parsed = updateAssignmentResponseSchema.parse(await res.json());
    expect(parsed.assignment.id).toBe(aid);
    expect(parsed.assignment.validTo).toBe("2026-06-30");
  });

  test("patch assignment: a residente gets 403; an assignment of A seen from B answers 404 staff_assignment_not_found", async () => {
    const id = await createMemberInA();
    const aid = await addAssignmentInA(id);
    const denied = await call(`/v1/workforce/staff/${id}/assignments/${aid}`, {
      ...asResidente,
      method: "PATCH",
      body: { status: "revoked" },
    });
    expect(denied.status).toBe(403);
    const foreign = await call(`/v1/workforce/staff/${id}/assignments/${aid}`, {
      ...asAdminB,
      method: "PATCH",
      body: { status: "revoked" },
    });
    expect(foreign.status).toBe(404);
    expect(((await foreign.json()) as { error: string }).error).toBe("staff_assignment_not_found");
  });

  test("patch assignment: an empty body, an unknown key or a bad status is 400 validation_failed", async () => {
    const id = await createMemberInA();
    const aid = await addAssignmentInA(id);
    for (const body of [{}, { teamCode: "operativo" }, { status: "archivada" }]) {
      const res = await call(`/v1/workforce/staff/${id}/assignments/${aid}`, { ...asAdmin, method: "PATCH", body });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: string }).error).toBe("validation_failed");
    }
  });
});
