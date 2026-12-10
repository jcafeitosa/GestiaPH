// M70 fatia 2b: rutas de administración de NAS por HTTP (solo admin_ph, secretos devueltos una sola vez).
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { wifiNasDevice } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_USER_ALPHA, DEV_USER_GAMMA, resetDevTenantStore } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
process.env.RADIUS_NAS_SECRET_KEY = randomBytes(32).toString("base64");

const call = (path: string, user: string | null, body?: unknown) =>
  createApp().handle(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(user ? { "x-dev-user-id": user, "x-coproperty-id": DEV_COPROPERTY_A } : {}),
      },
      body: JSON.stringify(body ?? {}),
    }),
  );

beforeEach(() => resetDevTenantStore());

describe("NAS admin routes", () => {
  test("every NAS route refuses callers without a session", async () => {
    const id = "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c";
    for (const path of ["/v1/wifi/nas-devices", `/v1/wifi/nas-devices/${id}/rotate-api-key`, `/v1/wifi/nas-devices/${id}/rotate-radius-secret`]) {
      expect((await call(path, null, { nasIdentifier: "mk-1", model: "mikrotik" })).status).toBe(401);
    }
  });

  describe.skipIf(!DB_TESTS)("with Postgres", () => {
    beforeEach(async () => {
      await ownerTx(DEV_COPROPERTY_A, async (tx) => {
        await tx.delete(wifiNasDevice);
      });
    });
    afterAll(async () => {
      await ownerTx(DEV_COPROPERTY_A, async (tx) => {
        await tx.delete(wifiNasDevice);
      });
    });

    test("admin_ph registers a NAS and gets its credentials once; keys rotate", async () => {
      const created = await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, { nasIdentifier: "mk-http", model: "mikrotik" });
      expect(created.status).toBe(201);
      expect(created.headers.get("cache-control")).toBe("no-store");
      const { nas } = (await created.json()) as { nas: { id: string; apiKey: string; radiusSecret: string } };
      expect(nas.apiKey.length).toBeGreaterThanOrEqual(40);

      const dup = await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, { nasIdentifier: "mk-http", model: "mikrotik" });
      expect(dup.status).toBe(409);

      const rotatedKey = await call(`/v1/wifi/nas-devices/${nas.id}/rotate-api-key`, DEV_USER_ALPHA);
      expect(rotatedKey.status).toBe(200);
      expect(((await rotatedKey.json()) as { apiKey: string }).apiKey).not.toBe(nas.apiKey);

      const rotatedSecret = await call(`/v1/wifi/nas-devices/${nas.id}/rotate-radius-secret`, DEV_USER_ALPHA);
      expect(rotatedSecret.status).toBe(200);
      expect(((await rotatedSecret.json()) as { radiusSecret: string }).radiusSecret).not.toBe(nas.radiusSecret);

      const rows = await db.select().from(wifiNasDevice);
      expect(rows.some((r) => r.apiKeyHash.includes(nas.apiKey))).toBe(false);
    });

    test("rejects an invalid body and non-admin roles", async () => {
      expect((await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, { nasIdentifier: "bad id;", model: "mikrotik" })).status).toBe(400);
      expect((await call("/v1/wifi/nas-devices", DEV_USER_GAMMA, { nasIdentifier: "mk-x", model: "unifi" })).status).toBe(403);
    });
  });
});
