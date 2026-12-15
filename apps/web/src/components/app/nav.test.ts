import { describe, expect, test } from "bun:test";
import { featureRoutes } from "@/features/registry.ts";
import type { Role } from "@/features/types.ts";
import { breadcrumbFor, dashboardFor, pageTitleFor, routeAccess } from "./nav.ts";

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

describe("ajustes group (footer, never a landing page)", () => {
  test("a user with no other role is not sent to the configuration page", () => {
    expect(dashboardFor([], false)).toBe("/");
  });

  test("the configuration entry is visible to every signed-in role", () => {
    const entry = featureRoutes.find((route) => route.path === "/cuenta/configuracion");
    expect(entry?.nav?.group).toBe("ajustes");
    for (const role of ROLES) {
      expect(routeAccess("/cuenta/configuracion", [role], false)).toEqual({ allowed: true });
    }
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

  // RF-102 (#374): the intercomunicador has no nav entry; its route-level roles mirror the
  // server-side intercom grant, so a wrong-role user is denied here instead of opening the
  // page and failing on the token request.
  test("the intercomunicador admits the caller and callee roles of the server grant", () => {
    for (const role of ["porteria", "staff", "admin_ph", "residente", "copropietario"] as const) {
      expect(routeAccess("/intercomunicador/unit-1", [role], false)).toEqual({ allowed: true });
    }
  });

  test("the intercomunicador denies roles outside the server grant", () => {
    expect(routeAccess("/intercomunicador/unit-1", ["accountant"], false)).toEqual({ allowed: false, group: "general" });
    expect(routeAccess("/intercomunicador/unit-1", ["revisor_fiscal"], false)).toEqual({ allowed: false, group: "general" });
    expect(routeAccess("/intercomunicador/unit-1", [], false)).toEqual({ allowed: false, group: "general" });
    // A platform operator with no copropiedad role holds no intercom grant on the server either.
    expect(routeAccess("/intercomunicador/unit-1", [], true)).toEqual({ allowed: false, group: "general" });
  });
});

describe("pageTitleFor (document title on navigation, RF-103)", () => {
  test("uses the last breadcrumb crumb as the page label", () => {
    expect(pageTitleFor("/admin")).toBe("Resumen");
    expect(pageTitleFor("/plataforma")).toBe("Plataforma");
  });

  test("returns null for routes without a breadcrumb", () => {
    expect(pageTitleFor("/no-existe")).toBeNull();
    expect(pageTitleFor("/intercomunicador/unit-1")).toBeNull();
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
