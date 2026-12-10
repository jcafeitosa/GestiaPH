// M70 §15 / D-12: el portal pide el banner con las credenciales del NAS; siempre 200 con o sin contenido.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { coproperties, managementCompanies, user, wifiNasDevice } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createNasDevice, type NasCredentials } from "./nas-service.ts";
import { configurePortalBannerSources, resetPortalBannerSources } from "./portal-banner.ts";
import { handlePortalBanner } from "./portal-handlers.ts";
import { radiusCopropertyLimiter } from "./rate-limit.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const KEY = randomBytes(32);
const ctxA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};

const get = (copro: string, nas: { nasIdentifier: string; apiKey: string } | null, qs = "") =>
  handlePortalBanner(
    new Request(`http://api.test/v1/internal/wifi/portal/${copro}/banner?${qs}`, {
      headers: nas ? { "x-radius-nas": nas.nasIdentifier, authorization: `Bearer ${nas.apiKey}` } : {},
    }),
    copro,
  );

describe.skipIf(!DB_TESTS)("portal banner endpoint (Postgres)", () => {
  let nas: NasCredentials;

  beforeAll(async () => {
    await db.insert(managementCompanies).values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." }).onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ])
      .onConflictDoNothing();
    await db.insert(user).values({ id: DEV_USER_ALPHA, name: "Residente Dev", email: "wifi-test-alpha@example.test", createdAt: new Date() }).onConflictDoNothing();
  });
  beforeEach(async () => {
    radiusCopropertyLimiter.reset();
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.delete(wifiNasDevice);
    });
    nas = await createNasDevice(ctxA, { nasIdentifier: "mk-portal", model: "mikrotik" }, KEY);
  });
  afterEach(resetPortalBannerSources);
  afterAll(async () => {
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.delete(wifiNasDevice);
    });
  });

  test("refuses a caller without a valid NAS key, including a key of another copropiedad", async () => {
    expect((await get(DEV_COPROPERTY_A, null)).status).toBe(401);
    expect((await get(DEV_COPROPERTY_B, nas)).status).toBe(401);
  });

  test("answers 200 with a null banner while no source has content", async () => {
    const res = await get(DEV_COPROPERTY_A, nas, "kind=convidado");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ banner: null });
  });

  test("the communique beats the ad, and an ad is labeled Patrocinado", async () => {
    const ad = { campaignId: "k1", advertiser: "Ferretería Sol", imageUrl: "https://cdn.test/a.webp", imageKb: 80 };
    configurePortalBannerSources({ ads: { adsEnabled: async () => true, next: async () => ad } });
    const sponsored = (await (await get(DEV_COPROPERTY_A, nas, "kind=convidado")).json()) as { banner: { kind: string; label: string } };
    expect(sponsored.banner).toMatchObject({ kind: "ad", label: "Patrocinado" });

    configurePortalBannerSources({ communiques: { current: async () => ({ id: "n1", title: "Corte de agua", body: "Sábado" }) } });
    const first = (await (await get(DEV_COPROPERTY_A, nas, "kind=convidado")).json()) as { banner: { kind: string } };
    expect(first.banner.kind).toBe("communique");
  });
});
