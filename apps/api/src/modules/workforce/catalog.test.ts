// M52 workforce catalog provisioning (Postgres, RLS). A tenant that never had a catalog (real
// production coproperties, unlike the demo seed) must end up with the 2 spec teams and 12 roles,
// idempotently, without leaking across tenants, and staff creation with an assignment must pass.
// Skipped without TEST_DATABASE_URL or before migration 0101, like the tenant-isolation suite.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import {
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
} from "../../tenant/dev-store.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { backfillWorkforceCatalog, provisionWorkforceCatalog, WORKFORCE_ROLES, WORKFORCE_TEAMS } from "./catalog.ts";
import { createStaffMember, listStaffTeams } from "./service.ts";

async function staffTablesReady(): Promise<boolean> {
  if (!process.env.TEST_DATABASE_URL) return false;
  try {
    const rows = (await db.execute(
      sql`select to_regclass('public.staff_teams') is not null as ok`,
    )) as unknown as Array<{ ok: boolean }>;
    return rows[0]?.ok === true;
  } catch {
    return false;
  }
}

const DB_TESTS = await staffTablesReady();

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

async function clearStaff(copropertyId: string): Promise<void> {
  await ownerTx(copropertyId, async (tx) => {
    await tx.delete(staffChangeLog);
    await tx.delete(staffAssignments);
    await tx.delete(staffMembers);
    await tx.delete(staffRoleCatalog);
    await tx.delete(staffTeams);
  });
}

async function catalogCounts(ctx: TenantContext): Promise<{ teams: number; roles: number }> {
  return withTenantContext(ctx, async (tx) => ({
    teams: (await tx.select().from(staffTeams)).length,
    roles: (await tx.select().from(staffRoleCatalog)).length,
  }));
}

describe("M52 workforce catalog constant", () => {
  test("the shared catalog is the closed spec list: 2 teams, 12 roles, every role in a known team", () => {
    expect(WORKFORCE_TEAMS.map((t) => t.teamCode)).toEqual(["operativo", "administrativo_conjunto"]);
    expect(WORKFORCE_ROLES).toHaveLength(12);
    expect(new Set(WORKFORCE_ROLES.map((r) => r.roleCode)).size).toBe(12);
    expect(WORKFORCE_ROLES.map((role) => `${role.roleCode}:${role.teamCode}`).sort()).toEqual([
      "aseadora:operativo",
      "atencion_residente:administrativo_conjunto",
      "cartera_apoyo:administrativo_conjunto",
      "compras_apoyo:administrativo_conjunto",
      "contabilidad_apoyo:administrativo_conjunto",
      "jardinero:operativo",
      "jefe_mantenimiento:operativo",
      "mantenimiento:operativo",
      "otro_operativo:operativo",
      "piscinero:operativo",
      "portero:operativo",
      "recepcion:administrativo_conjunto",
    ]);
    for (const role of WORKFORCE_ROLES) {
      expect(WORKFORCE_TEAMS.some((t) => t.teamCode === role.teamCode)).toBe(true);
      expect(role.nameEs.length).toBeGreaterThan(0);
    }
  });
});

describe.skipIf(!DB_TESTS)("M52 workforce catalog provisioning (Postgres, RLS)", () => {
  beforeAll(async () => {
    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCopropertiesLinked([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .insert(user)
        .values({ id: DEV_USER_ALPHA, name: "Prueba M52", email: `${DEV_USER_ALPHA}@test.local`, emailVerified: true, createdAt: now, updatedAt: now })
        .onConflictDoNothing(),
    );
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .insert(memberships)
        .values({ userId: DEV_USER_ALPHA, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["admin_ph"] })
        .onConflictDoNothing(),
    );
  });

  beforeEach(async () => {
    await clearStaff(DEV_COPROPERTY_A);
    await clearStaff(DEV_COPROPERTY_B);
  });

  afterAll(async () => {
    await clearStaff(DEV_COPROPERTY_A);
    await clearStaff(DEV_COPROPERTY_B);
  });

  test("provisioning a new tenant creates 2 teams and 12 roles; a second run inserts nothing", async () => {
    expect(await provisionWorkforceCatalog(DEV_COPROPERTY_A)).toEqual({ teamsInserted: 2, rolesInserted: 12 });
    expect(await catalogCounts(ctxA)).toEqual({ teams: 2, roles: 12 });
    expect(await provisionWorkforceCatalog(DEV_COPROPERTY_A)).toEqual({ teamsInserted: 0, rolesInserted: 0 });
    expect(await catalogCounts(ctxA)).toEqual({ teams: 2, roles: 12 });
  });

  test("backfill runs twice over existing coproperties without duplicating", async () => {
    const first = await backfillWorkforceCatalog([DEV_COPROPERTY_A, DEV_COPROPERTY_B]);
    expect(first).toEqual([
      { copropertyId: DEV_COPROPERTY_A, teamsInserted: 2, rolesInserted: 12 },
      { copropertyId: DEV_COPROPERTY_B, teamsInserted: 2, rolesInserted: 12 },
    ]);
    const second = await backfillWorkforceCatalog([DEV_COPROPERTY_A, DEV_COPROPERTY_B]);
    expect(second.every((r) => r.teamsInserted === 0 && r.rolesInserted === 0)).toBe(true);
    expect(await catalogCounts(ctxA)).toEqual({ teams: 2, roles: 12 });
    expect(await catalogCounts(ctxB)).toEqual({ teams: 2, roles: 12 });
  });

  test("a partial catalog is completed, keeping the rows already there", async () => {
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.insert(staffTeams).values({ copropertyId: DEV_COPROPERTY_A, teamCode: "operativo", nameEs: "Operativo" });
      await tx.insert(staffRoleCatalog).values({ copropertyId: DEV_COPROPERTY_A, roleCode: "aseadora", teamCode: "operativo", nameEs: "Aseadora" });
    });
    expect(await provisionWorkforceCatalog(DEV_COPROPERTY_A)).toEqual({ teamsInserted: 1, rolesInserted: 11 });
    const catalog = await listStaffTeams(ctxA);
    expect(catalog.roles.find((r) => r.roleCode === "aseadora")?.nameEs).toBe("Aseadora");
  });

  test("first use on a tenant with an empty catalog provisions it and staff creation passes", async () => {
    const catalog = await listStaffTeams(ctxA);
    expect(catalog.teams).toHaveLength(2);
    expect(catalog.roles).toHaveLength(12);

    await clearStaff(DEV_COPROPERTY_A);
    const { staff, assignment } = await createStaffMember(ctxA, {
      countryCode: "CO",
      fullName: "Luz Marina Gómez",
      userId: null,
      assignment: { teamCode: "operativo", roleCode: "portero", supervisorStaffId: null, validFrom: "2026-01-15", validTo: null },
    });
    expect(assignment?.staffId).toBe(staff.id);
    expect(assignment?.roleCode).toBe("portero");
  });

  test("the catalog of A is invisible to B until B provisions its own", async () => {
    await provisionWorkforceCatalog(DEV_COPROPERTY_A);
    expect(await catalogCounts(ctxB)).toEqual({ teams: 0, roles: 0 });
    const catalogB = await listStaffTeams(ctxB);
    expect(catalogB.teams.every((t) => t.copropertyId === DEV_COPROPERTY_B)).toBe(true);
    expect(catalogB.roles.every((r) => r.copropertyId === DEV_COPROPERTY_B)).toBe(true);
    expect(await catalogCounts(ctxA)).toEqual({ teams: 2, roles: 12 });
  });
});
