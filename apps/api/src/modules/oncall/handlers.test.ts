// M52-14 plantão: auth, rol y validación de entrada. Sin base de datos: cada aserción se decide antes de la primera
// consulta. Dev auth activo durante el archivo.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

function req(method: string, path: string, user: string | null, body?: unknown): Request {
  const headers: Record<string, string> = { "x-coproperty-id": DEV_COPROPERTY_A };
  if (user) headers["x-dev-user-id"] = user;
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const contact = { fullName: "Ana Pérez", phone: "+57 300 123 4567", schedule: "Lun-Vie 18:00-08:00", escalationOrder: 1 };

describe("M52-14 plantão routes: auth and role", () => {
  test("list is refused without a session", async () => {
    const res = await app.handle(req("GET", "/v1/oncall-contacts", null));
    expect(res.status).toBe(401);
  });

  test("list is refused for a residente", async () => {
    const res = await app.handle(req("GET", "/v1/oncall-contacts", DEV_USER_ZETA));
    expect(res.status).toBe(403);
  });

  test("list is allowed read-only for consejo and portería of the coproperty", async () => {
    const consejo = await app.handle(req("GET", "/v1/oncall-contacts", DEV_USER_GAMMA));
    expect(consejo.status).toBe(200);
    const porteria = await app.handle(req("GET", "/v1/oncall-contacts", DEV_USER_DELTA));
    expect(porteria.status).toBe(200);
  });

  test("create is refused for consejo and portería (read-only)", async () => {
    const consejo = await app.handle(req("POST", "/v1/oncall-contacts", DEV_USER_GAMMA, contact));
    expect(consejo.status).toBe(403);
    const porteria = await app.handle(req("POST", "/v1/oncall-contacts", DEV_USER_DELTA, contact));
    expect(porteria.status).toBe(403);
  });

  test("create is refused for a role other than admin_ph", async () => {
    const res = await app.handle(req("POST", "/v1/oncall-contacts", DEV_USER_ZETA, contact));
    expect(res.status).toBe(403);
  });

  test("update and delete are refused for a role other than admin_ph", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const patch = await app.handle(req("PATCH", `/v1/oncall-contacts/${id}`, DEV_USER_ZETA, { schedule: "x" }));
    expect(patch.status).toBe(403);
    const del = await app.handle(req("DELETE", `/v1/oncall-contacts/${id}`, DEV_USER_ZETA));
    expect(del.status).toBe(403);
  });
});

describe("M52-14 plantão routes: input validation (admin_ph)", () => {
  test("create rejects a phone with letters", async () => {
    const res = await app.handle(req("POST", "/v1/oncall-contacts", DEV_USER_ALPHA, { ...contact, phone: "CALL-ME" }));
    expect(res.status).toBe(400);
  });

  test("create rejects an escalation order above 10", async () => {
    const res = await app.handle(
      req("POST", "/v1/oncall-contacts", DEV_USER_ALPHA, { ...contact, escalationOrder: 11 }),
    );
    expect(res.status).toBe(400);
  });

  test("update with an empty body is rejected", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const res = await app.handle(req("PATCH", `/v1/oncall-contacts/${id}`, DEV_USER_ALPHA, {}));
    expect(res.status).toBe(400);
  });

  test("a malformed id answers not found without querying", async () => {
    const res = await app.handle(req("DELETE", "/v1/oncall-contacts/not-a-uuid", DEV_USER_ALPHA));
    expect(res.status).toBe(404);
  });
});
