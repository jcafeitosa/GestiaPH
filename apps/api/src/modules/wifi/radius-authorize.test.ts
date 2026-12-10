// M70 fatia 2: autorización RADIUS (rlm_rest). Secreto compartido, aceptación por senha, rechazo y aislamiento por
// copropiedad. Las partes con base de datos necesitan TEST_DATABASE_URL.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { coproperties, managementCompanies, user, wifiCredential } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { authorizeResidentLogin } from "./radius-authorize.ts";
import { sharedSecretMatches } from "./radius-secret.ts";
import { createResidentCredential } from "./service.ts";

const SECRET = "radius-shared-secret-0000000000000000";
const PASSWORD = "correct horse 42";
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe("RADIUS shared secret", () => {
  test("accepts only the exact secret, and refuses when unset or too short", () => {
    expect(sharedSecretMatches(SECRET, SECRET)).toBe(true);
    expect(sharedSecretMatches(SECRET + "x", SECRET)).toBe(false);
    expect(sharedSecretMatches(null, SECRET)).toBe(false);
    expect(sharedSecretMatches(SECRET, undefined)).toBe(false);
    expect(sharedSecretMatches("short", "short")).toBe(false);
  });
});

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.RESIDENTE],
});

describe.skipIf(!DB_TESTS)("RADIUS authorize against resident credentials (Postgres, FORCE RLS)", () => {
  beforeAll(async () => {
    await db.insert(managementCompanies).values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." }).onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ])
      .onConflictDoNothing();
    await db
      .insert(user)
      .values({ id: DEV_USER_ALPHA, name: "Residente Dev", email: "wifi-test-alpha@example.test", createdAt: new Date() })
      .onConflictDoNothing();
  });
  beforeEach(async () => {
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(wifiCredential);
      });
    }
    await createResidentCredential(ctxFor(DEV_COPROPERTY_A), { username: "alpha.casa", password: PASSWORD });
  });
  afterAll(async () => {
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(wifiCredential);
      });
    }
  });

  test("accepts the right password for the credential's own copropiedad", async () => {
    expect(await authorizeResidentLogin({ copropertyId: DEV_COPROPERTY_A, username: "alpha.casa", password: PASSWORD })).toBe(true);
  });

  test("rejects a wrong password", async () => {
    expect(await authorizeResidentLogin({ copropertyId: DEV_COPROPERTY_A, username: "alpha.casa", password: "wrong horse 42!" })).toBe(false);
  });

  test("rejects the same valid credential when presented to another copropiedad", async () => {
    expect(await authorizeResidentLogin({ copropertyId: DEV_COPROPERTY_B, username: "alpha.casa", password: PASSWORD })).toBe(false);
  });

  test("rejects an unknown username without revealing that it does not exist", async () => {
    expect(await authorizeResidentLogin({ copropertyId: DEV_COPROPERTY_A, username: "nadie.casa", password: PASSWORD })).toBe(false);
  });
});
