import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  resetDevTenantStore,
} from "./dev-store.ts";

const prevDevAuth = process.env.GESTIAPH_E0_DEV_AUTH;

beforeEach(() => {
  process.env.GESTIAPH_E0_DEV_AUTH = "1";
  resetDevTenantStore();
});

afterEach(() => {
  if (prevDevAuth === undefined) delete process.env.GESTIAPH_E0_DEV_AUTH;
  else process.env.GESTIAPH_E0_DEV_AUTH = prevDevAuth;
});

describe("E0 tenant guard", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp();
  });

  test("rejects cross-tenant access (403 es-CO)", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/tenant/ping", {
        headers: {
          "x-dev-user-id": DEV_USER_ALPHA,
          "x-coproperty-id": DEV_COPROPERTY_B,
        },
      }),
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as any;
    expect(body.error).toBe("forbidden_coproperty");
    expect(body.message).toContain("No tienes permiso");
  });

  test("allows member coproperty ping", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/tenant/ping", {
        headers: {
          "x-dev-user-id": DEV_USER_ALPHA,
          "x-coproperty-id": DEV_COPROPERTY_A,
        },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.coproperty_id).toBe(DEV_COPROPERTY_A);
  });

  test("active-coproperty switches session for beta user only on B", async () => {
    const setA = await app.handle(
      new Request("http://localhost/v1/session/active-coproperty", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-dev-user-id": DEV_USER_BETA,
        },
        body: JSON.stringify({ coproperty_id: DEV_COPROPERTY_A }),
      }),
    );
    expect(setA.status).toBe(403);

    const setB = await app.handle(
      new Request("http://localhost/v1/session/active-coproperty", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-dev-user-id": DEV_USER_BETA,
        },
        body: JSON.stringify({ coproperty_id: DEV_COPROPERTY_B }),
      }),
    );
    expect(setB.status).toBe(200);
  });

  test("active-coproperty rejects a malformed coproperty_id with 400", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/session/active-coproperty", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-dev-user-id": DEV_USER_ALPHA,
        },
        body: JSON.stringify({ coproperty_id: "not-a-uuid" }),
      }),
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code?: string; error?: { code?: string } };
    expect(JSON.stringify(body)).toContain("invalid_coproperty_id");
  });
});