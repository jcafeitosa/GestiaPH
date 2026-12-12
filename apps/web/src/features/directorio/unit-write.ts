import type { Role } from "../types.ts";

/**
 * Unit write roles (CEO decision 2026-12-10). Mirrors unitWriteContext in apps/api/src/modules/directorio/handlers.ts:
 * create, update and import units need admin_ph or director. Persons and coefficients stay admin_ph only (not here).
 */
export const UNIT_WRITE_ROLES: readonly Role[] = ["admin_ph", "director"];

export function canWriteUnits(roles: readonly string[]): boolean {
  return roles.some((role) => (UNIT_WRITE_ROLES as readonly string[]).includes(role));
}
