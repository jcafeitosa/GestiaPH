// RF-170 (#442): the central permission matrix — the single source of which roles may do what.
// Handlers and the OpenAPI catalog read role sets from here instead of repeating local allow-lists,
// so a route's documented roles can no longer drift from the roles its gate actually accepts.
// The snapshot test (permission-matrix.test.ts) pins every entry: changing access is a deliberate
// edit to this file plus its snapshot. New modules add their permissions here as they adopt it;
// modules not yet adopted (e.g. signatures, PQRS) still carry local allow-lists and migrate here
// incrementally — this file is the single source for the permissions listed below.
import { COUNCIL_SHELL_ROLES, Role, hasAnyRole, type RoleId } from "./roles.ts";

export const PERMISSIONS = {
  GOVERNANCE_APPROVALS_READ: "governance.approvals.read",
  GOVERNANCE_APPROVALS_CREATE: "governance.approvals.create",
  GOVERNANCE_APPROVAL_REQUESTS_CREATE: "governance.approval_requests.create",
  GOVERNANCE_APPROVALS_VOTE: "governance.approvals.vote",
  GOVERNANCE_RENDICION_READ: "governance.rendicion.read",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * M36 matriz de papéis (docs/specs/modulos/M36-firma-aprobaciones.md):
 * - read (approvals + rendición): council shell, admin_ph, revisor_fiscal and accountant
 *   (CEO decision 2026-12-10: the accountant prepares the accounts; it never votes or creates).
 * - create (approvals + approval-requests): council shell and admin_ph.
 * - vote: presidente_consejo, consejero, tesorero_consejo — the secretario_consejo reads the
 *   shell and drafts/convenes, but never votes.
 */
export const PERMISSION_MATRIX: Record<Permission, readonly RoleId[]> = {
  [PERMISSIONS.GOVERNANCE_APPROVALS_READ]: [
    ...COUNCIL_SHELL_ROLES,
    Role.ADMIN_PH,
    Role.REVISOR_FISCAL,
    Role.ACCOUNTANT,
  ],
  [PERMISSIONS.GOVERNANCE_APPROVALS_CREATE]: [...COUNCIL_SHELL_ROLES, Role.ADMIN_PH],
  [PERMISSIONS.GOVERNANCE_APPROVAL_REQUESTS_CREATE]: [...COUNCIL_SHELL_ROLES, Role.ADMIN_PH],
  [PERMISSIONS.GOVERNANCE_APPROVALS_VOTE]: [
    Role.PRESIDENTE_CONSEJO,
    Role.CONSEJERO,
    Role.TESORERO_CONSEJO,
  ],
  [PERMISSIONS.GOVERNANCE_RENDICION_READ]: [
    ...COUNCIL_SHELL_ROLES,
    Role.ADMIN_PH,
    Role.REVISOR_FISCAL,
    Role.ACCOUNTANT,
  ],
};

export function rolesForPermission(permission: Permission): readonly RoleId[] {
  return PERMISSION_MATRIX[permission];
}

export function hasPermission(userRoles: readonly string[], permission: Permission): boolean {
  return hasAnyRole(userRoles, PERMISSION_MATRIX[permission]);
}
