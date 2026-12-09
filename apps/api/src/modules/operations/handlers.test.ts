// M2 T-4: every operations handler that gates data by role answers 403 forbidden_role for a role
// outside its allow-list. The gate runs before any dev fixture is read, so no database is needed.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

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
  // Allowed: admin_ph, staff, residente, copropietario, presidente, consejero.
  { method: "GET", path: "/v1/pqrs", user: DEV_USER_DELTA },
  // Allowed: admin_ph, residente, copropietario.
  {
    method: "POST",
    path: "/v1/pqrs",
    user: DEV_USER_DELTA,
    body: { subject: "Fuga en el parqueadero", type_code: "PET" },
  },
  // Allowed: admin_ph, residente, copropietario, porteria, staff.
  { method: "GET", path: "/v1/common-areas", user: DEV_USER_EPSILON },
  // Allowed: admin_ph, residente, copropietario, porteria.
  { method: "GET", path: "/v1/reservations", user: DEV_USER_EPSILON },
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
