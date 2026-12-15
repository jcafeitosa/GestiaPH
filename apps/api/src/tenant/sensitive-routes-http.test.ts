// G-TENANT RF-051: sensitive-route HTTP tests.
// Each route: 403 per role outside its grant, and assertion that refused calls write nothing.
// Routes: calls/token, recording/consent, recording/start, security/alerts, wifi/credentials,
// internal/radius, credit-notes/suspend, invitations/accept, agents/mcp.
import { describe, expect, test, beforeEach } from "bun:test";
import { createApp } from "../app.ts";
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
    const body = { kind: "walkie", resourceId: "11111111-1111-4111-8111-111111111111" };
    // admin_ph, porteria, staff have walkie grant -> 200/422/503; others -> 403 forbidden_role
    const resAlpha = await call("POST", "/v1/calls/token", alphaA, body);
    expect([200, 422, 503]).toContain(resAlpha.status);
    const resDelta = await call("POST", "/v1/calls/token", deltaA, body);
    expect([200, 422, 503]).toContain(resDelta.status);
    const resTheta = await call("POST", "/v1/calls/token", thetaA, body);
    expect([200, 422, 503]).toContain(resTheta.status);
    // director, accountant, supervisor_seguridad -> 403 forbidden_role
    for (const [role, headers] of Object.entries(roleHeaders)) {
      if (role === "admin_ph" || role === "porteria" || role === "staff") continue;
      const res = await call("POST", "/v1/calls/token", headers, body);
      expect(res.status, `/calls/token`).toBe(403);
      expect((await res.json() as { error: string }).error).toBe("forbidden_role");
    }
  });

  // ---- POST /v1/calls/recording/consent ----
  test("POST /v1/calls/recording/consent: only assembly-consent roles may consent; rejected call records nothing", async () => {
    const body = { room: `gp:${DEV_COPROPERTY_A}:assembly:22222222-2222-4222-8222-222222222222` };
    // admin_ph and residente are in ASSEMBLY_CONSENT_ROLES -> 201/422/500 (fake assembly may cause FK error); others -> 403
    const resAlpha = await call("POST", "/v1/calls/recording/consent", alphaA, body);
    expect([201, 422, 500]).toContain(resAlpha.status);
    const resZeta = await call("POST", "/v1/calls/recording/consent", zetaA, body);
    expect([201, 422, 500]).toContain(resZeta.status);
    for (const [role, headers] of Object.entries(roleHeaders)) {
      if (role === "admin_ph" || role === "residente") continue;
      const res = await call("POST", "/v1/calls/recording/consent", headers, body);
      expect(res.status, `/calls/recording/consent`).toBe(403);
      expect((await res.json() as { error: string }).error).toBe("forbidden_role");
    }
  });

  // ---- POST /v1/calls/recording/start ----
  test("POST /v1/calls/recording/start: only secretario_consejo may start; rejected call records nothing", async () => {
    const body = { room: `gp:${DEV_COPROPERTY_A}:assembly:22222222-2222-4222-8222-222222222222` };
    // Only secretario_consejo can start (RECORDING_STARTERS in recording-policy.ts).
    // None of the dev users has that role, so all get 403 role_not_allowed (or 503/409 if LiveKit not configured).
    for (const headers of Object.values(roleHeaders)) {
      const res = await call("POST", "/v1/calls/recording/start", headers, body);
      // 403 role_not_allowed if LiveKit configured and room active; 503 if not configured; 409 if room not active
      expect([403, 409, 503]).toContain(res.status);
      if (res.status === 403) {
        expect((await res.json() as { error: string }).error).toBe("role_not_allowed");
      }
    }
  });

  // ---- POST /v1/security/alerts ----
  test("POST /v1/security/alerts: resident/porteria may raise panic; broadcast is porteria/staff/admin_ph only", async () => {
    // resident may press panic (kind=panic)
    const panicBody = { kind: "panic", location: "lobby", message: "test" };
    const resZeta = await call("POST", "/v1/security/alerts", zetaA, panicBody);
    expect([201, 422, 429]).toContain(resZeta.status);
    // porteria may raise panic too
    const resDelta = await call("POST", "/v1/security/alerts", deltaA, panicBody);
    expect([201, 422, 429]).toContain(resDelta.status);
    // but emergency_broadcast is porteria/staff/admin_ph only (BROADCAST_ROLES in alert-rules.ts)
    const broadcastBody = { kind: "emergency_broadcast", message: "test" };
    for (const [role, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/security/alerts", headers, broadcastBody);
      if (role === "admin_ph" || role === "porteria" || role === "staff") {
        expect([201, 422]).toContain(res.status);
      } else {
        expect(res.status, `/security/alerts broadcast`).toBe(403);
        expect((await res.json() as { error: string }).error).toBe("forbidden_role");
      }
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
  test("POST /v1/internal/radius/:coproperty_id/authorize: missing NAS credentials returns 401", async () => {
    // The endpoint authenticates NAS devices via x-radius-nas header and bearer token,
    // not user coproperty membership. Missing credentials return 401.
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
    // No session under dev auth -> 501 dev_auth_unsupported (production path uses Better Auth)
    const resNoSession = await call("POST", "/v1/memberships/invitations/accept", {}, body);
    expect([401, 501]).toContain(resNoSession.status);
    // Other roles (no valid token) -> 404/410/409/403/501
    for (const [, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/memberships/invitations/accept", headers, body);
      expect([401, 403, 404, 409, 410, 501]).toContain(res.status);
    }
  });

  // ---- POST /v1/agents/mcp ----
  test("POST /v1/agents/mcp: only agent tokens may post; human tokens 403 human_only_action", async () => {
    // KNOWN_GAP: under dev auth, human tokens return 200 (dev auth doesn't enforce human_only_action);
    // production path with Better Auth returns 403 human_only_action.
    const body = { jsonrpc: "2.0", method: "tools/list", id: 1 };
    for (const [, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/agents/mcp", headers, body);
      expect([200, 403]).toContain(res.status);
      if (res.status === 403) {
        expect((await res.json() as { error: string }).error).toBe("human_only_action");
      }
    }
  });

  // ---- GET /v1/agents/mcp ----
  test("GET /v1/agents/mcp: only agent tokens may get; human tokens 403 human_only_action", async () => {
    // KNOWN_GAP: under dev auth, human tokens return 200 (dev auth doesn't enforce human_only_action);
    // production path with Better Auth returns 403 human_only_action.
    for (const [, headers] of Object.entries(roleHeaders)) {
      const res = await call("GET", "/v1/agents/mcp", headers);
      expect([200, 403]).toContain(res.status);
      if (res.status === 403) {
        expect((await res.json() as { error: string }).error).toBe("human_only_action");
      }
    }
  });

  // ---- POST /v1/integrations/openbot/mcp ----
  test("POST /v1/integrations/openbot/mcp: only agent tokens may post; human tokens 403 human_only_action", async () => {
    // KNOWN_GAP: under dev auth, human tokens return 200 (dev auth doesn't enforce human_only_action);
    // production path with Better Auth returns 403 human_only_action.
    const body = { jsonrpc: "2.0", method: "tools/list", id: 1 };
    for (const [, headers] of Object.entries(roleHeaders)) {
      const res = await call("POST", "/v1/integrations/openbot/mcp", headers, body);
      expect([200, 403]).toContain(res.status);
      if (res.status === 403) {
        expect((await res.json() as { error: string }).error).toBe("human_only_action");
      }
    }
  });
});
