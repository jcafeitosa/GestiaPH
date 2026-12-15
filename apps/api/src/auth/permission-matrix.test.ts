// RF-170 (#442): one central permission matrix is the single source of who may do what.
// This snapshot pins the whole matrix — any change to a role set must be intentional here.
import { describe, expect, test } from "bun:test";
import { Role } from "./roles.ts";
import {
  PERMISSION_MATRIX,
  PERMISSIONS,
  hasPermission,
  rolesForPermission,
} from "./permission-matrix.ts";

describe("RF-170: central permission matrix (snapshot)", () => {
  test("the matrix matches the pinned snapshot", () => {
    const pinned = Object.fromEntries(
      Object.entries(PERMISSION_MATRIX).map(([permission, roles]) => [permission, [...roles].sort()]),
    );
    expect(pinned).toEqual({
      "governance.approvals.read": [
        "accountant",
        "admin_ph",
        "consejero",
        "presidente_consejo",
        "revisor_fiscal",
        "secretario_consejo",
        "tesorero_consejo",
      ],
      "governance.approvals.create": [
        "admin_ph",
        "consejero",
        "presidente_consejo",
        "secretario_consejo",
        "tesorero_consejo",
      ],
      "governance.approval_requests.create": [
        "admin_ph",
        "consejero",
        "presidente_consejo",
        "secretario_consejo",
        "tesorero_consejo",
      ],
      // secretario_consejo reads and drafts but never votes (M36 matriz de papéis).
      "governance.approvals.vote": ["consejero", "presidente_consejo", "tesorero_consejo"],
      "governance.rendicion.read": [
        "accountant",
        "admin_ph",
        "consejero",
        "presidente_consejo",
        "revisor_fiscal",
        "secretario_consejo",
        "tesorero_consejo",
      ],
    });
  });

  test("every matrix entry lists only canonical role ids, without duplicates", () => {
    const canonical = new Set<string>(Object.values(Role));
    for (const roles of Object.values(PERMISSION_MATRIX)) {
      expect(new Set(roles).size).toBe(roles.length);
      for (const role of roles) expect(canonical.has(role)).toBe(true);
    }
  });

  test("hasPermission answers from the matrix alone", () => {
    expect(hasPermission([Role.CONSEJERO], PERMISSIONS.GOVERNANCE_APPROVALS_VOTE)).toBe(true);
    expect(hasPermission([Role.SECRETARIO_CONSEJO], PERMISSIONS.GOVERNANCE_APPROVALS_VOTE)).toBe(false);
    expect(hasPermission([Role.ACCOUNTANT], PERMISSIONS.GOVERNANCE_APPROVALS_READ)).toBe(true);
    expect(hasPermission([Role.ACCOUNTANT], PERMISSIONS.GOVERNANCE_APPROVALS_CREATE)).toBe(false);
    expect(hasPermission([Role.RESIDENTE], PERMISSIONS.GOVERNANCE_APPROVALS_READ)).toBe(false);
    expect(hasPermission([Role.PLATFORM_OPERATOR], PERMISSIONS.GOVERNANCE_APPROVALS_READ)).toBe(false);
    expect(rolesForPermission(PERMISSIONS.GOVERNANCE_APPROVALS_VOTE)).toEqual(
      PERMISSION_MATRIX[PERMISSIONS.GOVERNANCE_APPROVALS_VOTE],
    );
  });
});
