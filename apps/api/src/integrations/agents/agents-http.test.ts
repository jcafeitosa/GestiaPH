// HTTP coverage for the agent surface: POST /v1/agents/tool/:toolId, POST|GET /v1/agents/mcp, the
// /v1/integrations/openbot/* aliases, the OAuth stubs (501) and the /.well-known/* documents. Runs in-process under
// dev auth (the preload forces GESTIAPH_E0_DEV_AUTH=1), with the dev-store memberships: ALPHA is admin in coproperty A,
// BETA is admin in coproperty B, ZETA is a resident of A. Gated on TEST_DATABASE_URL because /v1/agents/mcp runs in a
// request transaction.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { env } from "../../env.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ZETA } from "../../tenant/dev-store.ts";
import { OPENBOT_NOT_IMPLEMENTED_TOOL_IDS, OPENBOT_TOOL_IDS } from "../openbot/tools.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

type Hdrs = Record<string, string>;

function send(path: string, init: { method?: string; headers?: Hdrs; body?: string } = {}): Promise<Response> {
  return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: init.method ?? "GET", headers: init.headers, body: init.body })));
}

const rpc = (path: string, payload: unknown, headers: Hdrs = {}) =>
  send(path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(payload) });

const as = (userId: string, coproperty?: string): Hdrs => {
  const h: Hdrs = { "x-dev-user-id": userId };
  if (coproperty !== undefined) h["x-coproperty-id"] = coproperty;
  return h;
};

const MCP = "/v1/agents/mcp";
const ALIAS_MCP = "/v1/integrations/openbot/mcp";
const TOOL = (id: string, base = "/v1/agents/tool") => `${base}/${id}`;
const ALIAS_TOOL = (id: string) => TOOL(id, "/v1/integrations/openbot/tool");
const ORIGINS = { mcp: MCP, alias: ALIAS_MCP };

const firstText = (json: { result: { content: { text: string }[] } }): string => json.result.content[0]?.text ?? "";

const rpcCall = (name: string, args: unknown = {}) => ({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });

