// RF-170 (#442): role ids are separated by scope — platform, management company, coproperty.
// The three groups must stay disjoint and together cover every canonical role id.
import { describe, expect, test } from "bun:test";
import {
  COPROPERTY_ROLE_IDS,
  MANAGEMENT_COMPANY_ROLE_IDS,
  PLATFORM_ROLE_IDS,
  ROLE_SCOPES,
  Role,
  isCopropertyRole,
  isManagementCompanyRole,
  isPlatformRole,
  type RoleId,
} from "./roles.ts";

describe("RF-170: role types separated by scope", () => {
  test("the three scope groups are disjoint and cover every role id exactly once", () => {
    const all = [
      ...PLATFORM_ROLE_IDS,
      ...MANAGEMENT_COMPANY_ROLE_IDS,
      ...COPROPERTY_ROLE_IDS,
    ] as RoleId[];
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(Object.values(Role).sort());
  });

  test("platform roles never act inside a coproperty and coproperty roles never run the platform", () => {
    expect(isPlatformRole(Role.PLATFORM_OPERATOR)).toBe(true);
    expect(isPlatformRole(Role.SUPPORT_BREAK_GLASS)).toBe(true);
    expect(isPlatformRole(Role.ADMIN_PH)).toBe(false);
    expect(isPlatformRole(Role.PRESIDENTE_CONSEJO)).toBe(false);
    expect(isManagementCompanyRole(Role.ADMIN_PH)).toBe(true);
    expect(isManagementCompanyRole(Role.DIRECTOR)).toBe(true);
    expect(isManagementCompanyRole(Role.ACCOUNTANT)).toBe(true);
    expect(isManagementCompanyRole(Role.CONSEJERO)).toBe(false);
    expect(isCopropertyRole(Role.PRESIDENTE_CONSEJO)).toBe(true);
    expect(isCopropertyRole(Role.RESIDENTE)).toBe(true);
    expect(isCopropertyRole(Role.COPROPIETARIO)).toBe(true);
    expect(isCopropertyRole(Role.PLATFORM_FINANCE)).toBe(false);
    expect(isCopropertyRole("not_a_role")).toBe(false);
  });

  test("ROLE_SCOPES names the scope of every role id (compile-time exhaustive, checked at runtime)", () => {
    expect(Object.keys(ROLE_SCOPES).sort()).toEqual(Object.values(Role).sort());
    expect(ROLE_SCOPES[Role.PLATFORM_SALES]).toBe("platform");
    expect(ROLE_SCOPES[Role.SUPPORT_BREAK_GLASS]).toBe("platform");
    expect(ROLE_SCOPES[Role.ADMIN_PH]).toBe("management_company");
    expect(ROLE_SCOPES[Role.ACCOUNTANT]).toBe("management_company");
    expect(ROLE_SCOPES[Role.REVISOR_FISCAL]).toBe("coproperty");
    expect(ROLE_SCOPES[Role.SECRETARIO_CONSEJO]).toBe("coproperty");
  });
});
