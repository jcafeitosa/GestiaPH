// RF-177 (#449): SSE streams have a per-user ceiling and a maximum lifetime, and the
// origin guard never reflects the caller's Origin back in the error body.
import { describe, expect, test } from "bun:test";
import {
  MCP_SSE_MAX_CONCURRENT_PER_USER,
  activeMcpSseStreams,
  mcpGetEventStreamResponse,
  validateMcpOrigin,
} from "./mcp-transport.ts";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

async function readAll(res: Response): Promise<string> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out += dec.decode(value);
  }
  return out;
}

describe("MCP origin guard", () => {
  test("a refused Origin is not reflected in the error body", async () => {
    const req = new Request("http://localhost/v1/agents/mcp", {
      headers: { origin: "https://evil.example" },
    });
    const res = validateMcpOrigin(req, "http://localhost");
    expect(res?.status).toBe(403);
    const body = await res!.text();
    expect(body).not.toContain("evil.example");
    expect(JSON.parse(body)).toMatchObject({ error: "invalid_origin" });
  });
});

describe("MCP SSE ceiling (RF-177)", () => {
  test("at most N concurrent streams per user; other users are unaffected", async () => {
    const opened: Response[] = [];
    try {
      for (let i = 0; i < MCP_SSE_MAX_CONCURRENT_PER_USER; i++) {
        const res = mcpGetEventStreamResponse(new AbortController().signal, { userId: USER_A });
        expect(res, `stream ${i + 1}`).not.toBeNull();
        opened.push(res!);
      }
      expect(activeMcpSseStreams(USER_A)).toBe(MCP_SSE_MAX_CONCURRENT_PER_USER);
      expect(mcpGetEventStreamResponse(new AbortController().signal, { userId: USER_A })).toBeNull();
      const other = mcpGetEventStreamResponse(new AbortController().signal, { userId: USER_B });
      expect(other).not.toBeNull();
      opened.push(other!);
      expect(activeMcpSseStreams(USER_B)).toBe(1);
    } finally {
      for (const res of opened) await res.body?.cancel().catch(() => {});
    }
    expect(activeMcpSseStreams(USER_A)).toBe(0);
    expect(activeMcpSseStreams(USER_B)).toBe(0);
  });

  test("aborting the request releases the slot", async () => {
    const ac = new AbortController();
    const res = mcpGetEventStreamResponse(ac.signal, { userId: USER_A });
    expect(res).not.toBeNull();
    expect(activeMcpSseStreams(USER_A)).toBe(1);
    ac.abort();
    // Release happens on abort synchronously in the transport listener.
    expect(activeMcpSseStreams(USER_A)).toBe(0);
    await res!.body?.cancel().catch(() => {});
  });

  test("an already-aborted signal releases the slot instead of holding it until the deadline", async () => {
    const ac = new AbortController();
    ac.abort();
    const res = mcpGetEventStreamResponse(ac.signal, { userId: USER_A });
    expect(res).not.toBeNull();
    expect(activeMcpSseStreams(USER_A)).toBe(0);
    expect(await readAll(res!)).toBe("");
  });

  test("a stream closes itself when its maximum lifetime expires", async () => {
    const res = mcpGetEventStreamResponse(new AbortController().signal, {
      userId: USER_A,
      maxDurationMs: 40,
      keepaliveMs: 10_000,
    });
    expect(res).not.toBeNull();
    const text = await readAll(res!);
    expect(text).toContain("gestiaph mcp stream ready");
    expect(activeMcpSseStreams(USER_A)).toBe(0);
  });

  test("anonymous calls (no userId) still stream but hold no slot", async () => {
    const res = mcpGetEventStreamResponse(new AbortController().signal);
    expect(res?.status).toBe(200);
    await res!.body?.cancel().catch(() => {});
  });
});
