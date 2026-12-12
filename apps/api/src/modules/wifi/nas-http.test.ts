// HTTP-level tests for the NAS administration routes (M70 slice 2b): POST /v1/wifi/nas-devices,
// POST /v1/wifi/nas-devices/:id/rotate-api-key, POST /v1/wifi/nas-devices/:id/rotate-radius-secret.
// admin_ph only; plain credentials are returned once. Gated on TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { like } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { wifiNasDevice } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ZETA } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { nasApiKeyRotatedSchema, nasCreatedSchema, nasRadiusSecretRotatedSchema } from "@gestiaph/contracts/wifi-nas";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);

describe.skipIf(!enabled)("wifi NAS routes (HTTP, Postgres)", () => {
  const app = createApp();
  const prevKey = process.env.RADIUS_NAS_SECRET_KEY;

  function call(path: string, user: string | undefined, copro: string | undefined, body?: unknown): Promise<Response> {
    const headers = new Headers({ "content-type": "application/json" });
    if (user) headers.set("x-dev-user-id", user);
    if (copro) headers.set("x-coproperty-id", copro);
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) })));
  }

  beforeAll(() => {
    process.env.RADIUS_NAS_SECRET_KEY = Buffer.alloc(32, 7).toString("base64");
  });

  afterAll(async () => {
    if (prevKey === undefined) delete process.env.RADIUS_NAS_SECRET_KEY;
    else process.env.RADIUS_NAS_SECRET_KEY = prevKey;
    await ownerTx(DEV_COPROPERTY_A, (tx) => tx.delete(wifiNasDevice).where(like(wifiNasDevice.nasIdentifier, `nas-http-${RUN}%`)));
  });

  test("admin_ph registers a NAS (201) and the credentials appear once", async () => {
    const res = await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, DEV_COPROPERTY_A, { nasIdentifier: `nas-http-${RUN}-a`, model: "mikrotik" });
    expect(res.status).toBe(201);
    const created = nasCreatedSchema.parse(await res.json());
    expect(created.nas.nasIdentifier).toBe(`nas-http-${RUN}-a`);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  test("the same identifier twice is a client error; an invalid body is 4xx", async () => {
    const body = { nasIdentifier: `nas-http-${RUN}-dup`, model: "unifi" };
    expect((await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, DEV_COPROPERTY_A, body)).status).toBe(201);
    expect((await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, DEV_COPROPERTY_A, body)).status).toBeGreaterThanOrEqual(400);
    const bad = await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, DEV_COPROPERTY_A, { nasIdentifier: "bad id!", model: "cisco" });
    expect(bad.status).toBeGreaterThanOrEqual(400);
    expect(bad.status).toBeLessThan(500);
  });

  test("rotating the API key and the RADIUS secret returns fresh credentials once", async () => {
    const created = nasCreatedSchema.parse(
      await (await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, DEV_COPROPERTY_A, { nasIdentifier: `nas-http-${RUN}-rot`, model: "mikrotik" })).json(),
    );
    const key = nasApiKeyRotatedSchema.parse(await (await call(`/v1/wifi/nas-devices/${created.nas.id}/rotate-api-key`, DEV_USER_ALPHA, DEV_COPROPERTY_A)).json());
    expect(key.apiKey).not.toBe(created.nas.apiKey);
    const secret = nasRadiusSecretRotatedSchema.parse(await (await call(`/v1/wifi/nas-devices/${created.nas.id}/rotate-radius-secret`, DEV_USER_ALPHA, DEV_COPROPERTY_A)).json());
    expect(secret.radiusSecret).not.toBe(created.nas.radiusSecret);
  });

  test("401 without credentials; 403 for a non-admin role", async () => {
    expect((await call("/v1/wifi/nas-devices", undefined, undefined, { nasIdentifier: `nas-http-${RUN}-x`, model: "unifi" })).status).toBe(401);
    expect((await call("/v1/wifi/nas-devices", DEV_USER_ZETA, DEV_COPROPERTY_A, { nasIdentifier: `nas-http-${RUN}-x`, model: "unifi" })).status).toBe(403);
    expect((await call(`/v1/wifi/nas-devices/${crypto.randomUUID()}/rotate-api-key`, DEV_USER_ZETA, DEV_COPROPERTY_A)).status).toBe(403);
    expect((await call(`/v1/wifi/nas-devices/${crypto.randomUUID()}/rotate-radius-secret`, DEV_USER_ZETA, DEV_COPROPERTY_A)).status).toBe(403);
  });

  test("another coproperty cannot rotate this NAS: 403 with A's header, 404 for B's own scope", async () => {
    const created = nasCreatedSchema.parse(
      await (await call("/v1/wifi/nas-devices", DEV_USER_ALPHA, DEV_COPROPERTY_A, { nasIdentifier: `nas-http-${RUN}-iso`, model: "mikrotik" })).json(),
    );
    expect((await call(`/v1/wifi/nas-devices/${created.nas.id}/rotate-api-key`, DEV_USER_BETA, DEV_COPROPERTY_A)).status).toBe(403);
    expect((await call(`/v1/wifi/nas-devices/${created.nas.id}/rotate-api-key`, DEV_USER_BETA, DEV_COPROPERTY_B)).status).toBe(404);
    expect((await call(`/v1/wifi/nas-devices/${created.nas.id}/rotate-radius-secret`, DEV_USER_BETA, DEV_COPROPERTY_B)).status).toBe(404);
  });
});
