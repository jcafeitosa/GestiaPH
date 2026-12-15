// M70 fatia 1: aislamiento entre copropiedades (Postgres, FORCE RLS). Una credencial de A no se lee, no se cambia
// ni se revoca desde B, y la senha se guarda solo como hash. Necesita TEST_DATABASE_URL.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { user, wifiCredential } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { ensureDevMemberships, ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  changeResidentPassword,
  createResidentCredential,
  listResidentCredentials,
  revokeResidentCredential,
  WifiCredentialLimitError,
} from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const PASSWORD = "correct horse 42";

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.RESIDENTE],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

describe.skipIf(!DB_TESTS)("M70 wifi credentials: tenant isolation (Postgres, FORCE RLS)", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ]);
    await db
      .insert(user)
      .values({ id: DEV_USER_ALPHA, name: "Residente Dev", email: "wifi-test-alpha@example.test", createdAt: new Date() })
      .onConflictDoNothing();
    // RF-166: wifi_credential.user_id now FKs to memberships.
    await ensureDevMemberships();
  });

  beforeEach(async () => {
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(wifiCredential);
      });
    }
  });

  afterAll(async () => {
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(wifiCredential);
      });
    }
  });

  test("a credential created in A is invisible from B", async () => {
    const created = await createResidentCredential(ctxA, { username: "alpha.casa", password: PASSWORD });
    expect((await listResidentCredentials(ctxA)).map((c) => c.id)).toEqual([created.id]);
    expect(await listResidentCredentials(ctxB)).toEqual([]);
  });

  test("B cannot change or revoke A's credential", async () => {
    const created = await createResidentCredential(ctxA, { username: "alpha.casa", password: PASSWORD });
    expect(await changeResidentPassword(ctxB, created.id, "another horse 42!!")).toBeNull();
    expect(await revokeResidentCredential(ctxB, created.id)).toBeNull();
    expect((await listResidentCredentials(ctxA))[0]?.status).toBe("active");
  });

  test("the stored secret is a bcrypt hash, never the plaintext", async () => {
    const created = await createResidentCredential(ctxA, { username: "alpha.casa", password: PASSWORD });
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(wifiCredential).where(eq(wifiCredential.id, created.id)),
    );
    expect(row?.passwordHash.startsWith("$2")).toBe(true);
    expect(row?.passwordHash).not.toContain(PASSWORD);
  });

  test("a resident cannot hold more than 3 active credentials", async () => {
    for (const name of ["uno.casa", "dos.casa", "tres.casa"]) {
      await createResidentCredential(ctxA, { username: name, password: PASSWORD });
    }
    await expect(createResidentCredential(ctxA, { username: "cuatro.casa", password: PASSWORD })).rejects.toBeInstanceOf(
      WifiCredentialLimitError,
    );
  });
});
