// Contract conformance for the session, memberships, invitations, agents, OpenBot, Wompi and public vendor-bid routes.
// Each success path (or the only non-error answer the handler can give today) is parsed with the response schema
// from @gestiaph/contracts; each write route gets a body fixture that parses and one invalid body that answers 4xx.
// Dev auth (x-dev-user-id, set by test/preload.ts) drives the tenant routes. GET /v1/me reads the Better Auth session,
// so its test replaces auth.api.getSession for this file only and restores it afterwards.
// Invitations under dev auth answer 501 dev_auth_unsupported before any body check; the real invitation path is in
// tenant/invitations.test.ts and tenant/invitations-accept-http.test.ts. Wompi config is read at app load, so the
// Wompi success paths call the handlers with an explicit config (see payments/wompi-routes.test.ts); the app-level
// test checks the unconfigured 503. Gated on TEST_DATABASE_URL (memberships read Postgres for platform roles).
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../app.ts";
import { auth } from "../auth/auth.ts";
import {
  activeCopropertyResponseSchema,
  invitationAcceptedSchema,
  invitationCreatedSchema,
  meSchema,
  membershipsListSchema,
  tenantPingSchema,
} from "@gestiaph/contracts/session";
import {
  activeCopropertyBodySchema,
  acceptInvitationBodySchema,
  createInvitationBodySchema,
} from "@gestiaph/contracts/tenant";
import {
  agentCardSchema,
  mcpClientMetadataSchema,
  mcpGetHintSchema,
  mcpJsonRpcBodySchema,
  mcpJsonRpcResponseSchema,
  oauthNotReadySchema,
  protectedResourceMetadataSchema,
  toolInvokeBodySchema,
  toolInvokeResponseSchema,
  wompiCheckoutSignatureBodySchema,
  wompiMerchantConfigSchema,
  wompiWebhookBodySchema,
  wompiWebhookResponseSchema,
} from "@gestiaph/contracts/agents";
import { handleWompiCheckoutSignature, handleWompiMerchantConfig, handleWompiWebhook } from "../payments/wompi-routes.ts";
import { resetOperationsFixtures } from "../modules/operations/fixture-store.ts";
import type { WompiConfig } from "../wompi/config.ts";
import { wompiEventChecksum } from "../wompi/webhook.ts";
import type { WompiEventStore } from "../payments/wompi-events.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ZETA,
} from "./dev-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

type Opts = {
  user?: string;
  copro?: string;
  method?: string;
  body?: unknown;
  raw?: string;
  headers?: Record<string, string>;
};

