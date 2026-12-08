import { describe, expect, test } from "bun:test";
import {
  handleMcpJsonRpcSimple,
  mcpUnauthorizedResponse,
} from "./mcp-http.ts";

const ORIGIN = "https://api.gestiaph.co";

describe("agents mcp-http", () => {
  test("unauthorized includes RFC 9728 resource_metadata", () => {
    const res = mcpUnauthorizedResponse(ORIGIN);
    expect(res.status).toBe(401);
    const www = res.headers.get("WWW-Authenticate") ?? "";
    expect(www).toContain("resource_metadata=");
    expect(www).toContain("oauth-protected-resource/mcp");
    expect(res.headers.get("MCP-Protocol-Version")).toBe("2025-06-18");
  });

  test("initialize without auth returns 401", async () => {
    const res = await handleMcpJsonRpcSimple(
      { method: "initialize", id: 1 },
      false,
      ORIGIN,
    );
    expect(res.status).toBe(401);
  });

  test("tools/list without auth returns 401", async () => {
    const res = await handleMcpJsonRpcSimple(
      { method: "tools/list", id: 2 },
      false,
      ORIGIN,
    );
    expect(res.status).toBe(401);
  });

  test("initialize with auth returns 2025-06-18", async () => {
    const res = await handleMcpJsonRpcSimple(
      { method: "initialize", id: "a" },
      true,
      ORIGIN,
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.result.protocolVersion).toBe("2025-06-18");
    expect(json.result.serverInfo.name).toBe("gestiaph-mcp");
  });

  test("tools/list returns gestiaph tools", async () => {
    const res = await handleMcpJsonRpcSimple(
      { method: "tools/list", id: 2 },
      true,
      ORIGIN,
    );
    const json = (await res.json()) as any;
    expect(json.result.tools.length).toBeGreaterThanOrEqual(5);
    expect(json.result.tools[0].name).toMatch(/^gestiaph_/);
  });
});