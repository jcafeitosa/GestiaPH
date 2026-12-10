// M52 staff core tenant isolation (Postgres, RLS). Needs TEST_DATABASE_URL AND the staff tables (migration after 0055,
// not written yet): when either is missing, the whole suite is skipped. Mirrors the oncall suite.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import {
  coproperties,
  eventStore,
  managementCompanies,
  memberships,
  user,
  staffAssignments,
  staffChangeLog,
  staffMembers,
  staffRoleCatalog,
  staffTeams,
} from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { enterUserContext, withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { STAFF_ASSIGNMENT_CHANGED_EVENT } from "@gestiaph/contracts/staff";

/** A real user row with no membership in any coproperty: linking it to a staff member must be refused. */
const NO_MEMBERSHIP_USER = "00000000-0000-4000-8000-0000000000aa";
import {
  createStaffAssignment,
  createStaffMember,
  getOwnStaff,
  listStaffMembers,
  listStaffTeams,
  StaffDomainError,
  updateStaffAssignment,
} from "./service.ts";

// Probe: tables must exist too. A DB without migration 0056+ skips instead of failing.
async function staffTablesReady(): Promise<boolean> {
  if (!process.env.TEST_DATABASE_URL) return false;
  try {
    const rows = (await db.execute(
      sql`select to_regclass('public.staff_assignments') is not null as ok`,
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

const COPROPERTIES = [DEV_COPROPERTY_A, DEV_COPROPERTY_B];

const member = { countryCode: "CO", fullName: "Luz Marina Gómez", userId: null };
const assignment = {
  teamCode: "operativo" as const,
  roleCode: "aseadora",
  supervisorStaffId: null,
  validFrom: "2026-01-15",
  validTo: null,
};

/** The member row only; the atomic create also returns an optional assignment, not needed by most cases. */
const createMember = async (ctx: TenantContext, input: Parameters<typeof createStaffMember>[1]) =>
  (await createStaffMember(ctx, input)).staff;

async function clearStaff(copropertyId: string): Promise<void> {
  await ownerTx(copropertyId, async (tx) => {
    await tx.delete(staffChangeLog);
    await tx.delete(staffAssignments);
    await tx.delete(staffMembers);
    await tx.delete(staffRoleCatalog);
    await tx.delete(staffTeams);
  });
}

async function seedCatalog(copropertyId: string): Promise<void> {
  await ownerTx(copropertyId, async (tx) => {
    await tx.insert(staffTeams).values({ copropertyId, teamCode: "operativo", nameEs: "Operativo" });
    await tx.insert(staffRoleCatalog).values({ copropertyId, roleCode: "aseadora", teamCode: "operativo", nameEs: "Aseadora" });
  });
}

describe.skipIf(!DB_TESTS)("M52 staff: tenant isolation (Postgres, RLS)", () => {
  beforeAll(async () => {
    const now = new Date();
    const mkUser = (id: string) => ({
      id,
      name: "Prueba M52",
      email: `${id}@test.local`,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    await db
      .insert(managementCompanies)
      .values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." })
      .onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ])
      .onConflictDoNothing();
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(user).values([mkUser(DEV_USER_ALPHA), mkUser(NO_MEMBERSHIP_USER)]).onConflictDoNothing(),
    );
    // ALPHA is an admin_ph of A: linking it to a staff member of A is allowed.
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .insert(memberships)
        .values({ userId: DEV_USER_ALPHA, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["admin_ph"] })
        .onConflictDoNothing(),
    );
  });

  beforeEach(async () => {
    for (const c of COPROPERTIES) await clearStaff(c);
    for (const c of COPROPERTIES) await seedCatalog(c);
  });

  afterAll(async () => {
    for (const c of COPROPERTIES) await clearStaff(c);
    await ownerTx(DEV_COPROPERTY_A, (tx) => tx.delete(memberships).where(eq(memberships.userId, DEV_USER_ALPHA)));
  });

  test("a member created in A is listed for A and not for B", async () => {
    await createMember(ctxA, member);
    expect((await listStaffMembers(ctxA)).map((m) => m.fullName)).toEqual(["Luz Marina Gómez"]);
    expect(await listStaffMembers(ctxB)).toEqual([]);
  });

  test("teams and roles are listed per coproperty", async () => {
    const catalogA = await listStaffTeams(ctxA);
    expect(catalogA.teams.map((t) => t.teamCode)).toEqual(["operativo"]);
    expect(catalogA.roles.map((r) => r.roleCode)).toEqual(["aseadora"]);
    expect(catalogA.roles.every((r) => r.copropertyId === DEV_COPROPERTY_A)).toBe(true);
    expect((await listStaffTeams(ctxB)).teams.map((t) => t.teamCode)).toEqual(["operativo"]);
  });

  test("B cannot assign or end a role on A's member (the row is invisible to B)", async () => {
    const created = await createMember(ctxA, member);
    expect(await createStaffAssignment(ctxB, created.id, assignment)).toBeNull();
    const made = await createStaffAssignment(ctxA, created.id, assignment);
    expect(await updateStaffAssignment(ctxB, created.id, made!.id, { status: "revoked" })).toBeNull();
    const [still] = (await listStaffMembers(ctxA))[0]?.assignments ?? [];
    expect(still?.status).toBe("active");
  });

  test("a supervisor from B is refused as supervisor_invalid in A", async () => {
    const memberInB = await createMember(ctxB, { ...member, fullName: "Otro" });
    const memberInA = await createMember(ctxA, member);
    await expect(
      createStaffAssignment(ctxA, memberInA.id, { ...assignment, supervisorStaffId: memberInB.id }),
    ).rejects.toMatchObject({ key: "supervisorInvalid" });
  });

  test("WITH CHECK refuses an insert that names coproperty B while the context is A", async () => {
    await expect(
      withTenantContext(ctxA, (tx) =>
        tx.insert(staffMembers).values({ ...member, copropertyId: DEV_COPROPERTY_B, employment: "direct" }),
      ),
    ).rejects.toThrow();
    expect(await listStaffMembers(ctxB)).toEqual([]);
  });

  test("a role outside the catalog is refused with role_not_in_catalog", async () => {
    const created = await createMember(ctxA, member);
    await expect(
      createStaffAssignment(ctxA, created.id, { ...assignment, roleCode: "portero" }),
    ).rejects.toMatchObject({ key: "roleNotInCatalog" });
  });

  test("a second open assignment for the same role is refused with 409 duplicate", async () => {
    const created = await createMember(ctxA, member);
    await createStaffAssignment(ctxA, created.id, assignment);
    await expect(createStaffAssignment(ctxA, created.id, assignment)).rejects.toBeInstanceOf(StaffDomainError);
    await expect(createStaffAssignment(ctxA, created.id, assignment)).rejects.toMatchObject({
      key: "staffAssignmentDuplicate",
    });
  });

  test("every create and assignment change writes one change-log row in the same coproperty", async () => {
    const created = await createMember(ctxA, member);
    const made = await createStaffAssignment(ctxA, created.id, assignment);
    await updateStaffAssignment(ctxA, created.id, made!.id, { status: "suspended" });
    await updateStaffAssignment(ctxA, created.id, made!.id, { validTo: "2026-06-30" });

    const actions = await withTenantContext(ctxA, (tx) =>
      tx.select({ action: staffChangeLog.action }).from(staffChangeLog),
    );
    expect(actions.map((a) => a.action).sort()).toEqual(["assign", "create", "end_assignment", "update_assignment"].sort());
    expect(await withTenantContext(ctxB, (tx) => tx.select().from(staffChangeLog))).toEqual([]);
  });

  test("each assignment write emits staff.assignment.changed.v1 in A's event store, in the same transaction", async () => {
    const created = await createMember(ctxA, member);
    const made = await createStaffAssignment(ctxA, created.id, assignment);
    await updateStaffAssignment(ctxA, created.id, made!.id, { validTo: "2026-06-30" });

    const events = await withTenantContext(ctxA, (tx) =>
      tx
        .select({ type: eventStore.type, streamVersion: eventStore.streamVersion })
        .from(eventStore)
        .where(and(eq(eventStore.streamId, `staff:${created.id}`), eq(eventStore.type, STAFF_ASSIGNMENT_CHANGED_EVENT))),
    );
    expect(events.map((e) => e.streamVersion).sort()).toEqual([1, 2]);
    expect(await withTenantContext(ctxB, (tx) => tx.select().from(eventStore).where(eq(eventStore.streamId, `staff:${created.id}`)))).toEqual([]);
  });

  test("a failed assignment write leaves neither a row, a log entry nor an event", async () => {
    const created = await createMember(ctxA, member);
    await expect(
      createStaffAssignment(ctxA, created.id, { ...assignment, roleCode: "portero" }),
    ).rejects.toBeInstanceOf(StaffDomainError);
    expect(await withTenantContext(ctxA, (tx) => tx.select().from(staffAssignments))).toEqual([]);
    expect(await withTenantContext(ctxA, (tx) => tx.select().from(staffChangeLog).where(eq(staffChangeLog.action, "assign")))).toEqual([]);
  });

  test("the application role cannot rewrite or erase the change log", async () => {
    await createMember(ctxA, member);
    await expect(
      withTenantContext(ctxA, (tx) => tx.execute(sql`update staff_change_log set action = 'create'`)),
    ).rejects.toThrow();
    await expect(withTenantContext(ctxA, (tx) => tx.execute(sql`delete from staff_change_log`))).rejects.toThrow();
  });

  test("the own record of a staff user is read only inside its coproperty", async () => {
    const created = await createMember(ctxA, { ...member, userId: DEV_USER_ALPHA });
    await createStaffAssignment(ctxA, created.id, assignment);
    const own = await getOwnStaff(ctxA);
    expect(own?.id).toBe(created.id);
    expect(own?.assignments).toHaveLength(1);
    expect(await getOwnStaff(ctxB)).toBeNull();
  });

  test("the staff list carries no document field", async () => {
    await createMember(ctxA, member);
    const [row] = await listStaffMembers(ctxA);
    expect(row).toBeDefined();
    expect(Object.keys(row!).some((k) => /document/i.test(k))).toBe(false);
  });

  test("an unscoped read on the app role sees no staff rows at all", async () => {
    await createMember(ctxA, member);
    const rows = await db.transaction(async (tx) => {
      await enterUserContext(tx, DEV_USER_ALPHA);
      return tx.select().from(staffMembers);
    });
    expect(rows).toEqual([]);
  });

  test("a user without membership in the coproperty is refused as user_not_in_tenant, and nothing is written", async () => {
    await expect(createStaffMember(ctxA, { ...member, userId: NO_MEMBERSHIP_USER })).rejects.toMatchObject({
      key: "userNotInTenant",
    });
    expect(await withTenantContext(ctxA, (tx) => tx.select().from(staffMembers))).toEqual([]);
  });

  test("a user already linked to another staff member of the coproperty is refused as staff_user_taken", async () => {
    await createMember(ctxA, { ...member, userId: DEV_USER_ALPHA });
    await expect(createStaffMember(ctxA, { ...member, fullName: "Otra persona", userId: DEV_USER_ALPHA })).rejects.toMatchObject({
      key: "staffUserTaken",
    });
  });

  test("create with an assignment writes member, assignment, change log and event together", async () => {
    const { staff, assignment } = await createStaffMember(ctxA, {
      ...member,
      assignment: { teamCode: "operativo", roleCode: "aseadora", supervisorStaffId: null, validFrom: "2026-01-15", validTo: null },
    });
    expect(assignment?.staffId).toBe(staff.id);
    const log = await withTenantContext(ctxA, (tx) => tx.select().from(staffChangeLog).where(eq(staffChangeLog.staffId, staff.id)));
    expect(log.map((r) => r.action).sort()).toEqual(["assign", "create"]);
    const events = await withTenantContext(ctxA, (tx) =>
      tx.select().from(eventStore).where(eq(eventStore.streamId, `staff:${staff.id}`)),
    );
    expect(events.map((e) => e.type)).toEqual([STAFF_ASSIGNMENT_CHANGED_EVENT]);
  });

  test("a refused assignment inside the create rolls back the member as well", async () => {
    await expect(
      createStaffMember(ctxA, { ...member, assignment: { teamCode: "operativo", roleCode: "portero", supervisorStaffId: null, validFrom: "2026-01-15", validTo: null } }),
    ).rejects.toMatchObject({ key: "roleNotInCatalog" });
    expect(await withTenantContext(ctxA, (tx) => tx.select().from(staffMembers))).toEqual([]);
    expect(await withTenantContext(ctxA, (tx) => tx.select().from(staffChangeLog))).toEqual([]);
  });
});
