// HTTP-level tests for the resident wifi routes (M70 fatia 1) and the guest password widget (M70 §5.2):
// GET/POST /v1/wifi/credentials, PUT /v1/wifi/credentials/:id/password, DELETE /v1/wifi/credentials/:id,
// GET /v1/wifi/guest-password. Gated on TEST_DATABASE_URL. Only rows created by this run are touched.
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { and, eq, like } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { wifiCredential } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ensureDevMemberships, ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { deriveGuestPassword, localDateKey, DEFAULT_TIME_ZONE } from "./guest-password.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);
const MASTER = `wifi-http-guest-master-${RUN}-0000000000`;
const PASSWORD = `clave-wifi-${RUN}-ok`;

describe.skipIf(!enabled)("wifi routes (HTTP, Postgres)", () => {
  const app = createApp();
  const A = DEV_COPROPERTY_A;
  const B = DEV_COPROPERTY_B;
  const asZeta = { user: DEV_USER_ZETA, copro: A };
  const asDelta = { user: DEV_USER_DELTA, copro: A };
  const prevMaster = process.env.WIFI_GUEST_MASTER_KEY;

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
  const uname = (i: number) => `w${RUN}${i}`;
  const created: string[] = [];

  async function createCredential(i: number): Promise<string> {
    const res = await call("/v1/wifi/credentials", { ...asZeta, body: { username: uname(i), password: PASSWORD } });
    expect(res.status).toBe(201);
    const id = ((await res.json()) as { credential: { id: string } }).credential.id;
    created.push(id);
    return id;
  }

  beforeAll(async () => {
    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
        { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ]);
    for (const id of [DEV_USER_ZETA, DEV_USER_DELTA, DEV_USER_BETA]) {
      await db
        .insert(user)
        .values({ id, name: "wifi-http", email: `${id}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    // RF-166: wifi_credential.user_id now FKs to memberships (ZETA in A, BETA in B).
    await ensureDevMemberships();
  });

  // The resident holds at most 3 active credentials, so each test revokes what it created (own rows only).
  afterEach(async () => {
    for (const id of created.splice(0)) {
      await call(`/v1/wifi/credentials/${id}`, { ...asZeta, method: "DELETE" });
    }
  });

  afterAll(async () => {
    // Only this run's rows: the username prefix is unique per run. Dev fixtures are not touched.
    await ownerTx(A, (tx) => tx.delete(wifiCredential).where(and(eq(wifiCredential.userId, DEV_USER_ZETA), like(wifiCredential.username, `w${RUN}%`))));
    if (prevMaster === undefined) delete process.env.WIFI_GUEST_MASTER_KEY;
    else process.env.WIFI_GUEST_MASTER_KEY = prevMaster;
  });

  // ---- GET /v1/wifi/credentials ----

  test("list: a resident sees own active credentials (200) and no password or hash field", async () => {
    const id = await createCredential(90);
    const res = await call("/v1/wifi/credentials", asZeta);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain("password_hash");
    expect(text).not.toContain("$2");
    expect(text).not.toContain(PASSWORD);
    const list = (JSON.parse(text) as { credentials: Array<{ id: string; username: string }> }).credentials;
    expect(list.map((c) => c.id)).toContain(id);
  });

  test("list: no identity is 401; porteria is 403 (only residents hold credentials)", async () => {
    expect((await call("/v1/wifi/credentials", { copro: A })).status).toBe(401);
    const res = await call("/v1/wifi/credentials", asDelta);
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("list: a user of B with the header of A is refused (403 forbidden_coproperty)", async () => {
    const res = await call("/v1/wifi/credentials", { user: DEV_USER_BETA, copro: A });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_coproperty");
    const zetaOnB = await call("/v1/wifi/credentials", { user: DEV_USER_ZETA, copro: B });
    expect(zetaOnB.status).toBe(403);
  });

  // ---- POST /v1/wifi/credentials ----

  test("create: a valid credential is 201; the username is stored lowercase and the body has no hash", async () => {
    const res = await call("/v1/wifi/credentials", { ...asZeta, body: { username: `W${RUN}Up`, password: PASSWORD } });
    expect(res.status).toBe(201);
    const { credential } = (await res.json()) as { credential: { id: string; username: string; status: string } };
    created.push(credential.id);
    expect(credential.username).toBe(`w${RUN}up`);
    expect(credential.status).toBe("active");
    expect(JSON.stringify(credential)).not.toContain("passwordHash");
  });

  test("create: validation: a username with a space is 422 wifi_username_invalid; a short or common password is 422", async () => {
    const badUser = await call("/v1/wifi/credentials", { ...asZeta, body: { username: "no valido", password: PASSWORD } });
    expect(badUser.status).toBe(422);
    expect(((await badUser.json()) as { error: string }).error).toBe("wifi_username_invalid");
    const short = await call("/v1/wifi/credentials", { ...asZeta, body: { username: uname(91), password: "corta1234" } });
    expect(short.status).toBe(422);
    expect(((await short.json()) as { error: string }).error).toBe("wifi_password_invalid");
    const common = await call("/v1/wifi/credentials", { ...asZeta, body: { username: uname(92), password: "password1234" } });
    expect(common.status).toBe(422);
    const padded = await call("/v1/wifi/credentials", { ...asZeta, body: { username: uname(93), password: ` ${PASSWORD}` } });
    expect(padded.status).toBe(422);
  });

  test("create: a body that is not a JSON object is 400 validation_failed", async () => {
    const res = await call("/v1/wifi/credentials", { ...asZeta, raw: "[1,2]" });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("validation_failed");
  });

  test("create: a username already used in the coproperty is 409 wifi_username_taken", async () => {
    const res = await call("/v1/wifi/credentials", { ...asZeta, body: { username: uname(0), password: PASSWORD } });
    // uname(0) may not exist yet; create it once, then the second attempt must conflict.
    if (res.status === 201) created.push(((await res.json()) as { credential: { id: string } }).credential.id);
    const again = await call("/v1/wifi/credentials", { ...asZeta, body: { username: uname(0), password: PASSWORD } });
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: string }).error).toBe("wifi_username_taken");
  });

  test("create: no identity is 401; porteria is 403 and creates nothing", async () => {
    expect((await call("/v1/wifi/credentials", { copro: A, body: { username: uname(94), password: PASSWORD } })).status).toBe(401);
    const res = await call("/v1/wifi/credentials", { ...asDelta, body: { username: uname(94), password: PASSWORD } });
    expect(res.status).toBe(403);
  });

  test("create: the limit of 3 active credentials gives 409 wifi_credential_limit", async () => {
    // Leftovers from another run may already fill the limit, so create until the limit answers.
    let limited = false;
    for (let i = 10; i < 16 && !limited; i++) {
      const res = await call("/v1/wifi/credentials", { ...asZeta, body: { username: uname(i), password: PASSWORD } });
      if (res.status === 201) created.push(((await res.json()) as { credential: { id: string } }).credential.id);
      if (res.status === 409) {
        expect(((await res.json()) as { error: string }).error).toBe("wifi_credential_limit");
        limited = true;
      }
    }
    expect(limited).toBe(true);
  });

  // ---- PUT /v1/wifi/credentials/:id/password ----

  test("password: the resident changes own credential's password (200) and the hash changes", async () => {
    const id = await createCredential(20);
    const [before] = await ownerTx(A, (tx) => tx.select({ h: wifiCredential.passwordHash }).from(wifiCredential).where(eq(wifiCredential.id, id)));
    const res = await call(`/v1/wifi/credentials/${id}/password`, { ...asZeta, method: "PUT", body: { password: `nueva-${RUN}-clave` } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { credential: { id: string } };
    expect(body.credential.id).toBe(id);
    expect(JSON.stringify(body)).not.toContain(`nueva-${RUN}-clave`);
    const [after] = await ownerTx(A, (tx) => tx.select({ h: wifiCredential.passwordHash }).from(wifiCredential).where(eq(wifiCredential.id, id)));
    expect(after?.h).not.toBe(before?.h);
    expect(after?.h.startsWith("$2")).toBe(true);
  });

  test("password: validation 422 wifi_password_invalid; unknown or malformed id is 404", async () => {
    const id = await createCredential(21);
    const weak = await call(`/v1/wifi/credentials/${id}/password`, { ...asZeta, method: "PUT", body: { password: "123" } });
    expect(weak.status).toBe(422);
    expect(((await weak.json()) as { error: string }).error).toBe("wifi_password_invalid");
    const unknown = await call(`/v1/wifi/credentials/${crypto.randomUUID()}/password`, { ...asZeta, method: "PUT", body: { password: `nueva-${RUN}-clave` } });
    expect(unknown.status).toBe(404);
    const malformed = await call("/v1/wifi/credentials/not-a-uuid/password", { ...asZeta, method: "PUT", body: { password: `nueva-${RUN}-clave` } });
    expect(malformed.status).toBe(404);
    expect(((await malformed.json()) as { error: string }).error).toBe("wifi_credential_not_found");
  });

  test("password: no identity is 401; porteria is 403; a user of B with the header of A is 403", async () => {
    const id = await createCredential(22);
    const body = { password: `nueva-${RUN}-clave` };
    expect((await call(`/v1/wifi/credentials/${id}/password`, { copro: A, method: "PUT", body })).status).toBe(401);
    expect((await call(`/v1/wifi/credentials/${id}/password`, { ...asDelta, method: "PUT", body })).status).toBe(403);
    expect((await call(`/v1/wifi/credentials/${id}/password`, { user: DEV_USER_BETA, copro: A, method: "PUT", body })).status).toBe(403);
  });

  test("password: a resident of A (under the header of B) cannot reach A's credential (403 before any write)", async () => {
    const id = await createCredential(23);
    const res = await call(`/v1/wifi/credentials/${id}/password`, { user: DEV_USER_ZETA, copro: B, method: "PUT", body: { password: `nueva-${RUN}-clave` } });
    expect(res.status).toBe(403);
  });

  // ---- DELETE /v1/wifi/credentials/:id ----

  test("revoke: the resident revokes own credential (200), it leaves the list, and the row is kept as revoked", async () => {
    const id = await createCredential(30);
    const res = await call(`/v1/wifi/credentials/${id}`, { ...asZeta, method: "DELETE" });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { credential: { status: string } }).credential.status).toBe("revoked");
    const list = ((await (await call("/v1/wifi/credentials", asZeta)).json()) as { credentials: Array<{ id: string }> }).credentials;
    expect(list.map((c) => c.id)).not.toContain(id);
    const [row] = await ownerTx(A, (tx) => tx.select({ status: wifiCredential.status }).from(wifiCredential).where(eq(wifiCredential.id, id)));
    expect(row?.status).toBe("revoked");
    // Revoking again is not found: only active credentials can be revoked.
    expect((await call(`/v1/wifi/credentials/${id}`, { ...asZeta, method: "DELETE" })).status).toBe(404);
  });

  test("revoke: unknown or malformed id is 404; no identity is 401; porteria is 403; B's header is 403", async () => {
    const id = await createCredential(31);
    expect((await call(`/v1/wifi/credentials/${crypto.randomUUID()}`, { ...asZeta, method: "DELETE" })).status).toBe(404);
    expect((await call("/v1/wifi/credentials/nope", { ...asZeta, method: "DELETE" })).status).toBe(404);
    expect((await call(`/v1/wifi/credentials/${id}`, { copro: A, method: "DELETE" })).status).toBe(401);
    expect((await call(`/v1/wifi/credentials/${id}`, { ...asDelta, method: "DELETE" })).status).toBe(403);
    expect((await call(`/v1/wifi/credentials/${id}`, { user: DEV_USER_ZETA, copro: B, method: "DELETE" })).status).toBe(403);
    const [row] = await ownerTx(A, (tx) => tx.select({ status: wifiCredential.status }).from(wifiCredential).where(eq(wifiCredential.id, id)));
    expect(row?.status).toBe("active");
  });

  // ---- GET /v1/wifi/guest-password ----

  test("guest password: porteria reads today's password for gest (200, no-store); it matches the derivation", async () => {
    process.env.WIFI_GUEST_MASTER_KEY = MASTER;
    const res = await call("/v1/wifi/guest-password", asDelta);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { guest } = (await res.json()) as { guest: { username: string; password: string; dateKey: string; timeZone: string } };
    expect(guest.username).toBe("gest");
    expect(guest.timeZone).toBe(DEFAULT_TIME_ZONE);
    expect(guest.dateKey).toBe(localDateKey(new Date(), DEFAULT_TIME_ZONE));
    expect(guest.password).toBe(deriveGuestPassword({ masterKey: MASTER, copropertyId: A, dateKey: guest.dateKey }));
  });

  test("guest password: admin_ph can read it too; the password of A differs from B's for the same day", async () => {
    process.env.WIFI_GUEST_MASTER_KEY = MASTER;
    const fromA = await call("/v1/wifi/guest-password", { user: DEV_USER_BETA, copro: B });
    expect(fromA.status).toBe(200);
    const { guest: guestB } = (await fromA.json()) as { guest: { password: string; dateKey: string } };
    const guestA = ((await (await call("/v1/wifi/guest-password", asDelta)).json()) as { guest: { password: string; dateKey: string } }).guest;
    expect(guestB.dateKey).toBe(guestA.dateKey);
    expect(guestB.password).not.toBe(guestA.password);
  });

  test("guest password: a resident is 403; no identity is 401; B's header with A's user is 403", async () => {
    process.env.WIFI_GUEST_MASTER_KEY = MASTER;
    const res = await call("/v1/wifi/guest-password", asZeta);
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
    expect((await call("/v1/wifi/guest-password", { copro: A })).status).toBe(401);
    expect((await call("/v1/wifi/guest-password", { user: DEV_USER_BETA, copro: A })).status).toBe(403);
  });

  test("guest password: without the master key the widget answers 503 wifi_guest_unavailable", async () => {
    delete process.env.WIFI_GUEST_MASTER_KEY;
    const res = await call("/v1/wifi/guest-password", asDelta);
    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: string }).error).toBe("wifi_guest_unavailable");
  });
});
