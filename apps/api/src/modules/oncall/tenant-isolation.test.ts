// M52-14 aislamiento: un contacto de plantão de la copropiedad A no se lee, no se cambia y no se mueve a B.
// Cada escritura deja una fila de auditoría de la misma copropiedad. Necesita TEST_DATABASE_URL.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { coproperties, managementCompanies, oncallContact, oncallContactAudit } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { enterUserContext, withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  createOncallContact,
  deleteOncallContact,
  listOncallContacts,
  OncallOrderTakenError,
  updateOncallContact,
} from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

const input = {
  fullName: "Carlos Ruiz",
  phone: "+57 310 555 0101",
  schedule: "Todos los días 20:00-07:00",
  escalationOrder: 1,
};

describe.skipIf(!DB_TESTS)("M52-14 plantão: tenant isolation (Postgres, RLS)", () => {
  beforeAll(async () => {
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
  });

  beforeEach(async () => {
    // Owner fixture reset, scoped to A and B so FORCE RLS lets the owner see the rows it removes.
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(oncallContactAudit);
        await tx.delete(oncallContact);
      });
    }
  });

  afterAll(async () => {
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(oncallContactAudit);
        await tx.delete(oncallContact);
      });
    }
  });

  test("a contact created in A is listed for A and not for B", async () => {
    await createOncallContact(ctxA, input);
    expect((await listOncallContacts(ctxA)).map((c) => c.fullName)).toEqual(["Carlos Ruiz"]);
    expect(await listOncallContacts(ctxB)).toEqual([]);
  });

  test("B cannot update or delete A's contact (the row is invisible to B)", async () => {
    const created = await createOncallContact(ctxA, input);
    expect(await updateOncallContact(ctxB, created.id, { phone: "+57 300 000 0000" })).toBeNull();
    expect(await deleteOncallContact(ctxB, created.id)).toBe(false);
    const [still] = await listOncallContacts(ctxA);
    expect(still?.phone).toBe(input.phone);
  });

  test("WITH CHECK refuses an insert that names coproperty B while the context is A", async () => {
    await expect(
      withTenantContext(ctxA, (tx) =>
        tx.insert(oncallContact).values({ ...input, copropertyId: DEV_COPROPERTY_B, escalationOrder: 2 }),
      ),
    ).rejects.toThrow();
    expect(await listOncallContacts(ctxB)).toEqual([]);
  });

  test("WITH CHECK refuses moving A's contact to B from A's context", async () => {
    const created = await createOncallContact(ctxA, input);
    await expect(
      withTenantContext(ctxA, (tx) =>
        tx.update(oncallContact).set({ copropertyId: DEV_COPROPERTY_B }).where(sql`id = ${created.id}`),
      ),
    ).rejects.toThrow();
    expect((await listOncallContacts(ctxA)).map((c) => c.id)).toEqual([created.id]);
  });

  test("an escalation order already used in the same coproperty is refused", async () => {
    await createOncallContact(ctxA, input);
    await expect(createOncallContact(ctxA, { ...input, fullName: "Otra persona" })).rejects.toBeInstanceOf(
      OncallOrderTakenError,
    );
    // The same order is free in coproperty B.
    await expect(createOncallContact(ctxB, input)).resolves.toMatchObject({ escalationOrder: 1 });
  });

  test("every create, update and delete writes one audit row in the same coproperty", async () => {
    const created = await createOncallContact(ctxA, input);
    await updateOncallContact(ctxA, created.id, { schedule: "Solo fines de semana" });
    await deleteOncallContact(ctxA, created.id);

    const actions = await withTenantContext(ctxA, (tx) =>
      tx.select({ action: oncallContactAudit.action }).from(oncallContactAudit),
    );
    expect(actions.map((a) => a.action).sort()).toEqual(["create", "delete", "update"]);
    const forB = await withTenantContext(ctxB, (tx) => tx.select().from(oncallContactAudit));
    expect(forB).toEqual([]);
  });

  test("the application role cannot rewrite or erase the audit trail", async () => {
    await createOncallContact(ctxA, input);
    await expect(
      withTenantContext(ctxA, (tx) => tx.execute(sql`update oncall_contact_audit set action = 'create'`)),
    ).rejects.toThrow();
    await expect(
      withTenantContext(ctxA, (tx) => tx.execute(sql`delete from oncall_contact_audit`)),
    ).rejects.toThrow();
  });

  test("an unscoped read on the app role sees no contacts at all", async () => {
    await createOncallContact(ctxA, input);
    // The role switch without any coproperty set: the policy evaluates to NULL and hides every row (fail closed).
    const rows = await db.transaction(async (tx) => {
      await enterUserContext(tx, DEV_USER_ALPHA);
      return tx.select().from(oncallContact);
    });
    expect(rows).toEqual([]);
  });
});