describe.skipIf(!enabled)("session, agents, payments and public contract conformance", () => {
  const app = createApp();
  const A = DEV_COPROPERTY_A;
  const originalGetSession = auth.api.getSession;

  function call(path: string, opts: Opts = {}): Promise<Response> {
    const headers = new Headers(opts.headers);
    if (opts.user) headers.set("x-dev-user-id", opts.user);
    if (opts.copro) headers.set("x-coproperty-id", opts.copro);
    const body = opts.raw ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined);
    if (body !== undefined) headers.set("content-type", "application/json");
    const method = opts.method ?? (body !== undefined ? "POST" : "GET");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method, headers, body })));
  }

  // Better Auth session stub for GET /v1/me: the x-test-session header carries the user id.
  beforeAll(() => {
    (auth.api as { getSession: unknown }).getSession = async ({ headers }: { headers: Headers }) => {
      const id = headers.get("x-test-session");
      if (!id) return null;
      return {
        user: { id, email: `${id}@test.local`, name: "Contract test", emailVerified: true },
        session: { id: "test-session" },
      };
    };
  });

  afterAll(() => {
    (auth.api as { getSession: unknown }).getSession = originalGetSession;
  });

  describe("GET /v1/me", () => {
    test("200 with the Better Auth user", async () => {
      const res = await call("/v1/me", { headers: { "x-test-session": DEV_USER_ALPHA } });
      expect(res.status).toBe(200);
      const body = meSchema.parse(await res.json());
      expect(body.id).toBe(DEV_USER_ALPHA);
    });

    test("no session answers 401", async () => {
      const res = await call("/v1/me");
      expect(res.status).toBe(401);
    });
  });

  describe("GET /v1/session/memberships", () => {
    test("200 lists the caller's memberships (dev store: no coproperty_name)", async () => {
      const res = await call("/v1/session/memberships", { user: DEV_USER_ALPHA });
      expect(res.status).toBe(200);
      const body = membershipsListSchema.parse(await res.json());
      expect(body.memberships).toEqual([
        expect.objectContaining({ coproperty_id: A, roles: ["admin_ph"] }),
      ]);
      expect(body.memberships[0]?.coproperty_name).toBeUndefined();
    });

    test("no dev user answers 401", async () => {
      const res = await call("/v1/session/memberships");
      expect(res.status).toBe(401);
    });
  });

  describe("POST /v1/session/active-coproperty", () => {
    const fixture = { coproperty_id: A };

    test("body fixture parses with the request schema", () => {
      expect(activeCopropertyBodySchema.parse(fixture)).toEqual(fixture);
    });

    test("200 sets the active coproperty", async () => {
      const res = await call("/v1/session/active-coproperty", { user: DEV_USER_ALPHA, body: fixture });
      expect(res.status).toBe(200);
      const body = activeCopropertyResponseSchema.parse(await res.json());
      expect(body.active_coproperty_id).toBe(A);
    });

    test("invalid coproperty_id answers 400", async () => {
      const res = await call("/v1/session/active-coproperty", { user: DEV_USER_ALPHA, body: { coproperty_id: "nope" } });
      expect(res.status).toBe(400);
      expect(activeCopropertyBodySchema.safeParse({ coproperty_id: "nope" }).success).toBe(false);
    });

    test("a non-member coproperty answers 403", async () => {
      const res = await call("/v1/session/active-coproperty", {
        user: DEV_USER_ZETA,
        body: { coproperty_id: DEV_COPROPERTY_B },
      });
      expect(res.status).toBe(403);
    });
  });

  describe("POST /v1/memberships/invitations and /accept (dev auth answers 501)", () => {
    const createFixture = { email: "invitee@test.local", roles: ["residente"] };
    const acceptFixture = { token: "contract-token-0123456789abcdef" };

    test("body fixtures parse with the request schemas", () => {
      expect(createInvitationBodySchema.parse(createFixture)).toEqual({ email: "invitee@test.local", roles: ["residente"] });
      expect(acceptInvitationBodySchema.parse(acceptFixture)).toEqual(acceptFixture);
    });

    test("create answers 501 dev_auth_unsupported under dev auth", async () => {
      const res = await call("/v1/memberships/invitations", { user: DEV_USER_ALPHA, copro: A, body: createFixture });
      expect(res.status).toBe(501);
      expect(await res.json()).toMatchObject({ error: "dev_auth_unsupported" });
      // Shape of the 201 answer, checked against the schema with a representative object.
      expect(
        invitationCreatedSchema.parse({
          id: crypto.randomUUID(),
          email: createFixture.email,
          roles: createFixture.roles,
          expires_at: new Date().toISOString(),
          invitation_token: acceptFixture.token,
        }).roles,
      ).toEqual(["residente"]);
    });

    test("accept answers 501 dev_auth_unsupported under dev auth", async () => {
      const res = await call("/v1/memberships/invitations/accept", { user: DEV_USER_BETA, body: acceptFixture });
      expect(res.status).toBe(501);
      expect(await res.json()).toMatchObject({ error: "dev_auth_unsupported" });
      expect(invitationAcceptedSchema.parse({ coproperty_id: A, roles: ["residente"] }).coproperty_id).toBe(A);
    });

    test("invalid create body is rejected by the schema (the route answers 501 before reading it under dev auth)", () => {
      expect(createInvitationBodySchema.safeParse({ email: "not-an-email", roles: [] }).success).toBe(false);
      expect(createInvitationBodySchema.safeParse({ email: "a@b.co", roles: ["platform_operator"] }).success).toBe(false);
    });

    test("invalid accept body is rejected by the schema", () => {
      expect(acceptInvitationBodySchema.safeParse({ token: "short" }).success).toBe(false);
    });
  });

  describe("GET /v1/tenant/ping", () => {
    test("200 reports the tenant context (dev auth: rls_session values are null)", async () => {
      const res = await call("/v1/tenant/ping", { user: DEV_USER_ALPHA, copro: A });
      expect(res.status).toBe(200);
      const body = tenantPingSchema.parse(await res.json());
      expect(body.coproperty_id).toBe(A);
      expect(body.rls_session.app_coproperty_id).toBeNull();
    });
  });

  describe("MCP JSON-RPC (POST /v1/agents/mcp and /v1/integrations/openbot/mcp)", () => {
    const initialize = {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } },
    };

    test("body fixture parses", () => {
      expect(mcpJsonRpcBodySchema.parse(initialize).method).toBe("initialize");
    });

    for (const path of ["/v1/agents/mcp", "/v1/integrations/openbot/mcp"]) {
      test(`${path}: initialize and tools/list answer 200 JSON-RPC results`, async () => {
        const init = await call(path, { body: initialize });
        expect(init.status).toBe(200);
        const initBody = mcpJsonRpcResponseSchema.parse(await init.json());
        expect(initBody).toMatchObject({ jsonrpc: "2.0", id: 1 });

        const list = await call(path, { body: { jsonrpc: "2.0", id: "list", method: "tools/list" } });
        expect(list.status).toBe(200);
        mcpJsonRpcResponseSchema.parse(await list.json());
      });

      test(`${path}: unknown method answers a JSON-RPC error envelope`, async () => {
        const res = await call(path, { body: { jsonrpc: "2.0", id: 2, method: "nope/nope" } });
        expect(res.status).toBe(200);
        const body = mcpJsonRpcResponseSchema.parse(await res.json());
        expect(body).toMatchObject({ error: { code: -32601 } });
      });

      test(`${path}: a body without method answers 400 invalid_jsonrpc`, async () => {
        const res = await call(path, { body: { jsonrpc: "2.0", id: 3 } });
        expect(res.status).toBe(400);
        expect(mcpJsonRpcBodySchema.safeParse({ jsonrpc: "2.0", id: 3 }).success).toBe(false);
      });
    }

    test("notifications/initialized answers 202 with an empty body (outside the JSON schema)", async () => {
      const res = await call("/v1/agents/mcp", { body: { jsonrpc: "2.0", method: "notifications/initialized" } });
      expect(res.status).toBe(202);
      expect(await res.text()).toBe("");
    });

    test("GET /v1/agents/mcp answers the discovery hint with a dev user and a coproperty", async () => {
      const res = await call("/v1/agents/mcp", {
        user: DEV_USER_ALPHA,
        copro: A,
        headers: { accept: "application/json" },
      });
      expect(res.status).toBe(200);
      expect(mcpGetHintSchema.parse(await res.json()).transport).toBe("streamable-http");
    });

    test("GET /v1/agents/mcp without a session answers 401", async () => {
      const res = await call("/v1/agents/mcp", { headers: { accept: "application/json" } });
      expect(res.status).toBe(401);
    });

    test("GET /v1/integrations/openbot/mcp answers the discovery hint with a dev user", async () => {
      const res = await call("/v1/integrations/openbot/mcp", {
        user: DEV_USER_ALPHA,
        copro: A,
        headers: { accept: "application/json" },
      });
      expect(res.status).toBe(200);
      mcpGetHintSchema.parse(await res.json());
    });
  });

  describe("tool invocation (POST /v1/agents/tool/:toolId and openbot alias)", () => {
    for (const prefix of ["/v1/agents/tool", "/v1/integrations/openbot/tool"]) {
      test(`${prefix}/gestiaph_list_coproperties returns the memberships`, async () => {
        const res = await call(`${prefix}/gestiaph_list_coproperties`, { user: DEV_USER_ALPHA, copro: A, body: {} });
        expect(res.status).toBe(200);
        const body = toolInvokeResponseSchema.parse(await res.json());
        expect(Array.isArray(body)).toBe(true);
      });

      test(`${prefix}/gestiaph_open_portal_pin returns the portal URL`, async () => {
        const fixture = { module: "pqrs" as const };
        expect(toolInvokeBodySchema.parse(fixture)).toEqual(fixture);
        const res = await call(`${prefix}/gestiaph_open_portal_pin`, { user: DEV_USER_ALPHA, copro: A, body: fixture });
        expect(res.status).toBe(200);
        const body = toolInvokeResponseSchema.parse(await res.json());
        expect(body).toMatchObject({ module: "pqrs" });
      });

      test(`${prefix}/gestiaph_open_portal_pin with an unknown module answers 422`, async () => {
        const res = await call(`${prefix}/gestiaph_open_portal_pin`, {
          user: DEV_USER_ALPHA,
          copro: A,
          body: { module: "bogus" },
        });
        expect(res.status).toBe(422);
        expect(toolInvokeBodySchema.safeParse({ module: "bogus" }).success).toBe(false);
      });

      test(`${prefix}/gestiaph_list_pqrs_open lists the seeded open cases for an authorized role`, async () => {
        await resetOperationsFixtures();
        const res = await call(`${prefix}/gestiaph_list_pqrs_open`, { user: DEV_USER_ALPHA, copro: A, body: {} });
        expect(res.status).toBe(200);
        const body = (await res.json()) as { items?: unknown };
        expect(Array.isArray(body.items)).toBe(true);
        const items = body.items as Array<Record<string, unknown>>;
        expect(items.length).toBeGreaterThan(0);
        for (const item of items) {
          expect(Object.keys(item).sort()).toEqual(["created_at", "id", "radicado_number", "status", "type_code"]);
          expect(typeof item.radicado_number).toBe("string");
          expect(item.status === "open" || item.status === "in_progress").toBe(true);
        }
      });

      test(`${prefix}/gestiaph_list_pqrs_open answers 403 forbidden_role for a resident`, async () => {
        const res = await call(`${prefix}/gestiaph_list_pqrs_open`, { user: DEV_USER_ZETA, copro: A, body: {} });
        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({ error: "forbidden_role" });
      });

      test(`${prefix}/<unknown> answers 404`, async () => {
        const res = await call(`${prefix}/gestiaph_nope`, { user: DEV_USER_ALPHA, copro: A, body: {} });
        expect(res.status).toBe(404);
      });
    }
  });

  describe("OAuth stubs (always 501)", () => {
    for (const path of [
      "/v1/agents/oauth/authorize",
      "/v1/agents/oauth/token",
      "/v1/agents/oauth/register",
      "/v1/integrations/openbot/oauth/authorize",
      "/v1/integrations/openbot/oauth/token",
      "/v1/integrations/openbot/oauth/register",
    ]) {
      test(`POST ${path} answers 501 oauth_not_configured`, async () => {
        const res = await call(path, { method: "POST" });
        expect(res.status).toBe(501);
        expect(oauthNotReadySchema.parse(await res.json()).error).toBe("oauth_not_configured");
      });
    }
  });

  describe("well-known metadata (public)", () => {
    test("protected resource metadata", async () => {
      const res = await call("/.well-known/oauth-protected-resource/mcp");
      expect(res.status).toBe(200);
      protectedResourceMetadataSchema.parse(await res.json());
    });

    test("authorization server metadata answers 501 (not configured)", async () => {
      const res = await call("/.well-known/oauth-authorization-server");
      expect(res.status).toBe(501);
      oauthNotReadySchema.parse(await res.json());
    });

    test("MCP client metadata", async () => {
      const res = await call("/.well-known/gestiaph-mcp-client.json");
      expect(res.status).toBe(200);
      mcpClientMetadataSchema.parse(await res.json());
    });

    test("agent card", async () => {
      const res = await call("/.well-known/agent-card.json");
      expect(res.status).toBe(200);
      const card = agentCardSchema.parse(await res.json());
      expect(card.skills.length).toBeGreaterThan(0);
    });
  });

  describe("public vendor bid (M43: the token travels in X-Vendor-Token, never in the path)", () => {
    test("an unknown token at the lookup answers 404 bid_not_found", async () => {
      const res = await call("/v1/public/vendor-bids/lookup", { headers: { "x-vendor-token": "unknown-token", "x-real-ip": "203.0.113.7" } });
      expect(res.status).toBe(404);
      const body = (await res.json()) as { error: string };
      expect(body.error).toBe("bid_not_found");
    });

    test("the old token-in-path shape is not a route", async () => {
      const res = await call("/v1/public/vendor-bids/demo-vendor-bid-token-a");
      expect(res.status).toBe(404);
    });
  });

  describe("Wompi (app level: unconfigured answers 503; success paths use the handlers with an explicit config)", () => {
    test("merchant config answers 503 when Wompi is not configured", async () => {
      const res = await call("/v1/payments/wompi/merchant-config");
      expect(res.status).toBe(503);
    });

    test("merchant config success: parses the acceptance tokens", async () => {
      const config: WompiConfig = {
        environment: "sandbox",
        apiBaseUrl: "https://sandbox.wompi.co/v1",
        publicKey: "pub_contract",
        privateKey: "priv_contract",
        integritySecret: "integrity-contract",
        eventsSecret: "events-contract",
      };
      const realFetch = globalThis.fetch;
      globalThis.fetch = (async () =>
        Response.json({
          data: {
            presigned_acceptance: { acceptance_token: "acc-token" },
            presigned_personal_data_auth: { acceptance_token: "pers-token" },
          },
        })) as unknown as typeof fetch;
      try {
        const res = await handleWompiMerchantConfig(config);
        expect(res.status).toBe(200);
        const body = wompiMerchantConfigSchema.parse(await res.json());
        expect(body.acceptance.acceptanceToken).toBe("acc-token");
      } finally {
        globalThis.fetch = realFetch;
      }
    });

    const checkoutFixture = { reference: "contract-ref-1", amountInCents: 150000, currency: "COP" };
    const config: WompiConfig = {
      environment: "sandbox",
      apiBaseUrl: "https://sandbox.wompi.co/v1",
      publicKey: "pub_contract",
      privateKey: "priv_contract",
      integritySecret: "integrity-contract",
      eventsSecret: "events-contract",
    };

    test("checkout-signature: fixture parses; without a session it answers 401 and reads no intent", async () => {
      expect(wompiCheckoutSignatureBodySchema.parse(checkoutFixture).currency).toBe("COP");
      const res = await handleWompiCheckoutSignature(
        new Request("http://localhost/v1/payments/wompi/checkout-signature", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(checkoutFixture),
        }),
        config,
      );
      expect(res.status).toBe(401);
    });

    test("checkout-signature: a non-COP currency answers 400 and fails the schema", async () => {
      const bad = { ...checkoutFixture, currency: "USD" };
      expect(wompiCheckoutSignatureBodySchema.safeParse(bad).success).toBe(false);
      const res = await handleWompiCheckoutSignature(
        new Request("http://localhost/v1/payments/wompi/checkout-signature", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(bad),
        }),
        config,
        {
          resolveTenant: async () => ({
            userId: "user-1",
            copropertyId: "11111111-1111-4111-8111-111111111111",
            managementCompanyId: "mc-1",
            roles: [],
            principalKind: "human",
          }),
          findIntent: async () => null,
        },
      );
      expect(res.status).toBe(400);
    });

    test("checkout-signature app route answers 401 without a session, before the gateway state is read", async () => {
      const res = await call("/v1/payments/wompi/checkout-signature", { body: checkoutFixture });
      expect(res.status).toBe(401);
    });

    const memoryStore = (): WompiEventStore & { rows: string[] } => {
      const seen = new Set<string>();
      const rows: string[] = [];
      return {
        rows,
        insertIfAbsent: async (record) => {
          if (seen.has(record.dedupeKey)) return false;
          seen.add(record.dedupeKey);
          rows.push(record.event);
          return true;
        },
      };
    };

    function signedEnvelope(): Record<string, unknown> {
      const data = { transaction: { id: "txn-contract-1", status: "APPROVED" } };
      const signature = { properties: ["transaction.id", "transaction.status"], checksum: "" };
      const timestamp = Math.floor(Date.now() / 1000);
      const checksum = wompiEventChecksum({ data, signature, timestamp, eventsSecret: config.eventsSecret });
      return { event: "transaction.updated", environment: "test", data, timestamp, signature: { ...signature, checksum } };
    }

    test("webhook: a signed event answers 200 and a redelivery is marked duplicate", async () => {
      const envelope = signedEnvelope();
      expect(wompiWebhookBodySchema.parse(envelope).event).toBe("transaction.updated");
      const store = memoryStore();
      const post = () =>
        handleWompiWebhook(
          new Request("http://localhost/v1/webhooks/wompi", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(envelope),
          }),
          config,
          store,
        );
      const first = await post();
      expect(first.status).toBe(200);
      expect(wompiWebhookResponseSchema.parse(await first.json())).toMatchObject({ received: true, duplicate: false });
      const second = await post();
      expect(wompiWebhookResponseSchema.parse(await second.json())).toMatchObject({ duplicate: true });
    });

    test("webhook: a body without signature.properties answers 400 and fails the schema", async () => {
      const bad = { event: "transaction.updated", data: {}, timestamp: 1, signature: {} };
      expect(wompiWebhookBodySchema.safeParse(bad).success).toBe(false);
      const res = await handleWompiWebhook(
        new Request("http://localhost/v1/webhooks/wompi", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(bad),
        }),
        config,
        memoryStore(),
      );
      expect(res.status).toBe(400);
    });

    test("webhook app route answers 503 when Wompi is not configured", async () => {
      const res = await call("/v1/webhooks/wompi", { body: signedEnvelope() });
      expect(res.status).toBe(503);
    });
  });
});
