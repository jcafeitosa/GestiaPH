// M4 parcel routes: role gates and input validation answer before any database read or write, so no database is needed.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

function req(method: string, path: string, user: string, body?: unknown): Request {
  const headers: Record<string, string> = {
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": user,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("POST /v1/parcels role gate", () => {
  test("a resident cannot register a parcel (403 forbidden_role)", async () => {
    const res = await app.handle(req("POST", "/v1/parcels", DEV_USER_ZETA, { recipient_unit: "1204" }));
    expect(res.status).toBe(403);
    expect((await res.json()) as { error: string }).toMatchObject({ error: "forbidden_role" });
  });

  test("admin_ph cannot register: registration is portería's custody step (section 3)", async () => {
    const res = await app.handle(req("POST", "/v1/parcels", DEV_USER_ALPHA, { recipient_unit: "1204" }));
    expect(res.status).toBe(403);
  });
});

describe("POST /v1/parcels validation", () => {
  test("portería without recipient_unit gets 400 validation_error (no null unit: RN-6 not storable yet)", async () => {
    const res = await app.handle(req("POST", "/v1/parcels", DEV_USER_DELTA, {}));
    expect(res.status).toBe(400);
    expect((await res.json()) as { error: string }).toMatchObject({ error: "validation_error" });
  });

  test("portería with a non-JSON body gets 400 invalid_json", async () => {
    const r = new Request("http://localhost/v1/parcels", {
      method: "POST",
      headers: {
        "x-coproperty-id": DEV_COPROPERTY_A,
        "x-dev-user-id": DEV_USER_DELTA,
        "content-type": "application/json",
      },
      body: "{not json",
    });
    const res = await app.handle(r);
    expect(res.status).toBe(400);
    expect((await res.json()) as { error: string }).toMatchObject({ error: "invalid_json" });
  });
});

describe("GET /v1/parcels/by-unit role gate and validation", () => {
  test("a resident cannot look up a unit until the user-to-unit link exists", async () => {
    const res = await app.handle(req("GET", "/v1/parcels/by-unit?unit=1204", DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect((await res.json()) as { error: string }).toMatchObject({ error: "forbidden_role" });
  });

  test("staff lookup without a unit gets 400 validation_error", async () => {
    const res = await app.handle(req("GET", "/v1/parcels/by-unit", DEV_USER_DELTA));
    expect(res.status).toBe(400);
    expect((await res.json()) as { error: string }).toMatchObject({ error: "validation_error" });
  });
});
