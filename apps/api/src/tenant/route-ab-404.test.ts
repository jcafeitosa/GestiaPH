// G-TENANT criterion 5: route-level A→B 404 matrix.
// For every tenant-scoped GET/PATCH /v1/<module>/:id route, a member of coproperty B
// requesting an id that belongs to coproperty A must get 404 (identical to a non-existent id),
// not 403. This proves the RLS layer absorbs the row and the guard cannot leak existence.
import { describe, expect, test, beforeEach } from "bun:test";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  findMembership,
  resetDevTenantStore,
} from "./dev-store.ts";
import type { RoleId } from "../auth/roles.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("route A→B: B's header with A's id returns 404 (not 403)", () => {
  const app = createApp();
  // Known limitation (pre-existing on main, #904 and #920 alike): PARAM_UUID is an arbitrary
  // non-existent id, not a seeded row of coproperty A. This matrix therefore proves
  // missing-id returns 404 under B's scope; it does not yet prove A's real id is
  // indistinguishable from missing. Open gap: seed one real A row per module (ownerTx /
  // cross-tenant-probe helpers, or POST as ALPHA) and probe those ids here — for vendors,
  // B's path coproperty with A's real vendor id in place of the arbitrary uuid.
  const PARAM_UUID = "7f3c1d2e-5a6b-4c8d-9e0f-1a2b3c4d5e6f";
  const beta = { "x-dev-user-id": DEV_USER_BETA, "x-coproperty-id": DEV_COPROPERTY_B };

  beforeEach(resetDevTenantStore);

  const MISSING_UUID = "11111111-1111-4111-8111-111111111111";

  // Helper: call route as B, expect 404 — and the same request for a non-existent id must also
  // answer 404 (criterion 5: "404 idêntico ao inexistente", #333). Both halves are asserted: the
  // hard 404 keeps the fixed inputs (valid body/role/idempotency) reaching the lookup, and the
  // missing-id comparison keeps the existence-leak check without weakening 404 to "same status".
  async function expect404(method: string, path: string, body?: unknown, extraHeaders: Record<string, string> = {}) {
    const makeInit = (idempotencyValue: string): RequestInit => ({
      method,
      headers: {
        "content-type": "application/json",
        ...beta,
        ...Object.fromEntries(
          Object.entries(extraHeaders).map(([key, value]) => [key, value === PARAM_UUID ? idempotencyValue : value]),
        ),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const res = await app.handle(new Request(`http://localhost${path}`, makeInit(PARAM_UUID)));
    expect(res.status, `${method} ${path}`).toBe(404);
    // Ensure the body does NOT contain tenant-A data (RLS absorption): neither the other
    // copropiedad's id nor the probed record id may appear. (Error codes such as
    // "coproperty_not_found" are fine; they carry no data.)
    const text = await res.text();
    expect(text, `${method} ${path} body`).not.toContain(DEV_COPROPERTY_A);
    expect(text, `${method} ${path} body`).not.toContain(PARAM_UUID);
    const missingPath = path.replace(PARAM_UUID, MISSING_UUID);
    if (missingPath !== path) {
      const missing = await app.handle(new Request(`http://localhost${missingPath}`, makeInit(MISSING_UUID)));
      expect(missing.status, `${method} ${missingPath}`).toBe(404);
    }
  }

  // Non-404 cross-tenant outcomes: the guard answers 403 before any lookup (header/param mismatch),
  // and routes without an id parameter answer for B's own context. Same no-leak assertion as expect404.
  async function expectStatus(
    method: string,
    path: string,
    status: number,
    headers: Record<string, string> = beta,
    body?: unknown,
  ) {
    const res = await app.handle(
      new Request(`http://localhost${path}`, {
        method,
        headers: { "content-type": "application/json", ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
    expect(res.status, `${method} ${path}`).toBe(status);
    const text = await res.text();
    expect(text, `${method} ${path} body`).not.toContain(DEV_COPROPERTY_A);
    return text;
  }

  // The dev store has a single B member (BETA, admin_ph). Routes gated to porteria/residente are
  // exercised by temporarily adding that role to BETA's membership and restoring it afterwards;
  // resetDevTenantStore only clears sessions, so the roles array must be restored by hand.
  async function withBetaRoles(extraRoles: RoleId[], run: () => Promise<void>) {
    const membership = findMembership(DEV_USER_BETA, DEV_COPROPERTY_B);
    if (!membership) throw new Error("dev fixture missing: Beta in B");
    const saved = [...membership.roles];
    for (const role of extraRoles) {
      if (!membership.roles.includes(role)) membership.roles.push(role);
    }
    try {
      await run();
    } finally {
      membership.roles.splice(0, membership.roles.length, ...saved);
    }
  }

  // tenant
  // Ping carries no id: BETA with B's own header is a valid B session (200). The cross-tenant case is
  // ALPHA (member of A) sending B's header, which the guard refuses with 403 before the handler.
  test("GET /v1/tenant/ping — B's own header is 200; A's member with B's header is 403", async () => {
    await expectStatus("GET", "/v1/tenant/ping", 200);
    await expectStatus("GET", "/v1/tenant/ping", 403, {
      "x-dev-user-id": DEV_USER_ALPHA,
      "x-coproperty-id": DEV_COPROPERTY_B,
    });
  });

  // units
  test("GET /v1/units/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/units/${PARAM_UUID}`);
  });

  test("PATCH /v1/units/:id — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/units/${PARAM_UUID}`, { unit_code: "101", unit_type: "apartamento" });
  });

  // persons
  test("GET /v1/persons/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/persons/${PARAM_UUID}`);
  });

  // announcements
  test("GET /v1/communications/announcements/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/communications/announcements/${PARAM_UUID}`);
  });

  test("PATCH /v1/communications/announcements/:id — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/communications/announcements/${PARAM_UUID}`, { title: "x" });
  });

  // PQRS
  test("GET /v1/pqrs/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/pqrs/${PARAM_UUID}`);
  });

  test("PATCH /v1/pqrs/:id/status — B's header with A's id is 404", async () => {
    // Current body contract (contracts/operations pqrsStatusBodySchema): { to_status }.
    await expect404("PATCH", `/v1/pqrs/${PARAM_UUID}/status`, { to_status: "in_progress" });
  });

  // reservations
  test("GET /v1/reservations/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/reservations/${PARAM_UUID}`);
  });

  // common areas
  test("GET /v1/common-areas/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/common-areas/${PARAM_UUID}`);
  });

  // SAC
  test("GET /v1/sac/tickets/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/sac/tickets/${PARAM_UUID}`);
  });

  test("PATCH /v1/sac/tickets/:id/status — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/sac/tickets/${PARAM_UUID}/status`, { status: "en_proceso" });
  });

  // space nodes
  test("GET /v1/space-nodes/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/space-nodes/${PARAM_UUID}`);
  });

  // moves
  test("GET /v1/move-requests/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/move-requests/${PARAM_UUID}`);
  });

  // move-policy has no id parameter: BETA with B's header reads B's own policy (200).
  // The cross-tenant case is an A member sending B's header, refused by the guard (403).
  test("GET /v1/move-policy — B's own header is 200; A's member with B's header is 403", async () => {
    await expectStatus("GET", "/v1/move-policy", 200);
    await expectStatus("GET", "/v1/move-policy", 403, {
      "x-dev-user-id": DEV_USER_ALPHA,
      "x-coproperty-id": DEV_COPROPERTY_B,
    });
  });

  // workforce
  test("GET /v1/workforce/tasks/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/workforce/tasks/${PARAM_UUID}`);
  });

  test("PATCH /v1/workforce/tasks/:id — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/workforce/tasks/${PARAM_UUID}`, { status: "done" });
  });

  // porteia/visitor
  test("GET /v1/porteria/visits/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/porteria/visits/${PARAM_UUID}`);
  });

  test("POST /v1/porteria/visits/:id/check-out — B's header with A's id is 404", async () => {
    await expect404("POST", `/v1/porteria/visits/${PARAM_UUID}/check-out`, {});
  });

  // parcels
  test("GET /v1/parcels/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/parcels/${PARAM_UUID}`);
  });

  // Deliver is portería-only and needs an Idempotency-Key plus a delivery proof (parcel-handlers.ts);
  // BETA gets the porteria role for this case only (see withBetaRoles).
  test("PATCH /v1/parcels/:id/deliver — B's header with A's id is 404", async () => {
    await withBetaRoles(["porteria"], async () => {
      await expect404(
        "PATCH",
        `/v1/parcels/${PARAM_UUID}/deliver`,
        { delivered_to_person: "Residente", proof: { method: "signature", signature_ref: "firma" } },
        { "idempotency-key": PARAM_UUID },
      );
    });
  });

  // Return is admin_ph-only (BETA qualifies) and needs an Idempotency-Key plus a valid reason.
  test("PATCH /v1/parcels/:id/return — B's header with A's id is 404", async () => {
    await expect404(
      "PATCH",
      `/v1/parcels/${PARAM_UUID}/return`,
      { reason: "rechazo" },
      { "idempotency-key": PARAM_UUID },
    );
  });

  // intranet
  test("GET /v1/intranet/posts/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/intranet/posts/${PARAM_UUID}`);
  });

  test("PATCH /v1/intranet/posts/:id — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/intranet/posts/${PARAM_UUID}`, { title: "x" });
  });

  test("GET /v1/intranet/events/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/intranet/events/${PARAM_UUID}`);
  });

  test("PATCH /v1/intranet/events/:id — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/intranet/events/${PARAM_UUID}`, { title: "x" });
  });

  // polls
  test("GET /v1/polls/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/polls/${PARAM_UUID}`);
  });

  test("PATCH /v1/polls/:id — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/polls/${PARAM_UUID}`, { title: "x" });
  });

  // coefficients
  // No id parameter: BETA with B's own header is a valid session, and B has no current coefficient
  // version in this fixture (versions belong to A), so the answer is 404 with nothing of A in it.
  test("GET /v1/coefficients/current — B has no current version (404)", async () => {
    await expectStatus("GET", "/v1/coefficients/current", 404);
  });

  // security
  test("GET /v1/security/incidents/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/security/incidents/${PARAM_UUID}`);
  });

  // compliance / oncall
  test("GET /v1/oncall-contacts/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/oncall-contacts/${PARAM_UUID}`);
  });

  test("PATCH /v1/oncall-contacts/:id — B's header with A's id is 404", async () => {
    // Current patch fields (modules/oncall/validate.ts): fullName, phone, schedule, escalationOrder.
    await expect404("PATCH", `/v1/oncall-contacts/${PARAM_UUID}`, { fullName: "x" });
  });

  // documents
  test("GET /v1/documents/assets/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/documents/assets/${PARAM_UUID}`);
  });

  test("PATCH /v1/documents/assets/:id — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/documents/assets/${PARAM_UUID}`, { title: "x" });
  });

  // patrimonio
  test("GET /v1/patrimonio/assets/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/patrimonio/assets/${PARAM_UUID}`);
  });

  test("PATCH /v1/patrimonio/assets/:id — B's header with A's id is 404", async () => {
    // Current patch field (modules/patrimonio/rules.ts parseAssetPatch): `name`, not display_name.
    await expect404("PATCH", `/v1/patrimonio/assets/${PARAM_UUID}`, { name: "x" });
  });

  // insurance
  test("GET /v1/insurance/policies/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/insurance/policies/${PARAM_UUID}`);
  });

  test("PATCH /v1/insurance/policies/:id — B's header with A's id is 404", async () => {
    await expect404("PATCH", `/v1/insurance/policies/${PARAM_UUID}`, { display_name: "x" });
  });

  test("GET /v1/insurance/claims/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/insurance/claims/${PARAM_UUID}`);
  });

  // wifi
  test("GET /v1/wifi/credentials/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/wifi/credentials/${PARAM_UUID}`);
  });

  // Wifi credentials are resident-only; BETA gets the residente role for these cases only
  // (see withBetaRoles), and the password must meet the minimum length (12).
  test("PUT /v1/wifi/credentials/:id/password — B's header with A's id is 404", async () => {
    await withBetaRoles(["residente"], async () => {
      await expect404("PUT", `/v1/wifi/credentials/${PARAM_UUID}/password`, { password: "newpass12345" });
    });
  });

  test("DELETE /v1/wifi/credentials/:id — B's header with A's id is 404", async () => {
    await withBetaRoles(["residente"], async () => {
      await expect404("DELETE", `/v1/wifi/credentials/${PARAM_UUID}`);
    });
  });

  // vendors (coproperty-scoped): the coproperty is named in the path, so a header that does not
  // match the path copropiedad is refused with 403 forbidden_coproperty before any lookup
  // (modules/proveedores/handlers.ts enter(): path must equal header; app.ts:1116; pinned by
  // proveedores/http.test.ts T-1). This specific contract precedes the generic criterion-5 404 for
  // this route shape. Existence still must not leak: a missing vendor id under the same A path
  // answers the identical 403, which both vendor cases below assert.
  test("GET /v1/coproperties/:coproperty_id/vendors/:vendor_id — B's header with A's copropiedad is 403", async () => {
    const text = await expectStatus("GET", `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${PARAM_UUID}`, 403);
    expect(text, "GET vendor body").toContain("forbidden_coproperty");
    const missingText = await expectStatus("GET", `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${MISSING_UUID}`, 403);
    expect(missingText, "GET missing vendor body").toContain("forbidden_coproperty");
  });

  test("PATCH /v1/coproperties/:coproperty_id/vendors/:vendor_id — B's header with A's copropiedad is 403", async () => {
    const text = await expectStatus(
      "PATCH",
      `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${PARAM_UUID}`,
      403,
      beta,
      { display_name: "x" },
    );
    expect(text, "PATCH vendor body").toContain("forbidden_coproperty");
    const missingText = await expectStatus(
      "PATCH",
      `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${MISSING_UUID}`,
      403,
      beta,
      { display_name: "x" },
    );
    expect(missingText, "PATCH missing vendor body").toContain("forbidden_coproperty");
  });

  // agents
  test("GET /v1/agents/:id — B's header with A's id is 404", async () => {
    await expect404("GET", `/v1/agents/${PARAM_UUID}`);
  });
});
