// HTTP-level tests for POST /v1/internal/radius/:coproperty_id/authorize (M70 fatia 2, rlm_rest).
// Covers the shared secret (timing-safe compare), the coproperty in the URL, and accepted or rejected credentials.
// Credentials are created and revoked through the public wifi routes. Gated on TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { coproperties, managementCompanies } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const SECRET = "radius-http-shared-secret-0123456789abcdef";
const RUN = crypto.randomUUID().slice(0, 8);
const USERNAME = `r${RUN}`;
const PASSWORD = `radius-pass-${RUN}-ok`;
const NEW_PASSWORD = `radius-new-${RUN}-ok`;
const MISSING_COPRO = "99999999-9999-4999-8999-999999999999";

describe.skipIf(!enabled)("RADIUS authorize endpoint (HTTP, Postgres)", () => {
  const app = createApp();
  const A = DEV_COPROPERTY_A;
  const B = DEV_COPROPERTY_B;
  const prevSecret = process.env.RADIUS_REST_SECRET;
  const prevGuestKey = process.env.WIFI_GUEST_MASTER_KEY;
  const createdIds: string[] = [];

  type Opts = { user?: string; copro?: string; method?: string; body?: unknown; raw?: string };
  function call(path: string, opts: Opts = {}): Promise<Response> {
    const headers = new Headers();
    if (opts.user) headers.set("x-dev-user-id", opts.user);
    if (opts.copro) headers.set("x-coproperty-id", opts.copro);
    const body = opts.raw !== undefined ? opts.raw : opts.body !== undefined ? JSON.stringify(opts.body) : undefined;
    if (body !== undefined) headers.set("content-type", "application/json");
    const method = opts.method ?? (body !== undefined ? "POST" : "GET");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method, headers, body })));
  }

  function authorize(coproperty: string, opts: { secret?: string | null; body?: unknown; raw?: string } = {}): Promise<Response> {
    const headers = new Headers({ "content-type": "application/json" });
    if (opts.secret !== null) headers.set("x-radius-shared-secret", opts.secret ?? SECRET);
    const body = opts.raw ?? JSON.stringify(opts.body ?? { username: USERNAME, password: PASSWORD });
    return Promise.resolve(
      app.handle(new Request(`http://localhost/v1/internal/radius/${coproperty}/authorize`, { method: "POST", headers, body })),
    );
  }

  const accept = { control: { "Auth-Type": "Accept" }, reply: {} };
  const reject = { control: { "Auth-Type": "Reject" } };

  beforeAll(async () => {
    process.env.RADIUS_REST_SECRET = SECRET;
    process.env.WIFI_GUEST_MASTER_KEY = prevGuestKey ?? "radius-http-guest-master-key-0000000000";
    const now = new Date();
    await db.insert(managementCompanies).values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." }).onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ])
      .onConflictDoNothing();
    await db
      .insert(user)
      .values({ id: DEV_USER_ZETA, name: "radius-http", email: `${DEV_USER_ZETA}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
      .onConflictDoNothing();

    const created = await call("/v1/wifi/credentials", {
      user: DEV_USER_ZETA,
      copro: A,
      body: { username: USERNAME, password: PASSWORD },
    });
    expect(created.status).toBe(201);
    createdIds.push(((await created.json()) as { credential: { id: string } }).credential.id);
  });

  afterAll(async () => {
    for (const id of createdIds) {
      await call(`/v1/wifi/credentials/${id}`, { user: DEV_USER_ZETA, copro: A, method: "DELETE" });
    }
    if (prevSecret === undefined) delete process.env.RADIUS_REST_SECRET;
    else process.env.RADIUS_REST_SECRET = prevSecret;
    if (prevGuestKey === undefined) delete process.env.WIFI_GUEST_MASTER_KEY;
    else process.env.WIFI_GUEST_MASTER_KEY = prevGuestKey;
  });

  describe("shared secret", () => {
    test("no secret header is 401 unauthorized", async () => {
      const res = await authorize(A, { secret: null });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "unauthorized" });
    });

    test("a wrong secret of the same length is 401, and so is one of another length", async () => {
      const sameLength = SECRET.slice(0, -1) + (SECRET.endsWith("x") ? "y" : "x");
      expect(sameLength.length).toBe(SECRET.length);
      expect((await authorize(A, { secret: sameLength })).status).toBe(401);
      expect((await authorize(A, { secret: `${SECRET}extra` })).status).toBe(401);
      expect((await authorize(A, { secret: SECRET.slice(0, 20) })).status).toBe(401);
    });

    test("the secret is checked before the body: a wrong secret with a valid credential is still 401 and not accepted", async () => {
      const res = await authorize(A, { secret: "nope", body: { username: USERNAME, password: PASSWORD } });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "unauthorized" });
    });

    test("an unset RADIUS_REST_SECRET answers 503 radius_unavailable, even with a secret header", async () => {
      delete process.env.RADIUS_REST_SECRET;
      try {
        const res = await authorize(A);
        expect(res.status).toBe(503);
        expect(await res.json()).toEqual({ error: "radius_unavailable" });
      } finally {
        process.env.RADIUS_REST_SECRET = SECRET;
      }
    });
  });

  describe("request shape and coproperty", () => {
    test("a malformed coproperty id is rejected with the control Reject (401), even with the right secret", async () => {
      const res = await authorize("no-uuid");
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual(reject);
    });

    test("a body without username or password, or with invalid JSON, is Reject (401)", async () => {
      expect(await (await authorize(A, { body: { username: USERNAME } })).json()).toEqual(reject);
      expect(await (await authorize(A, { body: { password: PASSWORD } })).json()).toEqual(reject);
      const bad = await authorize(A, { raw: "{not json" });
      expect(bad.status).toBe(401);
      expect(await bad.json()).toEqual(reject);
    });
  });

  describe("credentials", () => {
    test("a resident credential with the right password in its own coproperty is Accept (200)", async () => {
      const res = await authorize(A);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(accept);
    });

    test("the username is matched case-insensitively, as the wifi route stores it lowercase", async () => {
      const res = await authorize(A, { body: { username: USERNAME.toUpperCase(), password: PASSWORD } });
      expect(res.status).toBe(200);
    });

    test("a wrong password is Reject (401)", async () => {
      const res = await authorize(A, { body: { username: USERNAME, password: `${PASSWORD}-x` } });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual(reject);
    });

    test("an unknown username is Reject (401)", async () => {
      const res = await authorize(A, { body: { username: `nadie${RUN}`, password: PASSWORD } });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual(reject);
    });

    test("the credential of A is not accepted under another coproperty id (Reject, 401)", async () => {
      const res = await authorize(B);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual(reject);
    });

    test("an unknown but well-formed coproperty id is Reject (401)", async () => {
      const res = await authorize(MISSING_COPRO);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual(reject);
    });

    test("after a password change the old password is Reject and the new one is Accept", async () => {
      const id = createdIds[0] ?? "";
      const changed = await call(`/v1/wifi/credentials/${id}/password`, {
        user: DEV_USER_ZETA,
        copro: A,
        method: "PUT",
        body: { password: NEW_PASSWORD },
      });
      expect(changed.status).toBe(200);
      expect((await authorize(A, { body: { username: USERNAME, password: PASSWORD } })).status).toBe(401);
      expect((await authorize(A, { body: { username: USERNAME, password: NEW_PASSWORD } })).status).toBe(200);
    });

    test("a revoked credential is Reject (401) even with the right password", async () => {
      const id = createdIds[0] ?? "";
      const revoked = await call(`/v1/wifi/credentials/${id}`, { user: DEV_USER_ZETA, copro: A, method: "DELETE" });
      expect(revoked.status).toBe(200);
      const res = await authorize(A, { body: { username: USERNAME, password: NEW_PASSWORD } });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual(reject);
    });
  });
});
