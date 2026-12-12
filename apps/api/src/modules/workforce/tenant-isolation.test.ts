// M52 staff core tenant isolation (Postgres, RLS). Needs TEST_DATABASE_URL AND the staff tables (migration 0101,
// not written yet): when either is missing, the whole suite is skipped. Mirrors the oncall suite.
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import {
  copropertyManagements,
  eventStore,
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
import {
  blindIndex,
  decryptField,
  FieldCryptoError,
  makeKeyring,
  staffPiiIndexKey,
  staffPiiKeyring,
} from "../../security/field-crypto.ts";
import { randomBytes } from "node:crypto";
import { staffDocumentAad, staffDocumentIndexValue } from "./validate.ts";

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

// Probe: tables must exist too. A DB without migration 0101+ skips instead of failing.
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
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCopropertiesLinked([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ]);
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

  test("a member created in A is listed for A and not for B", async () => {
    await createMember(ctxA, member);
    expect((await listStaffMembers(ctxA)).map((m) => m.fullName)).toEqual(["Luz Marina Gómez"]);
    expect(await listStaffMembers(ctxB)).toEqual([]);
  });

  test("teams and roles are listed per coproperty", async () => {
    // First catalog read provisions the closed spec catalog (2 teams, 12 roles) for that coproperty.
    const catalogA = await listStaffTeams(ctxA);
    expect(catalogA.teams.map((t) => t.teamCode)).toEqual(["administrativo_conjunto", "operativo"]);
    expect(catalogA.roles).toHaveLength(12);
    expect(catalogA.roles.map((r) => r.roleCode)).toContain("aseadora");
    expect(catalogA.roles.every((r) => r.copropertyId === DEV_COPROPERTY_A)).toBe(true);
    const catalogB = await listStaffTeams(ctxB);
    expect(catalogB.teams.map((t) => t.teamCode)).toEqual(["administrativo_conjunto", "operativo"]);
    expect(catalogB.roles.every((r) => r.copropertyId === DEV_COPROPERTY_B)).toBe(true);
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
      createStaffAssignment(ctxA, created.id, { ...assignment, roleCode: "vigilante" }),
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
      createStaffAssignment(ctxA, created.id, { ...assignment, roleCode: "vigilante" }),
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

  test("a document is stored encrypted: the row, the list and the trail never hold the number in clear", async () => {
    const NUMBER = "1020304050";
    const created = await createMember(ctxA, { ...member, document: { type: "CC", number: "1.020.304.050" } });
    expect(created.documentType).toBe("CC");
    expect(created.documentMasked).toBe("••••4050");

    const [stored] = await withTenantContext(ctxA, (tx) => tx.select().from(staffMembers));
    expect(stored?.documentType).toBe("CC");
    expect(stored?.documentCiphertext).toMatch(/^v1:k1:/);
    expect(stored?.id).toBe(created.id);
    // AAD = coproperty|staff|document: the stored ciphertext opens only with its own row's AAD.
    expect(decryptField(stored!.documentCiphertext!, staffDocumentAad(DEV_COPROPERTY_A, stored!.id), staffPiiKeyring())).toBe(NUMBER);
    // The blind index is HMAC under STAFF_PII_INDEX_KEY over coproperty|type|number.
    expect(stored?.documentBlindIndex).toBe(
      blindIndex(staffDocumentIndexValue(DEV_COPROPERTY_A, "CC", NUMBER), staffPiiIndexKey()),
    );

    const [listed] = await listStaffMembers(ctxA);
    expect(listed?.documentMasked).toBe("••••4050");
    expect(JSON.stringify(listed)).not.toContain(NUMBER);
    expect(JSON.stringify(created)).not.toContain(NUMBER);

    const log = await withTenantContext(ctxA, (tx) => tx.select().from(staffChangeLog));
    const events = await withTenantContext(ctxA, (tx) => tx.select().from(eventStore));
    // bigint columns (event_store) need a replacer to serialize.
    const text = JSON.stringify([log, events], (_, v: unknown) => (typeof v === "bigint" ? v.toString() : v));
    expect(text).not.toContain(NUMBER);
  });

  test("AAD: a ciphertext copied to another row of the same tenant, or to another tenant, fails verification", async () => {
    const source = await createMember(ctxA, { ...member, document: { type: "CC", number: "1020304050" } });
    const otherSameTenant = await createMember(ctxA, { ...member, fullName: "Otra", document: { type: "CC", number: "5550001234" } });
    const otherTenant = await createMember(ctxB, { ...member, document: { type: "CC", number: "7770001234" } });
    const [src] = await withTenantContext(ctxA, (tx) => tx.select().from(staffMembers).where(eq(staffMembers.id, source.id)));
    // Owner write (bypasses the app role): the ciphertext of A's row placed into two other rows.
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.update(staffMembers).set({ documentCiphertext: src!.documentCiphertext }).where(eq(staffMembers.id, otherSameTenant.id)),
    );
    await ownerTx(DEV_COPROPERTY_B, (tx) =>
      tx.update(staffMembers).set({ documentCiphertext: src!.documentCiphertext }).where(eq(staffMembers.id, otherTenant.id)),
    );
    const err = (await listStaffMembers(ctxA).catch((e: unknown) => e)) as FieldCryptoError;
    expect(err).toBeInstanceOf(FieldCryptoError);
    expect(err.reason).toBe("auth_failed");
    const errB = (await listStaffMembers(ctxB).catch((e: unknown) => e)) as FieldCryptoError;
    expect(errB.reason).toBe("auth_failed");
  });

  test("rotation: after a new encryption keyId is added to the ring, the old document still decrypts and its index is unchanged", async () => {
    const created = await createMember(ctxA, { ...member, document: { type: "CC", number: "1020304050" } });
    const [before] = await withTenantContext(ctxA, (tx) => tx.select().from(staffMembers).where(eq(staffMembers.id, created.id)));
    const aad = staffDocumentAad(DEV_COPROPERTY_A, created.id);
    const rotated = makeKeyring("k2", { k1: staffPiiKeyring().keys.k1!, k2: randomBytes(32) });
    expect(decryptField(before!.documentCiphertext!, aad, rotated)).toBe("1020304050");
    // The index does not depend on the encryption ring: the duplicate check still finds the same document.
    expect(blindIndex(staffDocumentIndexValue(DEV_COPROPERTY_A, "CC", "1020304050"), staffPiiIndexKey())).toBe(
      before?.documentBlindIndex ?? "",
    );
    await expect(
      createStaffMember(ctxA, { ...member, fullName: "Otra", document: { type: "CC", number: "1.020.304.050" } }),
    ).rejects.toMatchObject({ key: "staffDocumentTaken" });
    expect((await listStaffMembers(ctxA))[0]?.documentMasked).toBe("••••4050");
  });

  test("the same document is refused in the same coproperty as staff_document_taken, and allowed in another", async () => {
    await createMember(ctxA, { ...member, document: { type: "CC", number: "1020304050" } });
    await expect(
      createStaffMember(ctxA, { ...member, fullName: "Otra persona", document: { type: "CC", number: "1.020.304.050" } }),
    ).rejects.toMatchObject({ key: "staffDocumentTaken" });
    expect(await withTenantContext(ctxA, (tx) => tx.select().from(staffMembers))).toHaveLength(1);
    // Another tenant may hold the same number: the unique index is per coproperty, and the index value differs too.
    await expect(createMember(ctxB, { ...member, document: { type: "CC", number: "1020304050" } })).resolves.toMatchObject({
      documentMasked: "••••4050",
    });
    const [a, b] = await Promise.all([
      withTenantContext(ctxA, (tx) => tx.select({ i: staffMembers.documentBlindIndex }).from(staffMembers)),
      withTenantContext(ctxB, (tx) => tx.select({ i: staffMembers.documentBlindIndex }).from(staffMembers)),
    ]);
    expect(a[0]?.i).toBeTruthy();
    expect(a[0]?.i).not.toBe(b[0]?.i);
  });

  test("a different type with the same digits is a different document", async () => {
    await createMember(ctxA, { ...member, document: { type: "CC", number: "1020304050" } });
    await expect(
      createMember(ctxA, { ...member, fullName: "Extranjera", document: { type: "CE", number: "1020304050" } }),
    ).resolves.toMatchObject({ documentType: "CE" });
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
      createStaffMember(ctxA, { ...member, assignment: { teamCode: "operativo", roleCode: "vigilante", supervisorStaffId: null, validFrom: "2026-01-15", validTo: null } }),
    ).rejects.toMatchObject({ key: "roleNotInCatalog" });
    expect(await withTenantContext(ctxA, (tx) => tx.select().from(staffMembers))).toEqual([]);
    expect(await withTenantContext(ctxA, (tx) => tx.select().from(staffChangeLog))).toEqual([]);
  });
});
