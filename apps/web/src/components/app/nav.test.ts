import { describe, expect, test } from "bun:test";
import { featureRoutes } from "@/features/registry.ts";
import type { Role } from "@/features/types.ts";
import { breadcrumbFor, dashboardFor, routeAccess } from "./nav.ts";

const ROLES: readonly Role[] = [
  "director", "admin_ph", "accountant", "presidente_consejo", "consejero", "tesorero_consejo",
  "secretario_consejo", "revisor_fiscal", "porteria", "staff", "residente", "copropietario",
];

describe("dashboardFor", () => {
  test("a resident lands on their residente area", () => {
    expect(dashboardFor(["residente"], false)).toBe("/residente");
  });

  test("an admin_ph lands inside administracion", () => {
    expect(dashboardFor(["admin_ph"], false)).toMatch(/^\/admin/);
  });

  test("a platform operator without a copropiedad role lands on plataforma", () => {
    expect(dashboardFor([], true)).toBe("/plataforma");
  });

  test("a platform operator with copropiedad roles still lands on plataforma (CEO 2026-12-10)", () => {
    expect(dashboardFor(["admin_ph"], true)).toBe("/plataforma");
  });

  test("a user with no visible dashboard falls back to the home route", () => {
    expect(dashboardFor([], false)).toBe("/");
  });

  test("every single role lands on a registered route, never on a dead end", () => {
    const registered = new Set(featureRoutes.map((route) => route.path));
    for (const role of ROLES) {
      const target = dashboardFor([role], false);
      expect(target === "/" || registered.has(target)).toBe(true);
      if (target !== "/") expect(target.startsWith("/")).toBe(true);
    }
  });

  test("a porteria user lands in porteria, a copropietario in residente", () => {
    expect(dashboardFor(["porteria"], false)).toMatch(/^\/porteria/);
    expect(dashboardFor(["copropietario"], false)).toBe("/residente");
  });

  test("a user with several roles lands on the first group in the sidebar order", () => {
    expect(dashboardFor(["residente", "admin_ph"], false)).toMatch(/^\/admin/);
  });

  test("an accountant lands in consejo, not in documentos (CEO decision 2026-12-11, #612)", () => {
    expect(dashboardFor(["accountant"], false)).toBe("/consejo");
  });

  test("a platform operator lands on plataforma even with an admin role (CEO decision 2026-12-10)", () => {
    expect(dashboardFor(["admin_ph"], true)).toBe("/plataforma");
  });
});

describe("routeAccess (#613: a page a role cannot open is denied, never blank)", () => {
  test("an accountant cannot open administracion pages", () => {
    expect(routeAccess("/admin/reservas", ["accountant"], false)).toEqual({ allowed: false, group: "administracion" });
  });

  test("staff cannot open /admin/equipo (admin_ph only); admin_ph can", () => {
    expect(routeAccess("/admin/equipo", ["staff"], false)).toEqual({ allowed: false, group: "administracion" });
    expect(routeAccess("/admin/equipo", ["admin_ph"], false)).toEqual({ allowed: true });
  });

  test("nested pages inherit the governing nav route roles", () => {
    expect(routeAccess("/admin/pqrs/abc123", ["accountant"], false)).toEqual({ allowed: false, group: "administracion" });
    expect(routeAccess("/admin/personal/nuevo", ["staff"], false)).toEqual({ allowed: false, group: "administracion" });
  });

  test("the accountant keeps consejo and documentos", () => {
    expect(routeAccess("/consejo", ["accountant"], false)).toEqual({ allowed: true });
    expect(routeAccess("/documentos", ["accountant"], false)).toEqual({ allowed: true });
  });

  test("an unregistered path stays open (the not-found page owns it)", () => {
    expect(routeAccess("/no-existe", ["residente"], false)).toEqual({ allowed: true });
  });
});

describe("breadcrumbFor", () => {
  test("/plataforma shows the page once, without repeating its group title", () => {
    expect(breadcrumbFor("/plataforma")).toEqual([{ label: "Plataforma", to: "/plataforma" }]);
  });

  test("/admin keeps its group crumb, since the group title differs from the page label", () => {
    expect(breadcrumbFor("/admin")).toEqual([
      { label: "Administración" },
      { label: "Resumen", to: "/admin" },
    ]);
  });
});
