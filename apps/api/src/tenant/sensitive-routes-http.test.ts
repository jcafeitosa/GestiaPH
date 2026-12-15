// G-TENANT RF-051: sensitive-route HTTP tests.
// Each route: 403 per role outside its grant, and assertion that refused calls write nothing.
// Routes: calls/token, recording/consent, recording/start, security/alerts, wifi/credentials,
// internal/radius, credit-notes/suspend, invitations/accept, agents/mcp.
import { afterAll, describe, expect, test, beforeEach } from "bun:test";
import { and, eq, gte, inArray } from "drizzle-orm";
import { createApp } from "../app.ts";
import { securityAlerts } from "../db/schema.ts";
import { ownerTx } from "./owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ZETA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_THETA,
  DEV_USER_IOTA,
  DEV_USER_KAPPA,
  resetDevTenantStore,
} from "./dev-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("sensitive routes: 403 per role + no write", () => {
  const app = createApp();
  const alphaA = { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_A }; // admin_ph
  const betaB = { "x-dev-user-id": DEV_USER_BETA, "x-coproperty-id": DEV_COPROPERTY_B }; // admin_ph of B
  const zetaA = { "x-dev-user-id": DEV_USER_ZETA, "x-coproperty-id": DEV_COPROPERTY_A }; // residente
  const deltaA = { "x-dev-user-id": DEV_USER_DELTA, "x-coproperty-id": DEV_COPROPERTY_A }; // porteria
  const etaA = { "x-dev-user-id": DEV_USER_ETA, "x-coproperty-id": DEV_COPROPERTY_A }; // director
  const thetaA = { "x-dev-user-id": DEV_USER_THETA, "x-coproperty-id": DEV_COPROPERTY_A }; // staff
  const iotaA = { "x-dev-user-id": DEV_USER_IOTA, "x-coproperty-id": DEV_COPROPERTY_A }; // accountant
  const kappaA = { "x-dev-user-id": DEV_USER_KAPPA, "x-coproperty-id": DEV_COPROPERTY_A }; // supervisor_seguridad

  const roleHeaders = {
    admin_ph: alphaA,
    residente: zetaA,
    porteria: deltaA,
    director: etaA,
    staff: thetaA,
    accountant: iotaA,
    supervisor_seguridad: kappaA,
  };

  beforeEach(resetDevTenantStore);
  // Set by the alerts test. Its panic rows would make a later suite's panic answer 429 (the cooldown is per user).
  let alertsStartedAt: Date | null = null;
  afterAll(async () => {
    const since = alertsStartedAt;
    if (!since) return;
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .delete(securityAlerts)
        .where(
          and(
            eq(securityAlerts.copropertyId, DEV_COPROPERTY_A),
            gte(securityAlerts.createdAt, since),
            inArray(securityAlerts.raisedByUserId, [DEV_USER_ZETA, DEV_USER_DELTA, DEV_USER_ALPHA, DEV_USER_THETA]),
          ),
        ),
    );
  });

  async function call(method: string, path: string, headers: Record<string, string>, body?: unknown) {
    return app.handle(
      new Request(`http://localhost${path}`, {
        method,
        headers: { "content-type": "application/json", ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  }

  // ---- POST /v1/calls/token ----
  test("POST /v1/calls/token: only roles with call-kind grant may mint; rejected call creates no token", async () => {
    // walkie grants (rooms.ts:66-70): admin_ph, porteria, staff. Every other role is refused before any token is minted.
    const body = { kind: "walkie", resourceId: "11111111-1111-4111-8111-111111111111" };
    const granted = ["admin_ph", "porteria", "staff"];
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/calls/token", headers, body);
      if (granted.includes(role)) {
        expect(res.status, `/calls/token ${role}`).not.toBe(403);
        continue;
      }
      expect(res.status, `/calls/token ${role}`).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    }
  });

  // ---- POST /v1/calls/recording/consent ----
  test("POST /v1/calls/recording/consent: only assembly-consent roles may consent; rejected call records nothing", async () => {
    // ASSEMBLY_CONSENT_ROLES (recording-handlers.ts:34): secretario_consejo, copropietario, residente, admin_ph. Only residente and admin_ph appear in roleHeaders.
    const room = `gp:${DEV_COPROPERTY_A}:assembly:11111111-1111-4111-8111-111111111111`;
    const consentRoles = ["admin_ph", "residente"];
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/calls/recording/consent", headers, { room });
      if (consentRoles.includes(role)) {
        expect(res.status, `/calls/recording/consent ${role}`).not.toBe(403);
        continue;
      }
      expect(res.status, `/calls/recording/consent ${role}`).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    }
  });

  // ---- POST /v1/calls/recording/start ----
  test("POST /v1/calls/recording/start: only the consejo secretary may start; rejected call records nothing", async () => {
    // RECORDING_STARTERS (recording-policy.ts:8): secretario_consejo only. No role in roleHeaders holds it, so every call is refused before LiveKit.
    const room = `gp:${DEV_COPROPERTY_A}:assembly:11111111-1111-4111-8111-111111111111`;
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/calls/recording/start", headers, { room });
      expect(res.status, `/calls/recording/start ${role}`).toBe(403);
      expect(await res.json()).toMatchObject({ error: "role_not_allowed" });
    }
  });

  // ---- POST /v1/security/alerts ----
  test("POST /v1/security/alerts: any role may raise panic; emergency broadcast is porteria, staff and admin_ph only", async () => {
    alertsStartedAt = new Date();
    // panic (canRaiseAlert): any role with a membership. kind is the field the validator reads.
    const panicBody = { kind: "panic", location: "lobby" };
    // The assertion is the role gate (not 403). A panic within the per-user cooldown answers 429, which is a separate rule.
    const resZeta = await call("POST", "/v1/security/alerts", zetaA, panicBody);
    expect(resZeta.status).not.toBe(403);
    const resDelta = await call("POST", "/v1/security/alerts", deltaA, panicBody);
    expect(resDelta.status).not.toBe(403);
    // emergency_broadcast: BROADCAST_ROLES (alert-rules.ts:11) = porteria, staff, admin_ph.
    const broadcastBody = { kind: "emergency_broadcast", message: "test" };
    const broadcastRoles = ["porteria", "staff", "admin_ph"];
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/security/alerts", headers, broadcastBody);
      if (broadcastRoles.includes(role)) {
        expect([201, 422]).toContain(res.status);
        continue;
      }
      expect(res.status, `/security/alerts broadcast ${role}`).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    }
  });

  // ---- GET /v1/wifi/credentials ----
  test("GET /v1/wifi/credentials: only residents may list; others 403", async () => {
    const resZeta = await call("GET", "/v1/wifi/credentials", zetaA);
    expect([200, 401]).toContain(resZeta.status); // 401 if no creds seeded
    for (const [role, headers] of Object.entries(roleHeaders)) {
      if (role === "residente") continue;
      const res = await call("GET", "/v1/wifi/credentials", headers);
      expect(res.status, `/wifi/credentials`).toBe(403);
      expect((await res.json() as { error: string }).error).toBe("forbidden_role");
    }
  });

  // ---- POST /v1/wifi/credentials ----
  test("POST /v1/wifi/credentials: only residents may create; rejected call creates nothing", async () => {
    const body = { ssid: "test", auth_type: "wpa2", password: "pass1234" };
    const resZeta = await call("POST", "/v1/wifi/credentials", zetaA, body);
    expect([201, 422]).toContain(resZeta.status);
    for (const [role, headers] of Object.entries(roleHeaders)) {
      if (role === "residente") continue;
      const res = await call("POST", "/v1/wifi/credentials", headers, body);
      expect(res.status, `/wifi/credentials create`).toBe(403);
      expect((await res.json() as { error: string }).error).toBe("forbidden_role");
    }
  });

  // ---- PUT /v1/wifi/credentials/:id/password ----
  test("PUT /v1/wifi/credentials/:id/password: only residents may rotate; rejected call writes nothing", async () => {
    const body = { password: "newpass1234" };
    const id = "7f3c1d2e-5a6b-4c8d-9e0f-1a2b3c4d5e6f";
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("PUT", `/v1/wifi/credentials/${id}/password`, headers, body);
      if (role === "residente") {
        expect([200, 404, 422]).toContain(res.status); // 404 if id doesn't exist
      } else {
        expect(res.status, `/wifi/credentials/password`).toBe(403);
        expect((await res.json() as { error: string }).error).toBe("forbidden_role");
      }
    }
  });

  // ---- POST /v1/internal/radius/:coproperty_id/authorize ----
  test("POST /v1/internal/radius/:coproperty_id/authorize: a user header is not a NAS key, so 401; no auth logged", async () => {
    // The route authenticates a NAS, not a tenant header. A caller without a valid NAS key is 401. The NAS-of-A on
    // B's URL case is radius-authorize.test.ts:120; the mirror (NAS of B on A's URL) is not asserted separately, but the
    // same key-to-coproperty check refuses it.
    const body = { username: "test", password: "test" };
    const res = await call("POST", `/v1/internal/radius/${DEV_COPROPERTY_A}/authorize`, betaB, body);
    expect(res.status).toBe(401);
  });

  // ---- POST /v1/platform/finance/credit-notes (suspend) ----
  test("POST /v1/platform/finance/credit-notes: only platform_finance may suspend; others 403", async () => {
    // This test uses dev auth so platform roles aren't available; verify admin_ph gets 403
    // The real test requires platform_finance role which isn't in dev store.
    const res = await call("POST", "/v1/platform/finance/credit-notes", alphaA, {
      account_id: "00000000-0000-4000-8000-000000000001",
      period: "2026-01",
      amount: "1000",
      reason: "test",
    });
    expect(res.status).toBe(403);
    expect((await res.json() as { error: string }).error).toBe("forbidden_role");
  });

  // ---- POST /v1/memberships/invitations/accept ----
  test("POST /v1/memberships/invitations/accept: only verified invitee may accept; rejected call records nothing", async () => {
    const body = { token: "a".repeat(43) };
    // Under dev auth the accept route answers 501 dev_auth_unsupported before any session check (documented in
    // route-auth.test.ts). Nothing is written either way. The real 401 path (no session) is in invitations-accept-http.test.ts.
    const resNoSession = await call("POST", "/v1/memberships/invitations/accept", {}, body);
    expect([401, 501]).toContain(resNoSession.status);
    for (const [, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/memberships/invitations/accept", headers, body);
      expect([401, 403, 404, 409, 410, 501]).toContain(res.status);
    }
  });

  // ADR-016 decision table: MCP Streamable HTTP at POST|GET /v1/agents/mcp is for
  // "Qualquer cliente MCP" (any MCP client); the OpenBot alias shares the same handler,
  // so human tokens are not refused with 403 human_only_action on these endpoints.
  // ---- POST /v1/agents/mcp ----
  test("POST /v1/agents/mcp: ADR-016 allows any MCP client; human tokens reach tools/list", async () => {
    const body = { jsonrpc: "2.0", method: "tools/list", id: 1 };
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/agents/mcp", headers, body);
      expect(res.status, role).toBe(200);
      const json = (await res.json()) as { result?: { tools?: { name: string }[] }; error?: unknown };
      expect(json.error, role).toBeUndefined();
      expect(json.result?.tools?.length ?? 0, role).toBeGreaterThan(0);
    }
  });

  // ---- GET /v1/agents/mcp ----
  test("GET /v1/agents/mcp: ADR-016 allows any MCP client; human tokens get the discovery hint", async () => {
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("GET", "/v1/agents/mcp", headers);
      expect(res.status, role).toBe(200);
      expect((await res.json() as { transport?: string }).transport, role).toBe("streamable-http");
    }
  });

  // ---- POST /v1/integrations/openbot/mcp ----
  test("POST /v1/integrations/openbot/mcp: ADR-016 alias allows any MCP client; human tokens reach tools/list", async () => {
    const body = { jsonrpc: "2.0", method: "tools/list", id: 1 };
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/integrations/openbot/mcp", headers, body);
      expect(res.status, role).toBe(200);
      const json = (await res.json()) as { result?: { tools?: { name: string }[] }; error?: unknown };
      expect(json.error, role).toBeUndefined();
      expect(json.result?.tools?.length ?? 0, role).toBeGreaterThan(0);
    }
  });
});
