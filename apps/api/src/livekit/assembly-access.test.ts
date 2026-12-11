import { describe, expect, test } from "bun:test";
import { assemblyExists, decideAssemblyAdmission } from "./assembly-access.ts";

describe("assembly admission", () => {
  test("an unknown assembly is refused for every role", () => {
    for (const roles of [["copropietario"], ["presidente_consejo"], ["admin_ph"]]) {
      expect(decideAssemblyAdmission({ assemblyExists: false, roles, hasActiveUnitMembership: true })).toEqual({
        ok: false,
        status: 404,
        error: "assembly_not_found",
      });
    }
  });

  test("a unit holder without an active membership is refused", () => {
    for (const role of ["copropietario", "residente", "consejero", "tesorero_consejo", "presidente_consejo", "secretario_consejo"]) {
      expect(decideAssemblyAdmission({ assemblyExists: true, roles: [role], hasActiveUnitMembership: false })).toEqual({
        ok: false,
        status: 403,
        error: "no_active_unit",
      });
    }
  });

  test("a unit holder with an active membership is admitted", () => {
    expect(decideAssemblyAdmission({ assemblyExists: true, roles: ["copropietario"], hasActiveUnitMembership: true })).toEqual({ ok: true });
  });

  test("administrator and fiscal reviewer need no unit", () => {
    for (const role of ["admin_ph", "revisor_fiscal"]) {
      expect(decideAssemblyAdmission({ assemblyExists: true, roles: [role], hasActiveUnitMembership: false })).toEqual({ ok: true });
    }
  });

  test("until the M10 table exists nothing is found (fail closed)", async () => {
    expect(await assemblyExists(undefined as never, "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d")).toBe(false);
  });
});
