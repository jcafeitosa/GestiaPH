import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../tenant/dev-store.ts";
import { resetOperationsFixtures, reservationFixtureSlot, SEED_UNITS } from "./operations/fixture-store.ts";
import { linkResidentToUnit, unlinkResidentFixture } from "./operations/resident-fixture.ts";

// Queries Postgres: runs only when TEST_DATABASE_URL is set (the tenant-rls CI job sets it).
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

beforeEach(async () => {
  resetDevTenantStore();
  await resetOperationsFixtures();
});

const headers = (userId: string) => ({
  "x-dev-user-id": userId,
  "x-coproperty-id": DEV_COPROPERTY_A,
});

/** The exact window the BBQ fixture occupies, so the request must collide with it. */
const overlapSlot = () => {
  const { startsAt, endsAt } = reservationFixtureSlot("res-001");
  return { starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() };
};

describe.skipIf(!DB_TESTS)("E2 operations slice (M7, M11, M21, PQRS routing)", () => {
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
    // A resident books only units they hold (M1 user link), so ZETA holds 1501 for this request.
    await linkResidentToUnit(DEV_USER_ZETA, SEED_UNITS["1501"]);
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
          unit_id: SEED_UNITS["1501"],
          ...overlapSlot(),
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
// Cleanup (RF-100, #372): restore the canonical seeded operations fixtures so rows this file created
// through the API (PQRS, incident, patched task) do not leak into later suites sharing DEV_COPROPERTY_A
// on a persistent test database, then remove the fixture person so the other suites can insert the same
// dev user (person is unique per coproperty and user).
afterAll(async () => {
  if (!DB_TESTS) return;
  await resetOperationsFixtures();
  await unlinkResidentFixture(DEV_USER_ZETA);
});