describe.skipIf(!enabled)("agents HTTP surface (dev auth, Postgres)", () => {
  test("discovery is public: initialize, tools/list and notifications/initialized need no credentials, on both paths", async () => {
    for (const path of [MCP, ALIAS_MCP]) {
      const init = await rpc(path, { jsonrpc: "2.0", id: "i", method: "initialize", params: {} });
      expect(init.status).toBe(200);
      const initJson = (await init.json()) as { result: { protocolVersion: string; serverInfo: { name: string } } };
      expect(initJson.result.protocolVersion).toBe("2025-06-18");
      expect(initJson.result.serverInfo.name).toBe("gestiaph-mcp");

      const list = await rpc(path, { jsonrpc: "2.0", id: 2, method: "tools/list" });
      expect(list.status).toBe(200);
      const tools = ((await list.json()) as { result: { tools: { name: string }[] } }).result.tools.map((t) => t.name);
      expect(tools).toEqual([...OPENBOT_TOOL_IDS]);

      const note = await rpc(path, { jsonrpc: "2.0", method: "notifications/initialized" });
      expect(note.status).toBe(202);
    }
  });

  test("malformed bodies: invalid JSON is 400 invalid_json; a body without a string method is 400 invalid_jsonrpc", async () => {
    for (const path of [MCP, ALIAS_MCP]) {
      const badJson = await send(path, { method: "POST", headers: { "content-type": "application/json" }, body: "{nope" });
      expect(badJson.status).toBe(400);
      expect(await badJson.json()).toMatchObject({ error: "invalid_json", message: expect.any(String) });
      const noMethod = await rpc(path, { jsonrpc: "2.0", id: 3, method: 7 });
      expect(noMethod.status).toBe(400);
      expect(await noMethod.json()).toMatchObject({ error: "invalid_jsonrpc", message: expect.any(String) });
    }
  });

  test("an unknown Origin is refused with 403 invalid_origin before any body or tenant work, on both paths", async () => {
    for (const path of Object.values(ORIGINS)) {
      const res = await rpc(path, rpcCall("gestiaph_list_coproperties"), { origin: "https://evil.example", ...as(DEV_USER_BETA, DEV_COPROPERTY_B) });
      expect(res.status, path).toBe(403);
      expect(await res.json()).toMatchObject({ error: "invalid_origin" });
    }
  });

  test("tools/call without credentials is HTTP 401 with the RFC 9728 challenge, on both paths", async () => {
    for (const path of Object.values(ORIGINS)) {
      const res = await rpc(path, rpcCall("gestiaph_list_coproperties"));
      expect(res.status, path).toBe(401);
      expect(res.headers.get("WWW-Authenticate")).toContain("resource_metadata=");
    }
  });

  test("tools/call without a coproperty header is a JSON-RPC -32002 error on both paths", async () => {
    for (const path of Object.values(ORIGINS)) {
      const res = await rpc(path, rpcCall("gestiaph_list_coproperties"), as(DEV_USER_BETA));
      expect(res.status).toBe(200);
      const json = (await res.json()) as { error: { code: number; message: string } };
      expect(json.error.code).toBe(-32002);
    }
  });

  test("tools/call for a coproperty the caller does not belong to is a JSON-RPC -32002 error", async () => {
    const res = await rpc(MCP, rpcCall("gestiaph_list_coproperties"), as(DEV_USER_BETA, DEV_COPROPERTY_A));
    const json = (await res.json()) as { error: { code: number; message: string } };
    expect(json.error.code).toBe(-32002);
  });

  test("tools/call tenant errors name the real code: missing_coproperty_id without a coproperty header, forbidden_coproperty for a non-member coproperty", async () => {
    for (const path of Object.values(ORIGINS)) {
      const missing = await rpc(path, rpcCall("gestiaph_list_coproperties"), as(DEV_USER_BETA));
      const missingJson = (await missing.json()) as { error: { code: number; message: string } };
      expect(missingJson.error.code, path).toBe(-32002);
      expect(missingJson.error.message, path).toContain("missing_coproperty_id");
      expect(missingJson.error.message, path).not.toContain("tenant_context_required");
    }
    const forbidden = await rpc(MCP, rpcCall("gestiaph_list_coproperties"), as(DEV_USER_BETA, DEV_COPROPERTY_A));
    const forbiddenJson = (await forbidden.json()) as { error: { code: number; message: string } };
    expect(forbiddenJson.error.code).toBe(-32002);
    expect(forbiddenJson.error.message).toContain("forbidden_coproperty");
    expect(forbiddenJson.error.message).not.toContain("tenant_context_required");
  });

  test("tools/call with an unknown tool name is -32602 and touches no tenant context", async () => {
    const res = await rpc(MCP, rpcCall("gestiaph_no_existe"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ error: { code: -32602, message: "Unknown tool: gestiaph_no_existe" } });
  });

  test("tools/call with params that carry no name is -32602 Invalid params", async () => {
    const res = await rpc(MCP, { jsonrpc: "2.0", id: 9, method: "tools/call", params: { arguments: {} } }, as(DEV_USER_BETA, DEV_COPROPERTY_B));
    expect(await res.json()).toMatchObject({ error: { code: -32602 } });
  });

  test("tenant isolation through tools/call: beta in B sees only B; alpha in A sees only A; zeta (resident of A) sees only A", async () => {
    const callList = async (user: string, coproperty: string) => {
      const res = await rpc(MCP, rpcCall("gestiaph_list_coproperties"), as(user, coproperty));
      const json = (await res.json()) as { result: { content: { text: string }[]; isError?: boolean } };
      expect(json.result.isError).toBeUndefined();
      return JSON.parse(firstText(json)) as { coproperty_id: string }[];
    };
    const betaRows = await callList(DEV_USER_BETA, DEV_COPROPERTY_B);
    expect(betaRows.map((r) => r.coproperty_id)).toEqual([DEV_COPROPERTY_B]);
    const alphaRows = await callList(DEV_USER_ALPHA, DEV_COPROPERTY_A);
    expect(alphaRows.map((r) => r.coproperty_id)).toEqual([DEV_COPROPERTY_A]);
    const zetaRows = await callList(DEV_USER_ZETA, DEV_COPROPERTY_A);
    expect(zetaRows.map((r) => r.coproperty_id)).toEqual([DEV_COPROPERTY_A]);
  });

  test("tools/call: a not-implemented tool returns a result with isError and the not_implemented code", async () => {
    const res = await rpc(MCP, rpcCall("gestiaph_portfolio_summary"), as(DEV_USER_BETA, DEV_COPROPERTY_B));
    const json = (await res.json()) as { result: { isError: boolean; content: { text: string }[] } };
    expect(json.result.isError).toBe(true);
    expect(JSON.parse(firstText(json))).toMatchObject({ error: "not_implemented" });
  });

  test("tools/call: open_portal_pin returns the portal URL for a valid module and an invalid_module error otherwise", async () => {
    const ok = await rpc(MCP, rpcCall("gestiaph_open_portal_pin", { module: "pqrs" }), as(DEV_USER_BETA, DEV_COPROPERTY_B));
    const okJson = (await ok.json()) as { result: { content: { text: string }[]; isError?: boolean } };
    expect(okJson.result.isError).toBeUndefined();
    expect(JSON.parse(firstText(okJson))).toEqual({ url: `${env.PUBLIC_APP_URL}/admin`, module: "pqrs" });
    const bad = await rpc(MCP, rpcCall("gestiaph_open_portal_pin", { module: "admin" }), as(DEV_USER_BETA, DEV_COPROPERTY_B));
    const badJson = (await bad.json()) as { result: { isError: boolean; content: { text: string }[] } };
    expect(badJson.result.isError).toBe(true);
    expect(JSON.parse(firstText(badJson))).toMatchObject({ error: "invalid_module" });
  });

  test("portal pin: cartera answers 501 not_implemented on the REST and alias paths", async () => {
    for (const path of [TOOL("gestiaph_open_portal_pin"), ALIAS_TOOL("gestiaph_open_portal_pin")]) {
      const res = await send(path, { method: "POST", body: JSON.stringify({ module: "cartera" }), headers: as(DEV_USER_ZETA, DEV_COPROPERTY_A) });
      expect(res.status, path).toBe(501);
      expect(await res.json(), path).toMatchObject({ error: "not_implemented", message: "Cartera aún no está disponible en GestiaPH." });
    }
  });

  test("REST tool route: an unknown tool is 404 unknown_tool, even without credentials, on both paths", async () => {
    for (const path of [TOOL("gestiaph_no_existe"), ALIAS_TOOL("gestiaph_no_existe")]) {
      const res = await send(path, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      expect(res.status, path).toBe(404);
      expect(await res.json()).toMatchObject({ error: "unknown_tool" });
    }
  });

  test("REST tool route: no credentials is 401, no coproperty header is 400, a non-member coproperty is 403, on both paths", async () => {
    const id = "gestiaph_list_coproperties";
    for (const base of [TOOL(id), ALIAS_TOOL(id)]) {
      const anon = await send(base, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
      expect(anon.status, base).toBe(401);
      const noCoprop = await send(base, { method: "POST", body: "{}", headers: as(DEV_USER_BETA) });
      expect(noCoprop.status, base).toBe(400);
      expect(await noCoprop.json()).toMatchObject({ error: "missing_coproperty_id" });
      const notMember = await send(base, { method: "POST", body: "{}", headers: as(DEV_USER_BETA, DEV_COPROPERTY_A) });
      expect(notMember.status, base).toBe(403);
      expect(await notMember.json()).toMatchObject({ error: "forbidden_coproperty" });
    }
  });

  test("REST tool route: member results are tenant-scoped; not-implemented is 501; invalid module is 422; bad JSON falls back to dashboard", async () => {
    const list = await send(TOOL("gestiaph_list_coproperties"), { method: "POST", body: "{}", headers: as(DEV_USER_ALPHA, DEV_COPROPERTY_A) });
    expect(list.status).toBe(200);
    const rows = (await list.json()) as { coproperty_id: string }[];
    expect(rows.map((r) => r.coproperty_id)).toEqual([DEV_COPROPERTY_A]);

    const notImpl = await send(TOOL("gestiaph_portfolio_summary"), { method: "POST", body: "{}", headers: as(DEV_USER_BETA, DEV_COPROPERTY_B) });
    expect(notImpl.status).toBe(501);
    expect(await notImpl.json()).toMatchObject({ error: "not_implemented" });

    const invalid = await send(TOOL("gestiaph_open_portal_pin"), { method: "POST", body: JSON.stringify({ module: "x" }), headers: as(DEV_USER_BETA, DEV_COPROPERTY_B) });
    expect(invalid.status).toBe(422);
    expect(await invalid.json()).toMatchObject({ error: "invalid_module" });

    const malformed = await send(TOOL("gestiaph_open_portal_pin"), { method: "POST", body: "{nope", headers: as(DEV_USER_BETA, DEV_COPROPERTY_B) });
    expect(malformed.status).toBe(200);
    expect(await malformed.json()).toEqual({ url: `${env.PUBLIC_APP_URL}/`, module: "dashboard" });
  });

  test("the REST tool route and the alias agree on every scenario (status and body)", async () => {
    const scenarios: { id: string; headers: Hdrs; body: string }[] = [
      { id: "gestiaph_list_coproperties", headers: as(DEV_USER_ALPHA, DEV_COPROPERTY_A), body: "{}" },
      { id: "gestiaph_list_coproperties", headers: as(DEV_USER_BETA, DEV_COPROPERTY_A), body: "{}" },
      { id: "gestiaph_list_pqrs_open", headers: as(DEV_USER_BETA, DEV_COPROPERTY_B), body: "{}" },
      { id: "gestiaph_open_portal_pin", headers: as(DEV_USER_ZETA, DEV_COPROPERTY_A), body: JSON.stringify({ module: "cartera" }) },
      { id: "gestiaph_open_portal_pin", headers: as(DEV_USER_ZETA, DEV_COPROPERTY_A), body: JSON.stringify({ module: "nope" }) },
      { id: "gestiaph_list_coproperties", headers: {}, body: "{}" },
    ];
    // toolError adds a random request_id per call, so it is removed before comparing.
    const strip = (text: string) => text.replace(/"request_id":"[^"]+"/, '"request_id":"-"');
    for (const s of scenarios) {
      const direct = await send(TOOL(s.id), { method: "POST", body: s.body, headers: s.headers });
      const alias = await send(ALIAS_TOOL(s.id), { method: "POST", body: s.body, headers: s.headers });
      expect({ status: alias.status, body: strip(await alias.text()) }, s.id).toEqual({ status: direct.status, body: strip(await direct.text()) });
    }
  });

  test("the MCP route and the alias agree on tools/call scenarios (status and body)", async () => {
    const scenarios: { payload: unknown; headers: Hdrs }[] = [
      { payload: rpcCall("gestiaph_list_coproperties"), headers: as(DEV_USER_BETA, DEV_COPROPERTY_B) },
      { payload: rpcCall("gestiaph_list_coproperties"), headers: {} },
      { payload: rpcCall("gestiaph_list_pqrs_open"), headers: as(DEV_USER_BETA, DEV_COPROPERTY_B) },
      { payload: rpcCall("gestiaph_unknown"), headers: as(DEV_USER_BETA, DEV_COPROPERTY_B) },
    ];
    for (const s of scenarios) {
      const direct = await rpc(MCP, s.payload, s.headers);
      const alias = await rpc(ALIAS_MCP, s.payload, s.headers);
      expect({ status: alias.status, body: await alias.text() }).toEqual({ status: direct.status, body: await direct.text() });
    }
  });

  test("GET on both paths: no credentials is 401 with a challenge; with credentials it returns the transport hint", async () => {
    for (const path of [MCP, ALIAS_MCP]) {
      const anon = await send(path, { headers: { accept: "application/json" } });
      expect(anon.status, path).toBe(401);
      expect(anon.headers.get("WWW-Authenticate")).toContain("resource_metadata=");
      const authed = await send(path, { headers: { ...as(DEV_USER_BETA, DEV_COPROPERTY_B), accept: "application/json" } });
      expect(authed.status, path).toBe(200);
      expect(await authed.json()).toMatchObject({ transport: "streamable-http" });
    }
  });

  test("GET with event-stream accept and credentials opens an SSE stream", async () => {
    const res = await send(MCP, { headers: { ...as(DEV_USER_BETA, DEV_COPROPERTY_B), accept: "text/event-stream" } });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    await res.body?.cancel();
  });

  test("RF-177: the fourth simultaneous SSE stream for one user answers 429", async () => {
    const headers = { ...as(DEV_USER_BETA, DEV_COPROPERTY_B), accept: "text/event-stream" };
    const opened: Response[] = [];
    try {
      for (let i = 0; i < 3; i++) {
        const res = await send(MCP, { headers });
        expect(res.status, `stream ${i + 1}`).toBe(200);
        opened.push(res);
      }
      const overflow = await send(MCP, { headers });
      expect(overflow.status).toBe(429);
      expect(await overflow.json()).toMatchObject({ error: { code: -32003 } });
    } finally {
      for (const res of opened) await res.body?.cancel();
    }
    // Slots are released on cancel: a fresh stream opens again.
    const again = await send(MCP, { headers });
    expect(again.status).toBe(200);
    await again.body?.cancel();
  });

  test("OAuth stubs answer 501 oauth_not_configured on the agent and the alias paths, and the AS metadata too", async () => {
    const stubs = [
      "/v1/agents/oauth/authorize",
      "/v1/agents/oauth/token",
      "/v1/agents/oauth/register",
      "/v1/integrations/openbot/oauth/authorize",
      "/v1/integrations/openbot/oauth/token",
      "/v1/integrations/openbot/oauth/register",
    ];
    for (const path of stubs) {
      const res = await send(path, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      expect(res.status, path).toBe(501);
      expect(await res.json()).toMatchObject({ error: "oauth_not_configured" });
    }
    const authServerMeta = await send("/.well-known/oauth-authorization-server");
    expect(authServerMeta.status).toBe(501);
  });

  test("well-known: the protected resource document names the MCP endpoint and advertises no authorization server", async () => {
    const res = await send("/.well-known/oauth-protected-resource/mcp");
    expect(res.status).toBe(200);
    const doc = (await res.json()) as Record<string, unknown>;
    expect(String(doc.resource).endsWith("/v1/agents/mcp")).toBe(true);
    expect(doc.bearer_methods_supported).toEqual(["header"]);
    expect(doc.scopes_supported).toEqual(["mcp:tools"]);
    expect(doc).not.toHaveProperty("authorization_servers");
  });

  test("well-known: the MCP client metadata document is the loopback client with no client auth", async () => {
    const res = await send("/.well-known/gestiaph-mcp-client.json");
    const doc = (await res.json()) as Record<string, unknown>;
    expect(String(doc.client_id).endsWith("/.well-known/gestiaph-mcp-client.json")).toBe(true);
    expect(doc.token_endpoint_auth_method).toBe("none");
    expect(doc.redirect_uris).toEqual(["http://127.0.0.1:28417/mcp-auth"]);
  });

  test("well-known: the agent card lists every tool as a skill, marks the three stubs not_implemented, and names the MCP interface", async () => {
    const res = await send("/.well-known/agent-card.json");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("max-age=300");
    const card = (await res.json()) as {
      supported_interfaces: { url: string; protocol_binding: string }[];
      skills: { id: string; status: string }[];
      version: string;
    };
    expect(card.supported_interfaces[0]?.url.endsWith("/v1/agents/mcp")).toBe(true);
    expect(card.supported_interfaces[0]?.protocol_binding).toBe("MCP_STREAMABLE_HTTP");
    expect(card.skills.map((s) => s.id)).toEqual([...OPENBOT_TOOL_IDS]);
    const notImplemented = card.skills.filter((s) => s.status === "not_implemented").map((s) => s.id).sort();
    expect(notImplemented).toEqual([...OPENBOT_NOT_IMPLEMENTED_TOOL_IDS].sort());
    expect(card.version).toBe("0.2.0");
  });
});

describe.skipIf((process.env.TEST_DATABASE_URL ?? "") === "")("openbot alias tool route", () => {
  test("POST /v1/integrations/openbot/tool/:toolId answers 404 unknown_tool for an unknown tool", async () => {
    const app = createApp();
    const response = await app.handle(
      new Request("http://localhost/v1/integrations/openbot/tool/no_such_tool", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: "unknown_tool" });
  });
});
