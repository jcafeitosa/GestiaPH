import { describe, expect, test } from "bun:test";
import { matchRoutes } from "react-router-dom";
import { routes as administracion } from "@/features/administracion/routes.ts";
import { featureRoutes } from "@/features/registry.ts";
import { agentesApi } from "./api.ts";
import { routes } from "./routes.ts";

const agentesList = routes.find((route) => route.path === "/agentes");
const adminSummary = administracion.find((route) => route.path === "/admin");

describe("agentes routes", () => {
  test("are registered in the feature registry", () => {
    const paths = featureRoutes.map((route) => route.path);
    expect(paths).toContain("/agentes");
    expect(paths).toContain("/agentes/personalizados");
    expect(paths).toContain("/agentes/modelos");
    expect(paths).toContain("/agentes/:agentId");
  });

  test("list roles are the same array the administracion summary route declares", () => {
    expect(adminSummary?.nav?.roles).toBeDefined();
    expect(agentesList?.nav?.roles).toEqual(adminSummary?.nav?.roles);
  });

  test("router matching (matchRoutes over the registry paths, no rendering) picks static sub-pages over the detail route", () => {
    const pathObjects = featureRoutes.map((route) => ({ path: route.path }));
    const resolve = (pathname: string) => matchRoutes(pathObjects, pathname)?.[0]?.route.path;
    expect(resolve("/agentes")).toBe("/agentes");
    expect(resolve("/agentes/personalizados")).toBe("/agentes/personalizados");
    expect(resolve("/agentes/modelos")).toBe("/agentes/modelos");
    expect(resolve("/agentes/3f2a9c1e-0000-4000-8000-000000000001")).toBe("/agentes/:agentId");
  });
});

describe("agentes mock api", () => {
  test("lists agents without the detail-only fields", async () => {
    const rows = await agentesApi.listAgents();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]).not.toHaveProperty("scopes");
    expect(rows[0]).not.toHaveProperty("description");
  });

  test("returns null for an unknown agent id", async () => {
    expect(await agentesApi.getAgent("does-not-exist")).toBeNull();
  });

  test("getAgent returns a copy, so mutating it does not change the fixture", async () => {
    const first = await agentesApi.getAgent("00000000-0000-4000-8000-000000000001");
    expect(first).not.toBeNull();
    first?.scopes.push("mutated");
    const second = await agentesApi.getAgent("00000000-0000-4000-8000-000000000001");
    expect(second?.scopes).not.toContain("mutated");
  });
});
