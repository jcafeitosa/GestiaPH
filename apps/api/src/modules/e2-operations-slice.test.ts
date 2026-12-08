import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../tenant/dev-store.ts";
import { resetDomainFixtures } from "./domain/dev-fixtures.ts";

const prevDevAuth = process.env.GESTIAPH_E0_DEV_AUTH;

beforeEach(() => {
  process.env.GESTIAPH_E0_DEV_AUTH = "1";
  resetDevTenantStore();
  resetDomainFixtures();
});

afterEach(() => {
  if (prevDevAuth === undefined) delete process.env.GESTIAPH_E0_DEV_AUTH;
  else process.env.GESTIAPH_E0_DEV_AUTH = prevDevAuth;
});

const headers = (userId: string) => ({
  "x-dev-user-id": userId,
  "x-coproperty-id": DEV_COPROPERTY_A,
});

describe("E2 operations slice (M7, M11, M21, PQRS routing)", () => {
  test("pqrs with maintenance subject routes to M11", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/pqrs", {
        method: "POST",
        headers: {
          ...headers(DEV_USER_ZETA),
          "content-type": "application/json",
        },
        body: JSON.stringify({
          subject: "Filtración de agua en ascensor 1",
          type_code: "PQRS-PET",
        }),
      }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as any;
    expect(body.pqrs.routed_to).toBe("M11");
  });

  test("reservation overlap returns 409 es-CO", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/reservations", {
        method: "POST",
        headers: {
          ...headers(DEV_USER_ZETA),
          "content-type": "application/json",
        },
        body: JSON.stringify({
          area_id: "area-bbq",
          unit_id: "1501",
          starts_at: "2025-12-15T19:00:00.000Z",
          ends_at: "2025-12-15T21:00:00.000Z",
          guest_count: 4,
        }),
      }),
    );
    expect(res.status).toBe(409);
    const body = (await res.json()) as any;
    expect(body.message).toContain("disponible");
  });

  test("admin lists workforce tasks and can patch status", async () => {
    const app = createApp();
    const list = await app.handle(
      new Request("http://localhost/v1/workforce/tasks", {
        headers: headers(DEV_USER_ALPHA),
      }),
    );
    expect(list.status).toBe(200);
    const body = (await list.json()) as any;
    expect(body.items.length).toBeGreaterThan(0);

    const patch = await app.handle(
      new Request("http://localhost/v1/workforce/tasks/task-002", {
        method: "PATCH",
        headers: {
          ...headers(DEV_USER_ALPHA),
          "content-type": "application/json",
        },
        body: JSON.stringify({ status: "in_progress" }),
      }),
    );
    expect(patch.status).toBe(200);
  });

  test("porteria creates security incident", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/security/incidents", {
        method: "POST",
        headers: {
          ...headers(DEV_USER_DELTA),
          "content-type": "application/json",
        },
        body: JSON.stringify({
          kind: "novedad",
          severity: "low",
          summary: "Puerta peatonal sin cierre completo",
        }),
      }),
    );
    expect(res.status).toBe(201);
  });
});