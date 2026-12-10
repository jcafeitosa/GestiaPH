import { describe, expect, test } from "bun:test";
import { dashboardFor } from "./nav.ts";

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
});
