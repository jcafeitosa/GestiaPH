// M2 T-4: every operations handler that gates data by role answers 403 forbidden_role for a role
// outside its allow-list. The gate runs before any dev fixture is read, so no database is needed.
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { Role } from "../../auth/roles.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { listReservations } from "./store.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import { linkResidentToUnit, unlinkResidentFixture } from "./resident-fixture.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

const ROLE_BY_USER: Record<string, string> = {
  [DEV_USER_ZETA]: "residente",
  [DEV_USER_DELTA]: "porteria",
  [DEV_USER_EPSILON]: "revisor_fiscal",
  [DEV_USER_GAMMA]: "presidente_consejo",
};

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

const cases: Array<{ method: string; path: string; user: string; body?: unknown }> = [
  // Allowed: council shell, fiscal oversight, admin_ph.
  { method: "GET", path: "/v1/obligations", user: DEV_USER_ZETA },
  // Allowed: admin_ph, staff, presidente, consejero (all cases); residente/copropietario scoped to own (D-4, C-1),
  // so only a role outside every read scope (porteria here) is blocked on the list. The scoped-200 contract is
  // asserted in pqrs.test.ts (M5 C-1).
  { method: "GET", path: "/v1/pqrs", user: DEV_USER_DELTA },
  // Allowed: admin_ph, residente, copropietario.
  {
    method: "POST",
    path: "/v1/pqrs",
    user: DEV_USER_DELTA,
    body: { subject: "Fuga en el parqueadero", type_code: "PET" },
  },
  // Allowed: same roles as the PQRS list.
  { method: "GET", path: "/v1/pqrs/pqrs-001", user: DEV_USER_DELTA },
  { method: "GET", path: "/v1/pqrs/pqrs-001", user: DEV_USER_ZETA },
  // Allowed: admin_ph, staff.
  {
    method: "PATCH",
    path: "/v1/pqrs/pqrs-001/status",
    user: DEV_USER_ZETA,
    body: { to_status: "closed" },
  },
  // Allowed: admin_ph, residente, copropietario, porteria, staff.
  { method: "GET", path: "/v1/common-areas", user: DEV_USER_EPSILON },
  // Allowed: admin_ph, porteria. Residentes have no user→unit link, so they cannot be scoped to their own reservations.
  { method: "GET", path: "/v1/reservations", user: DEV_USER_EPSILON },
  { method: "GET", path: "/v1/reservations", user: DEV_USER_ZETA },
  // Allowed: admin_ph, residente, copropietario.
  {
    method: "POST",
    path: "/v1/reservations",
    user: DEV_USER_DELTA,
    body: {
      area_id: "a0000000-0000-4000-8000-000000000001",
      unit_id: "b0000000-0000-4000-8000-000000000001",
      starts_at: "2026-12-20T10:00:00Z",
      ends_at: "2026-12-20T12:00:00Z",
      guest_count: 2,
    },
  },
  // Allowed: admin_ph, staff, porteria.
  { method: "GET", path: "/v1/workforce/tasks", user: DEV_USER_ZETA },
  // Allowed: admin_ph, staff.
  {
    method: "PATCH",
    path: "/v1/workforce/tasks/t-1",
    user: DEV_USER_DELTA,
    body: { status: "done" },
  },
  // Allowed: admin_ph, porteria, staff, presidente_consejo, consejero.
  { method: "GET", path: "/v1/security/incidents", user: DEV_USER_EPSILON },
  // Allowed: admin_ph, porteria, staff.
  {
    method: "POST",
    path: "/v1/security/incidents",
    user: DEV_USER_GAMMA,
    body: { kind: "novedad", severity: "low", summary: "Portón trasero sin cerrar" },
  },
  // Allowed: admin_ph, director, staff.
  { method: "GET", path: "/v1/sac/tickets", user: DEV_USER_DELTA },
  // Allowed: porteria, admin_ph.
  { method: "GET", path: "/v1/porteria/visitors", user: DEV_USER_ZETA },
  // Allowed: porteria, admin_ph.
  { method: "GET", path: "/v1/parcels/pending", user: DEV_USER_ZETA },
];

describe("M2 T-4: operations handlers answer 403 forbidden_role to roles outside their allow-list", () => {
  for (const c of cases) {
    const role = ROLE_BY_USER[c.user];
    test(`${role} gets 403 forbidden_role on ${c.method} ${c.path}`, async () => {
      const res = await app.handle(req(c.method, c.path, c.user, c.body));
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    });
  }
});

// Queries Postgres: runs only when TEST_DATABASE_URL is set (the tenant-rls CI job sets it).
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
describe.skipIf(!DB_TESTS)("reservations: guest_count is a positive integer and malformed values never reach the insert", () => {
  const ctx: TenantContext = {
    userId: DEV_USER_ZETA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: [Role.RESIDENTE],
  };

  beforeEach(async () => {
    await resetOperationsFixtures();
    await linkResidentToUnit(DEV_USER_ZETA, SEED_UNITS["1204"]);
  });

  function reserve(guestCount: unknown): Request {
    return new Request("http://localhost/v1/reservations", {
      method: "POST",
      headers: {
        "x-coproperty-id": DEV_COPROPERTY_A,
        "x-dev-user-id": DEV_USER_ZETA,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        area_id: "area-bbq",
        unit_id: SEED_UNITS["1204"],
        // Relative to now so the RN-9 window (24 h to 90 days) never turns this test into a time bomb.
        starts_at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
        ends_at: new Date(Date.now() + 10 * 86_400_000 + 2 * 3_600_000).toISOString(),
        guest_count: guestCount,
      }),
    });
  }

  test.each([
    ["a string", "3"],
    ["a fraction", 2.5],
    ["zero", 0],
    ["a negative number", -1],
    ["null", null],
  ])("%s answers 400 invalid_payload and inserts nothing", async (_label, guestCount) => {
    const before = (await listReservations(ctx)).items.length;
    const res = await app.handle(reserve(guestCount));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_payload" });
    expect((await listReservations(ctx)).items.length).toBe(before);
  });

  test("over the area maximum keeps the store's capacity answer (409) and inserts nothing", async () => {
    const before = (await listReservations(ctx)).items.length;
    const res = await app.handle(reserve(13));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "capacity" });
    expect((await listReservations(ctx)).items.length).toBe(before);
  });

  test("the integer 1 is accepted and inserted", async () => {
    const res = await app.handle(reserve(1));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ reservation: { guest_count: 1 } });
  });
});

describe("operations: non-string text fields and non-object PATCH bodies answer 400, never 500", () => {
  test("PQRS subject as a number answers 400 invalid_subject", async () => {
    const res = await app.handle(
      req("POST", "/v1/pqrs", DEV_USER_ALPHA, { subject: 42, type_code: "PET" }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_subject" });
  });

  test("incident summary as a number answers 400 invalid_summary", async () => {
    const res = await app.handle(
      req("POST", "/v1/security/incidents", DEV_USER_ALPHA, {
        kind: "novedad",
        severity: "low",
        summary: 12345,
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_summary" });
  });

  test("PATCH work task with a null body answers 400 invalid_payload", async () => {
    const res = await app.handle(
      req("PATCH", "/v1/workforce/tasks/task-1", DEV_USER_ALPHA, null),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_payload" });
  });
});

// Remove the fixture person so the other suites can insert the same dev user (person is unique per coproperty and user).
afterAll(() => unlinkResidentFixture(DEV_USER_ZETA));
