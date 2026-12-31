import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { ApiError } from "@/api/client.ts";
import { agentesApi } from "./api.ts";
import { detailState, filterAgentsByOrigin, listState } from "./view-model.ts";
import type { AgentSummary } from "./types.ts";

let realFetch: typeof fetch;
let priorLocalStorage: PropertyDescriptor | undefined;
// The client reads localStorage for the active coproperty; bun test has no DOM. The stub lives only for this file:
// bun runs the files in one process, so a global left here is read by the next file.
beforeAll(() => {
  realFetch = globalThis.fetch;
  priorLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

afterAll(() => {
  if (priorLocalStorage) Object.defineProperty(globalThis, "localStorage", priorLocalStorage);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

function mockFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response): void {
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    return Promise.resolve(handler(url, init));
  };
}

const AGENT_ID = "11e8b9d4-3d3a-4c6d-a6b2-1a2b3c4d5e6f";

function summary(overrides: Partial<AgentSummary> = {}): AgentSummary {
  return {
    id: AGENT_ID,
    status: "activo",
    modules: ["pqrs"],
    tools: ["ledger.read"],
    createdAt: "2026-12-10T12:00:00-05:00",
    ...overrides,
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("list view-model", () => {
  const row = summary();

  test("loading while the query is pending", () => {
    expect(listState({ isPending: true, isError: false, data: undefined })).toBe("loading");
  });

  test("error state when the query failed", () => {
    expect(listState({ isPending: false, isError: true, data: undefined })).toBe("error");
  });

  test("empty state when the list is empty", () => {
    expect(listState({ isPending: false, isError: false, data: [] })).toBe("empty");
  });

  test("empty state when the origin filter matches nothing", () => {
    expect(listState({ isPending: false, isError: false, data: [row] }, "modelo")).toBe("empty");
  });

  test("ready when rows exist for the origin", () => {
    expect(listState({ isPending: false, isError: false, data: [row] }, "personalizado")).toBe("ready");
  });

  test("origin filter keeps the full list for personalizado and nothing for modelo", () => {
    const rows = [row, summary({ id: "22e8b9d4-3d3a-4c6d-a6b2-1a2b3c4d5e6f" })];
    expect(filterAgentsByOrigin(rows, "personalizado")).toHaveLength(rows.length);
    expect(filterAgentsByOrigin(rows, "modelo")).toHaveLength(0);
    expect(filterAgentsByOrigin(rows)).toHaveLength(rows.length);
  });
});

describe("detail view-model", () => {
  test("loading while pending", () => {
    expect(detailState({ isPending: true, isError: false, data: undefined })).toBe("loading");
  });

  test("error state when the query failed", () => {
    expect(detailState({ isPending: false, isError: true, data: undefined })).toBe("error");
  });

  test("not-found when the API answers null (404 mapped by the client)", () => {
    expect(detailState({ isPending: false, isError: false, data: null })).toBe("not-found");
  });

  test("ready for a loaded agent", () => {
    expect(detailState({ isPending: false, isError: false, data: summary() })).toBe("ready");
  });
});

describe("agentes api client", () => {
  test("listAgents maps the contract payload into the directory shape", async () => {
    mockFetch(() =>
      jsonResponse(200, {
        agents: [
          { agent_id: AGENT_ID, status: "active", modules: ["pqrs"], tools: ["ledger.read"], created_at: "2026-12-10T12:00:00Z" },
        ],
      }),
    );
    const rows = await agentesApi.listAgents();
    expect(rows).toEqual([
      { id: AGENT_ID, status: "activo", modules: ["pqrs"], tools: ["ledger.read"], createdAt: "2026-12-10T12:00:00Z" },
    ]);
  });

  test("getAgent returns null on 404", async () => {
    mockFetch(() =>
      jsonResponse(404, { error: "agent_not_found", message: "El agente no tiene mandato en esta copropiedad." }),
    );
    await expect(agentesApi.getAgent(AGENT_ID)).resolves.toBeNull();
  });

  test("getAgent rethrows a 403 instead of reporting not found", async () => {
    mockFetch(() =>
      jsonResponse(403, { error: "forbidden_role", message: "Tu rol no tiene acceso." }),
    );
    await expect(agentesApi.getAgent(AGENT_ID)).rejects.toBeInstanceOf(ApiError);
  });

  test("a payload missing the contract fields is rejected, not silently rendered", async () => {
    mockFetch(() => jsonResponse(200, { agents: [{ agent_id: "nope" }] }));
    await expect(agentesApi.listAgents()).rejects.toThrow();
  });
});
