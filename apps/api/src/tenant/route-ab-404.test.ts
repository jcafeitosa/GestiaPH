// G-TENANT criterion 5: route-level A→B existence matrix.
// For every tenant-scoped /v1/<module>/:id route, a member of coproperty B requesting an id that
// belongs to coproperty A must get the same status as the same request for a non-existent id.
// Existence must not leak. Role-gated routes answer the same status for any id, so the test
// compares instead of hardcoding 404.
import { describe, expect, test, beforeEach } from "bun:test";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_BETA,
  resetDevTenantStore,
} from "./dev-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("route A→B: B's header with A's id matches a non-existent id", () => {
  const app = createApp();
  const PARAM_UUID = "7f3c1d2e-5a6b-4c8d-9e0f-1a2b3c4d5e6f";
  const beta = { "x-dev-user-id": DEV_USER_BETA, "x-coproperty-id": DEV_COPROPERTY_B };

  beforeEach(resetDevTenantStore);

  const MISSING_UUID = "11111111-1111-4111-8111-111111111111";

  // Same request for A's id and for a missing id must answer the same status, and the A-id body
  // must not carry tenant-A data (RLS absorption).
  async function expectSameAsMissing(method: string, path: string, body?: unknown) {
    const init = {
      method,
      headers: { "content-type": "application/json", ...beta },
      body: body === undefined ? undefined : JSON.stringify(body),
    };
    const res = await app.handle(new Request(`http://localhost${path}`, init));
    const missing = await app.handle(
      new Request(`http://localhost${path.replace(PARAM_UUID, MISSING_UUID)}`, init),
    );
    expect(res.status, `${method} ${path}`).toBe(missing.status);
    const text = await res.text();
    expect(text, `${method} ${path} body`).not.toContain("coproperty");
  }

  // units
  test("GET /v1/units/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/units/${PARAM_UUID}`);
  });

  test("PATCH /v1/units/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/units/${PARAM_UUID}`, { unit_code: "101", unit_type: "apartamento" });
  });

  // persons
  test("GET /v1/persons/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/persons/${PARAM_UUID}`);
  });

  // announcements
  test("GET /v1/communications/announcements/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/communications/announcements/${PARAM_UUID}`);
  });

  test("PATCH /v1/communications/announcements/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/communications/announcements/${PARAM_UUID}`, { title: "x" });
  });

  // PQRS
  test("GET /v1/pqrs/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/pqrs/${PARAM_UUID}`);
  });

  test("PATCH /v1/pqrs/:id/status — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/pqrs/${PARAM_UUID}/status`, { status: "en_proceso" });
  });

  // reservations
  test("GET /v1/reservations/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/reservations/${PARAM_UUID}`);
  });

  // common areas
  test("GET /v1/common-areas/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/common-areas/${PARAM_UUID}`);
  });

  // SAC
  test("GET /v1/sac/tickets/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/sac/tickets/${PARAM_UUID}`);
  });

  test("PATCH /v1/sac/tickets/:id/status — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/sac/tickets/${PARAM_UUID}/status`, { status: "en_proceso" });
  });

  // space nodes
  test("GET /v1/space-nodes/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/space-nodes/${PARAM_UUID}`);
  });

  // moves
  test("GET /v1/move-requests/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/move-requests/${PARAM_UUID}`);
  });

  // workforce
  test("GET /v1/workforce/tasks/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/workforce/tasks/${PARAM_UUID}`);
  });

  test("PATCH /v1/workforce/tasks/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/workforce/tasks/${PARAM_UUID}`, { status: "done" });
  });

  // porteia/visitor
  test("GET /v1/porteria/visits/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/porteria/visits/${PARAM_UUID}`);
  });

  test("POST /v1/porteria/visits/:id/check-out — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("POST", `/v1/porteria/visits/${PARAM_UUID}/check-out`, {});
  });

  // parcels
  test("GET /v1/parcels/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/parcels/${PARAM_UUID}`);
  });

  test("PATCH /v1/parcels/:id/deliver — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/parcels/${PARAM_UUID}/deliver`, {});
  });

  test("PATCH /v1/parcels/:id/return — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/parcels/${PARAM_UUID}/return`, {});
  });

  // intranet
  test("GET /v1/intranet/posts/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/intranet/posts/${PARAM_UUID}`);
  });

  test("PATCH /v1/intranet/posts/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/intranet/posts/${PARAM_UUID}`, { title: "x" });
  });

  test("GET /v1/intranet/events/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/intranet/events/${PARAM_UUID}`);
  });

  test("PATCH /v1/intranet/events/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/intranet/events/${PARAM_UUID}`, { title: "x" });
  });

  // polls
  test("GET /v1/polls/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/polls/${PARAM_UUID}`);
  });

  test("PATCH /v1/polls/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/polls/${PARAM_UUID}`, { title: "x" });
  });

  // coefficients
  test("GET /v1/coefficients/current — B's header is 403 (tenant list, no param)", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/coefficients/current", { method: "GET", headers: beta }),
    );
    expect(res.status).toBe(403);
  });

  // security
  test("GET /v1/security/incidents/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/security/incidents/${PARAM_UUID}`);
  });

  // compliance / oncall
  test("GET /v1/oncall-contacts/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/oncall-contacts/${PARAM_UUID}`);
  });

  test("PATCH /v1/oncall-contacts/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/oncall-contacts/${PARAM_UUID}`, { name: "x" });
  });

  // documents
  test("GET /v1/documents/assets/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/documents/assets/${PARAM_UUID}`);
  });

  test("PATCH /v1/documents/assets/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/documents/assets/${PARAM_UUID}`, { title: "x" });
  });

  // patrimonio
  test("GET /v1/patrimonio/assets/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/patrimonio/assets/${PARAM_UUID}`);
  });

  test("PATCH /v1/patrimonio/assets/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/patrimonio/assets/${PARAM_UUID}`, { display_name: "x" });
  });

  // insurance
  test("GET /v1/insurance/policies/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/insurance/policies/${PARAM_UUID}`);
  });

  test("PATCH /v1/insurance/policies/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/insurance/policies/${PARAM_UUID}`, { display_name: "x" });
  });

  test("GET /v1/insurance/claims/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/insurance/claims/${PARAM_UUID}`);
  });

  // wifi
  test("GET /v1/wifi/credentials/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/wifi/credentials/${PARAM_UUID}`);
  });

  test("PUT /v1/wifi/credentials/:id/password — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PUT", `/v1/wifi/credentials/${PARAM_UUID}/password`, { password: "x" });
  });

  test("DELETE /v1/wifi/credentials/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("DELETE", `/v1/wifi/credentials/${PARAM_UUID}`, {});
  });

  // vendors (coproperty-scoped)
  test("GET /v1/coproperties/:coproperty_id/vendors/:vendor_id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${PARAM_UUID}`);
  });

  test("PATCH /v1/coproperties/:coproperty_id/vendors/:vendor_id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("PATCH", `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${PARAM_UUID}`, { display_name: "x" });
  });

  // agents
  test("GET /v1/agents/:id — B's header with A's id matches a non-existent id", async () => {
    await expectSameAsMissing("GET", `/v1/agents/${PARAM_UUID}`);
  });
});
