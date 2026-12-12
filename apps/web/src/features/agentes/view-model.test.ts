import { describe, expect, test } from "bun:test";
import { AGENTES_DATA_IS_MOCK, agentesApi } from "./api.ts";
import { MOCK_AGENTS } from "./mock-data.ts";
import { detailState, filterAgentsByOrigin, listState, showExampleDataNotice } from "./view-model.ts";

// The app has no component test setup (no DOM or testing library in apps/web), so page states
// are tested through their pure view-model functions.

describe("example-data notice", () => {
  test("is driven by the same flag the mock API exposes", () => {
    expect(showExampleDataNotice()).toBe(AGENTES_DATA_IS_MOCK);
    expect(AGENTES_DATA_IS_MOCK).toBe(true);
  });
});

describe("list view-model", () => {
  const rows = MOCK_AGENTS.map(({ description: _d, scopes: _s, ...summary }) => summary);

  test("loading while the query is pending", () => {
    expect(listState({ isPending: true, isError: false, data: undefined })).toBe("loading");
  });

  test("error state when the query failed", () => {
    expect(listState({ isPending: false, isError: true, data: undefined })).toBe("error");
  });

  test("empty state when the origin filter matches nothing", () => {
    expect(listState({ isPending: false, isError: false, data: [] })).toBe("empty");
    const onlyPlatform = rows.filter((row) => row.origin === "plataforma");
    expect(listState({ isPending: false, isError: false, data: onlyPlatform }, "modelo")).toBe("empty");
  });

  test("ready when rows exist for the origin", () => {
    expect(listState({ isPending: false, isError: false, data: rows }, "personalizado")).toBe("ready");
  });

  test("origin filter keeps only the requested origin", () => {
    const custom = filterAgentsByOrigin(rows, "personalizado");
    expect(custom.length).toBeGreaterThan(0);
    expect(custom.every((row) => row.origin === "personalizado")).toBe(true);
    expect(filterAgentsByOrigin(rows)).toHaveLength(rows.length);
  });

  test("list rows from the API contain no detail-only fields", async () => {
    const apiRows = await agentesApi.listAgents();
    expect(apiRows.some((row) => "scopes" in row)).toBe(false);
  });
});

describe("detail view-model", () => {
  test("loading while pending", () => {
    expect(detailState({ isPending: true, isError: false, data: undefined })).toBe("loading");
  });

  test("error state when the query failed", () => {
    expect(detailState({ isPending: false, isError: true, data: undefined })).toBe("error");
  });

  test("404 state for an unknown agent id (API returns null)", async () => {
    const agent = await agentesApi.getAgent("unknown-id");
    expect(detailState({ isPending: false, isError: false, data: agent })).toBe("not-found");
  });

  test("ready for a known agent id", async () => {
    const agent = await agentesApi.getAgent(MOCK_AGENTS[0]!.id);
    expect(detailState({ isPending: false, isError: false, data: agent })).toBe("ready");
  });
});
