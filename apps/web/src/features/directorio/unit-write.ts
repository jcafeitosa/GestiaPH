import type { Role } from "../types.ts";

/**
 * Unit write roles (CEO decision 2026-12-10). Mirrors unitWriteContext in apps/api/src/modules/directorio/handlers.ts:
 * create and update units need admin_ph or director. Persons and coefficients stay admin_ph only (not here).
 */
export const UNIT_WRITE_ROLES: readonly Role[] = ["admin_ph", "director"];

/**
 * Unit import roles (CTO decision 2026-12-18). Mirrors adminContext on handleImportUnits: only admin_ph imports,
 * the director does not.
 */
export const UNIT_IMPORT_ROLES: readonly Role[] = ["admin_ph"];

export function canWriteUnits(roles: readonly string[]): boolean {
  return roles.some((role) => (UNIT_WRITE_ROLES as readonly string[]).includes(role));
}

export function canImportUnits(roles: readonly string[]): boolean {
  return roles.some((role) => (UNIT_IMPORT_ROLES as readonly string[]).includes(role));
}
