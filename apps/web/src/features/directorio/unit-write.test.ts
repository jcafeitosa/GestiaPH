import { describe, expect, test } from "bun:test";
import { canImportUnits, canWriteUnits } from "./unit-write.ts";
import { routes } from "./routes.ts";

const navRoles = (path: string) => routes.find((r) => r.path === path)?.nav?.roles ?? [];

describe("canWriteUnits matrix (mirrors unitWriteContext)", () => {
  test("admin_ph and director write units", () => {
    expect(canWriteUnits(["admin_ph"])).toBe(true);
    expect(canWriteUnits(["director"])).toBe(true);
  });

  test("staff, consejo and finance do not write units", () => {
    for (const role of ["staff", "presidente_consejo", "consejero", "accountant"]) {
      expect(canWriteUnits([role])).toBe(false);
    }
  });

  test("no role has no write", () => {
    expect(canWriteUnits([])).toBe(false);
  });
});

describe("canImportUnits matrix (mirrors adminContext on the import route, CTO 2026-12-18)", () => {
  test("only admin_ph imports units; director does not", () => {
    expect(canImportUnits(["admin_ph"])).toBe(true);
    expect(canImportUnits(["director"])).toBe(false);
  });

  test("no other role imports units", () => {
    for (const role of ["staff", "presidente_consejo", "consejero", "accountant", "porteria", "copropietario"]) {
      expect(canImportUnits([role])).toBe(false);
    }
  });
});

describe("directorio nav roles per route (mirrors the backend read and write levels)", () => {
  test("unidades is visible to staff (read) but importar is not", () => {
    expect(navRoles("/directorio/unidades")).toContain("staff");
    expect(navRoles("/directorio/unidades")).toContain("director");
    expect(navRoles("/directorio/importar")).not.toContain("staff");
  });

  test("importar is visible to admin_ph only (CTO decision 2026-12-18: director does not import)", () => {
    expect([...navRoles("/directorio/importar")].sort()).toEqual(["admin_ph"]);
  });

  test("personas and coeficientes stay out of staff", () => {
    expect(navRoles("/directorio/personas")).not.toContain("staff");
    expect(navRoles("/directorio/coeficientes")).not.toContain("staff");
  });
});
