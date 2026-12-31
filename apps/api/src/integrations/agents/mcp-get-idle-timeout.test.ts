// B-33: the MCP GET stream must opt out of Bun's idle timer, and only on the authenticated SSE branch.
import { describe, expect, test } from "bun:test";
import { DEV_COPROPERTY_A, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { handleMcpGet, type IdleTimeoutServer } from "./handlers.ts";

const MCP_URL = "http://localhost/v1/agents/mcp";

function recordingServer(): IdleTimeoutServer & {
  calls: Array<[Request, number]>;
} {
  const calls: Array<[Request, number]> = [];
  return {
    calls,
    timeout: (request, seconds) => calls.push([request, seconds]),
  };
}

describe("MCP GET idle timeout (B-33)", () => {
  test("an authenticated SSE stream disables the idle timer for its own request", async () => {
    const server = recordingServer();
    const ac = new AbortController();
    const request = new Request(MCP_URL, {
      headers: {
        accept: "text/event-stream",
        "x-dev-user-id": DEV_USER_ALPHA,
        "x-coproperty-id": DEV_COPROPERTY_A,
      },
      signal: ac.signal,
    });
    const res = await handleMcpGet(request, server);
    try {
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/event-stream");
      expect(server.calls).toHaveLength(1);
      expect(server.calls[0]?.[0]).toBe(request);
      expect(server.calls[0]?.[1]).toBe(0);
    } finally {
      ac.abort();
    }
  });

  test("an unauthenticated GET is refused before SSE and leaves the idle timer alone", async () => {
    const server = recordingServer();
    const res = await handleMcpGet(
      new Request(MCP_URL, { headers: { accept: "text/event-stream" } }),
      server,
    );
    expect(res.status).toBe(401);
    expect(server.calls).toHaveLength(0);
  });

  test("a missing server (tests, direct calls) does not throw on the SSE path", async () => {
    const ac = new AbortController();
    const res = await handleMcpGet(
      new Request(MCP_URL, {
        headers: {
          accept: "text/event-stream",
          "x-dev-user-id": DEV_USER_ALPHA,
          "x-coproperty-id": DEV_COPROPERTY_A,
        },
        signal: ac.signal,
      }),
    );
    try {
      expect(res.status).toBe(200);
    } finally {
      ac.abort();
    }
  });
});
