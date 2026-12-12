// M52 personal: registro de rutas y visibilidad de la navegación (solo admin_ph).
import { describe, expect, test } from "bun:test";
import { featureRoutes } from "@/features/registry.ts";

const find = (path: string) => featureRoutes.find((route) => route.path === path);

describe("personal routes", () => {
  test("registers the three personal pages inside the app shell", () => {
    for (const path of ["/admin/personal", "/admin/personal/nuevo", "/admin/personal/:id"]) {
      expect(find(path)?.access).toBe("app");
    }
  });

  test("only the listing appears in the navigation, and only for admin_ph", () => {
    expect(find("/admin/personal")?.nav?.roles).toEqual(["admin_ph"]);
    expect(find("/admin/personal/nuevo")?.nav).toBeUndefined();
    expect(find("/admin/personal/:id")?.nav).toBeUndefined();
  });

  test("keeps the invitation area /admin/equipo separate", () => {
    expect(find("/admin/equipo")?.nav?.label).not.toBe(find("/admin/personal")?.nav?.label);
  });
});
