// M70 fatia 2: autorización RADIUS por NAS. Cada NAS tiene su API key y su copropiedad; el endpoint acepta solo la
// combinación correcta. Necesita TEST_DATABASE_URL para las partes con base de datos.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { user, wifiCredential, wifiNasDevice } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { ensureDevMemberships, ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { handleRadiusAuthorize } from "./radius-handlers.ts";
import { radiusCopropertyLimiter, radiusUserLimiter } from "./rate-limit.ts";
import { createNasDevice, rotateNasApiKey, type NasCredentials } from "./nas-service.ts";
import { createResidentCredential } from "./service.ts";

const PASSWORD = "correct horse 42";
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const KEY = randomBytes(32);

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.RESIDENTE],
});

const authReq = (copro: string, nas: NasCredentials | { nasIdentifier: string; apiKey: string }, body: unknown) =>
  handleRadiusAuthorize(
    new Request(`http://api.test/v1/internal/radius/${copro}/authorize`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-radius-nas": nas.nasIdentifier,
        authorization: `Bearer ${nas.apiKey}`,
      },
      body: JSON.stringify(body),
    }),
    copro,
  );

describe.skipIf(!DB_TESTS)("RADIUS authorize: per-NAS keys bound to a coproperty (Postgres, FORCE RLS)", () => {
  let nasA: NasCredentials;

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
    radiusCopropertyLimiter.reset();
    radiusUserLimiter.reset();
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(wifiCredential);
        await tx.delete(wifiNasDevice);
      });
    }
    await createResidentCredential(ctxFor(DEV_COPROPERTY_A), { username: "alpha.casa", password: PASSWORD });
    nasA = await createNasDevice(ctxFor(DEV_COPROPERTY_A), { nasIdentifier: "mk-piscina", model: "mikrotik" }, KEY);
  });

  afterAll(async () => {
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(wifiCredential);
        await tx.delete(wifiNasDevice);
      });
    }
  });

  test("accepts a valid NAS key with the right resident password in its own copropiedad", async () => {
    const res = await authReq(DEV_COPROPERTY_A, nasA, { username: "alpha.casa", password: PASSWORD });
    expect(res.status).toBe(200);
  });

  test("rejects a wrong resident password", async () => {
    expect((await authReq(DEV_COPROPERTY_A, nasA, { username: "alpha.casa", password: "wrong horse 42!" })).status).toBe(401);
  });

  test("guessing a resident password is rate limited per user, and the limit needs a valid NAS key", async () => {
    const wrong = { username: "alpha.casa", password: "wrong horse 42!" };
    for (let i = 0; i < 10; i++) expect((await authReq(DEV_COPROPERTY_A, nasA, wrong)).status).toBe(401);
    const blocked = await authReq(DEV_COPROPERTY_A, nasA, wrong);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).not.toBeNull();
    // A caller without a valid key cannot burn the user's budget for someone else.
    radiusUserLimiter.reset();
    const bad = { nasIdentifier: nasA.nasIdentifier, apiKey: "x".repeat(43) };
    for (let i = 0; i < 12; i++) expect((await authReq(DEV_COPROPERTY_A, bad, wrong)).status).toBe(401);
    expect((await authReq(DEV_COPROPERTY_A, nasA, { username: "alpha.casa", password: PASSWORD })).status).toBe(200);
  }, 30_000);

  test("a NAS key of copropiedad A is refused when presented on copropiedad B's URL", async () => {
    expect((await authReq(DEV_COPROPERTY_B, nasA, { username: "alpha.casa", password: PASSWORD })).status).toBe(401);
  });

  test("a rotated API key stops working at once; the new one works", async () => {
    const fresh = await rotateNasApiKey(ctxFor(DEV_COPROPERTY_A), nasA.id);
    expect(fresh).not.toBeNull();
    expect((await authReq(DEV_COPROPERTY_A, nasA, { username: "alpha.casa", password: PASSWORD })).status).toBe(401);
    const newCreds = { nasIdentifier: nasA.nasIdentifier, apiKey: fresh!.apiKey };
    expect((await authReq(DEV_COPROPERTY_A, newCreds, { username: "alpha.casa", password: PASSWORD })).status).toBe(200);
  });

  test("a disabled NAS is refused", async () => {
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.update(wifiNasDevice).set({ status: "disabled" }).where(eq(wifiNasDevice.id, nasA.id));
    });
    expect((await authReq(DEV_COPROPERTY_A, nasA, { username: "alpha.casa", password: PASSWORD })).status).toBe(401);
  });

  test("the stored API key is a hash, never the plaintext key", async () => {
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(wifiNasDevice).where(eq(wifiNasDevice.id, nasA.id)));
    expect(row!.apiKeyHash).not.toContain(nasA.apiKey);
    expect(row!.radiusSecretEnc).not.toContain(nasA.radiusSecret);
  });
});
