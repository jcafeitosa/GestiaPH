import { describe, expect, test } from "bun:test";
import { featureRoutes } from "@/features/registry.ts";
import { agentesApi } from "./api.ts";
import { routes } from "./routes.ts";

describe("agentes routes", () => {
  test("are registered in the feature registry", () => {
    const paths = featureRoutes.map((route) => route.path);
    expect(paths).toContain("/agentes");
    expect(paths).toContain("/agentes/personalizados");
    expect(paths).toContain("/agentes/modelos");
    expect(paths).toContain("/agentes/:agentId");
  });

  test("use the same roles as the administracion area", () => {
    const list = routes.find((route) => route.path === "/agentes");
    expect(list?.nav?.roles).toEqual(["admin_ph", "staff", "director"]);
  });

  test("static sub-pages come before the detail route so they resolve first", () => {
    const order = routes.map((route) => route.path);
    expect(order.indexOf("/agentes/personalizados")).toBeLessThan(order.indexOf("/agentes/:agentId"));
    expect(order.indexOf("/agentes/modelos")).toBeLessThan(order.indexOf("/agentes/:agentId"));
  });
});

describe("agentes mock api", () => {
  test("lists agents without the detail-only fields", async () => {
    const rows = await agentesApi.listAgents();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]).not.toHaveProperty("scopes");
    expect(rows[0]).not.toHaveProperty("description");
  });

  test("returns null for an unknown agent", async () => {
    expect(await agentesApi.getAgent("does-not-exist")).toBeNull();
  });
});
