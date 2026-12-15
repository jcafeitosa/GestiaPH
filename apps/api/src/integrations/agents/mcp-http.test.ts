import { describe, expect, test } from "bun:test";
import { OPENBOT_TOOL_IDS } from "../openbot/tools.ts";
import { handleMcpGet, handleToolInvoke } from "./handlers.ts";
import { handleMcpJsonRpc, mcpUnauthorizedResponse } from "./mcp-http.ts";
import { validateMcpOrigin } from "./mcp-transport.ts";

const ORIGIN = "https://api.gestiaph.co";
const MCP_URL = "http://localhost/v1/agents/mcp";

const rpc = (method: string, id: number | string, params: unknown = {}) => ({
	jsonrpc: "2.0",
	id,
	method,
	params,
});

describe("agents mcp-http", () => {
	test("unauthorized includes RFC 9728 resource_metadata", () => {
		const res = mcpUnauthorizedResponse(ORIGIN);
		expect(res.status).toBe(401);
		const www = res.headers.get("WWW-Authenticate") ?? "";
		expect(www).toContain("resource_metadata=");
		expect(www).toContain("oauth-protected-resource/mcp");
		expect(res.headers.get("MCP-Protocol-Version")).toBe("2025-06-18");
	});

	test("initialize is public discovery and returns 2025-06-18", async () => {
		const res = await handleMcpJsonRpc(
			new Request(MCP_URL),
			rpc("initialize", "a"),
			ORIGIN,
		);
		expect(res.status).toBe(200);
		const json = (await res.json()) as {
			result: { protocolVersion: string; serverInfo: { name: string } };
		};
		expect(json.result.protocolVersion).toBe("2025-06-18");
		expect(json.result.serverInfo.name).toBe("gestiaph-mcp");
	});

	test("tools/list is public and returns gestiaph tools", async () => {
		const res = await handleMcpJsonRpc(
			new Request(MCP_URL),
			rpc("tools/list", 2),
			ORIGIN,
		);
		const json = (await res.json()) as {
			result: { tools: { name: string }[] };
		};
		expect(json.result.tools.length).toBeGreaterThanOrEqual(5);
		expect(json.result.tools[0]?.name).toMatch(/^gestiaph_/);
	});

	test("tools/call without a session returns HTTP 401 with challenge", async () => {
		const res = await handleMcpJsonRpc(
			new Request(MCP_URL),
			rpc("tools/call", 3, {
				name: "gestiaph_portfolio_summary",
				arguments: {},
			}),
			ORIGIN,
		);
		expect(res.status).toBe(401);
		expect(res.headers.get("WWW-Authenticate")).toContain("resource_metadata=");
	});

	test("GET without credentials returns HTTP 401 with challenge before SSE", async () => {
		const res = await handleMcpGet(
			new Request(MCP_URL, { headers: { accept: "text/event-stream" } }),
		);
		expect(res.status).toBe(401);
		expect(res.headers.get("WWW-Authenticate")).toContain("resource_metadata=");
	});

	test("Origin: null is rejected", () => {
		const res = validateMcpOrigin(
			new Request(MCP_URL, { headers: { origin: "null" } }),
			ORIGIN,
		);
		expect(res?.status).toBe(403);
	});
});

describe("tool invoke applies the same Origin gate as the MCP route", () => {
	const toolId = OPENBOT_TOOL_IDS[0];

	test("a foreign Origin answers 403 invalid_origin before any tenant lookup", async () => {
		const res = await handleToolInvoke(
			new Request(`http://localhost/v1/agents/tool/${toolId}`, {
				method: "POST",
				headers: {
					origin: "https://evil.example",
					"content-type": "application/json",
				},
				body: "{}",
			}),
			toolId,
		);
		expect(res.status).toBe(403);
		// RF-177: the refused Origin is never reflected in the error body.
		const body = await res.json();
		expect(body).toMatchObject({ error: "invalid_origin" });
		expect(JSON.stringify(body)).not.toContain("evil.example");
	});
});
