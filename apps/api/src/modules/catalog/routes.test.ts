// Catálogo de tipos de unidad: GET /v1/unit-kinds exige sesión. La lectura de la base está en unit-kinds.test.ts.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { resetDevTenantStore } from "../../tenant/dev-store.ts";

const app = createApp();

describe("GET /v1/unit-kinds", () => {
  test("refuses an anonymous request", async () => {
    resetDevTenantStore();
    const res = await app.handle(new Request("http://localhost/v1/unit-kinds"));
    expect(res.status).toBe(401);
  });
});
