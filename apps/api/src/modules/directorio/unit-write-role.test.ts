// M1 unit writes: the role gate of unitWriteContext (admin_ph and director write units; everyone else gets 403).
// The cases call the handlers directly, without app.handle: the unit routes wrap the handler in runInRequestTx, which
// opens the database transaction before the role check. Under dev auth, requireTenantContext reads only the in-memory
// dev store and the gate runs before any query, so this file needs no Postgres and is not gated on TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { handleCreateUnit, handleUpdateUnit } from "./handlers.ts";

const UNIT_ID = "6b1f3c2e-9a4d-4e7b-8c1a-2f5d9e0b7a31";

function unitRequest(method: string, user: string, body?: unknown): Request {
  const headers: Record<string, string> = {
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": user,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request("http://localhost/v1/units", {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function errorOf(res: Response): Promise<string | undefined> {
  return ((await res.json()) as { error?: string }).error;
}

describe("M1 unit writes: unitWriteContext role gate (no DB reached)", () => {
  test("director passes the gate on POST /v1/units: an empty body gives 400 validation_failed, not 403", async () => {
    const res = await handleCreateUnit(unitRequest("POST", DEV_USER_ETA, {}));
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("validation_failed");
  });

  test("director passes the gate on PATCH /v1/units/:id: a coefficient change gives 409, not 403", async () => {
    const res = await handleUpdateUnit(unitRequest("PATCH", DEV_USER_ETA, { coefficient: "12.5" }), UNIT_ID);
    expect(res.status).toBe(409);
    expect(await errorOf(res)).toBe("coefficient_version_required");
  });

  test("admin_ph passes the gate on POST /v1/units: an empty body gives 400 validation_failed", async () => {
    const res = await handleCreateUnit(unitRequest("POST", DEV_USER_ALPHA, {}));
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("validation_failed");
  });

  test("residente gets 403 forbidden_role on POST /v1/units", async () => {
    const res = await handleCreateUnit(unitRequest("POST", DEV_USER_ZETA, {}));
    expect(res.status).toBe(403);
    expect(await errorOf(res)).toBe("forbidden_role");
  });

  test("residente gets 403 forbidden_role on PATCH /v1/units/:id", async () => {
    const res = await handleUpdateUnit(unitRequest("PATCH", DEV_USER_ZETA, { coefficient: "12.5" }), UNIT_ID);
    expect(res.status).toBe(403);
    expect(await errorOf(res)).toBe("forbidden_role");
  });

  test("consejo gets 403 forbidden_role on POST /v1/units", async () => {
    const res = await handleCreateUnit(unitRequest("POST", DEV_USER_GAMMA, {}));
    expect(res.status).toBe(403);
    expect(await errorOf(res)).toBe("forbidden_role");
  });

  test("porteria gets 403 forbidden_role on PATCH /v1/units/:id", async () => {
    const res = await handleUpdateUnit(unitRequest("PATCH", DEV_USER_DELTA, { coefficient: "12.5" }), UNIT_ID);
    expect(res.status).toBe(403);
    expect(await errorOf(res)).toBe("forbidden_role");
  });
});
