import { hasAnyRole, Role } from "../../auth/roles.ts";

/**
 * Roles that may read the PQRS cases of a coproperty. Shared by the REST routes and the OpenBot tools so both
 * apply the same gate.
 *
 * Read (list and read-one) is limited to roles that handle or oversee every case of the coproperty.
 * Residente and copropietario are left out on purpose (spec M5 C-1): the pqrs table has no requester
 * column yet, so the API cannot tell a resident's own case from a neighbour's, and the subject carries
 * personal data. Owner-scoped reads for residents return once D-4 is decided and the requester link exists.
 */
export const PQRS_READ_ROLES: readonly string[] = [
  Role.ADMIN_PH,
  Role.STAFF,
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
];

export function canReadPqrsCases(userRoles: readonly string[]): boolean {
  return hasAnyRole(userRoles, PQRS_READ_ROLES);
}
