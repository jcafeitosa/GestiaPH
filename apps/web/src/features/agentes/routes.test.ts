import { describe, expect, test } from "bun:test";
import { matchRoutes } from "react-router-dom";
import { featureRoutes } from "@/features/registry.ts";
import { routes } from "./routes.ts";

const agentesList = routes.find((route) => route.path === "/agentes");

describe("agentes routes", () => {
  test("are registered in the feature registry", () => {
    const paths = featureRoutes.map((route) => route.path);
    expect(paths).toContain("/agentes");
    expect(paths).toContain("/agentes/personalizados");
    expect(paths).toContain("/agentes/modelos");
    expect(paths).toContain("/agentes/:agentId");
  });

  test("list roles match the backend human-read roles (admin_ph, director)", () => {
    expect(agentesList?.nav?.roles).toEqual(["admin_ph", "director"]);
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
