import { describe, expect, test } from "bun:test";
import { ROUTE_CATALOG } from "./catalog.ts";
import { buildRouteList } from "./route-list.ts";

describe("buildRouteList (RF-171: generated from the single source)", () => {
  test("every catalog key appears exactly once, under its tag", () => {
    const list = buildRouteList();
    const flat = Object.values(list).flat();
    expect([...flat].sort()).toEqual(Object.keys(ROUTE_CATALOG).sort());
    for (const [tag, entries] of Object.entries(list)) {
      for (const key of entries) expect(ROUTE_CATALOG[key]?.tag).toBe(tag);
    }
  });

  test("groups are sorted by tag and entries by key, so the output is stable", () => {
    const list = buildRouteList();
    const tags = Object.keys(list);
    expect(tags).toEqual([...tags].sort((a, b) => a.localeCompare(b)));
    for (const entries of Object.values(list)) {
      expect(entries).toEqual([...entries].sort());
    }
  });

  test("known tenant routes are listed under the tenant tag", () => {
    const list = buildRouteList();
    expect(list.tenant).toContain("GET /v1/session/memberships");
    expect(list.tenant).toContain("POST /v1/session/active-coproperty");
  });
});
