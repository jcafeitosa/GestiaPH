/**
 * Canonical RBAC role ids (M2). Product copy es-CO; code English snake_case.
 * @see docs/product/personas-consejo-roles-rbac.md
 */

export const Role = {
  PLATFORM_OPERATOR: "platform_operator",
  PLATFORM_SUPPORT: "platform_support",
  PLATFORM_FINANCE: "platform_finance",
  PLATFORM_COMPLIANCE: "platform_compliance",
  PLATFORM_SALES: "platform_sales",
  /** L0 break-glass (M33 RN-2, M34 audit): approves/opens the audited session that can see full PII. */
  SUPPORT_BREAK_GLASS: "support_break_glass",
  DIRECTOR: "director",
  ADMIN_PH: "admin_ph",
  ACCOUNTANT: "accountant",
  PRESIDENTE_CONSEJO: "presidente_consejo",
  CONSEJERO: "consejero",
  TESORERO_CONSEJO: "tesorero_consejo",
  SECRETARIO_CONSEJO: "secretario_consejo",
  REVISOR_FISCAL: "revisor_fiscal",
  PORTERIA: "porteria",
  SUPERVISOR_SEGURIDAD: "supervisor_seguridad",
  STAFF: "staff",
  RESIDENTE: "residente",
  COPROPIETARIO: "copropietario",
} as const;

export type RoleId = (typeof Role)[keyof typeof Role];

/**
 * RF-170 (#442): role ids separated by the scope they act in. The three groups are disjoint and
 * together cover every RoleId — a platform role never acts inside a coproperty, and a coproperty
 * role never operates the platform. `ROLE_SCOPES` is a Record<RoleId, …>, so adding a role to
 * `Role` without naming its scope is a compile error.
 */
export type PlatformRoleId =
  | "platform_operator"
  | "platform_support"
  | "platform_finance"
  | "platform_compliance"
  | "platform_sales"
  | "support_break_glass";

export type ManagementCompanyRoleId = "director" | "admin_ph" | "accountant";

export type CopropertyRoleId =
  | "presidente_consejo"
  | "consejero"
  | "tesorero_consejo"
  | "secretario_consejo"
  | "revisor_fiscal"
  | "porteria"
  | "supervisor_seguridad"
  | "staff"
  | "residente"
  | "copropietario";

export type RoleScope = "platform" | "management_company" | "coproperty";

export const PLATFORM_ROLE_IDS: readonly PlatformRoleId[] = [
  Role.PLATFORM_OPERATOR,
  Role.PLATFORM_SUPPORT,
  Role.PLATFORM_FINANCE,
  Role.PLATFORM_COMPLIANCE,
  Role.PLATFORM_SALES,
  Role.SUPPORT_BREAK_GLASS,
];

export const MANAGEMENT_COMPANY_ROLE_IDS: readonly ManagementCompanyRoleId[] = [
  Role.DIRECTOR,
  Role.ADMIN_PH,
  Role.ACCOUNTANT,
];

export const COPROPERTY_ROLE_IDS: readonly CopropertyRoleId[] = [
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
  Role.SECRETARIO_CONSEJO,
  Role.REVISOR_FISCAL,
  Role.PORTERIA,
  Role.SUPERVISOR_SEGURIDAD,
  Role.STAFF,
  Role.RESIDENTE,
  Role.COPROPIETARIO,
];

export const ROLE_SCOPES: Record<RoleId, RoleScope> = {
  platform_operator: "platform",
  platform_support: "platform",
  platform_finance: "platform",
  platform_compliance: "platform",
  platform_sales: "platform",
  support_break_glass: "platform",
  director: "management_company",
  admin_ph: "management_company",
  accountant: "management_company",
  presidente_consejo: "coproperty",
  consejero: "coproperty",
  tesorero_consejo: "coproperty",
  secretario_consejo: "coproperty",
  revisor_fiscal: "coproperty",
  porteria: "coproperty",
  supervisor_seguridad: "coproperty",
  staff: "coproperty",
  residente: "coproperty",
  copropietario: "coproperty",
};

export function isPlatformRole(role: string): role is PlatformRoleId {
  return (PLATFORM_ROLE_IDS as readonly string[]).includes(role);
}

export function isManagementCompanyRole(role: string): role is ManagementCompanyRoleId {
  return (MANAGEMENT_COMPANY_ROLE_IDS as readonly string[]).includes(role);
}

export function isCopropertyRole(role: string): role is CopropertyRoleId {
  return (COPROPERTY_ROLE_IDS as readonly string[]).includes(role);
}

/** es-CO display labels for user-facing copy (invitation e-mail). Keys are exhaustive. */
export const ROLE_LABEL_ES_CO: Record<RoleId, string> = {
  platform_operator: "Operador de plataforma",
  platform_support: "Soporte de plataforma",
  platform_finance: "Finanzas de plataforma",
  platform_compliance: "Cumplimiento de plataforma",
  platform_sales: "Equipo comercial",
  support_break_glass: "Soporte break-glass",
  director: "Director",
  admin_ph: "Administrador PH",
  accountant: "Contador",
  presidente_consejo: "Presidente del consejo",
  consejero: "Consejero",
  tesorero_consejo: "Tesorero del consejo",
  secretario_consejo: "Secretario del consejo",
  revisor_fiscal: "Revisor fiscal",
  porteria: "Portería",
  supervisor_seguridad: "Supervisor de seguridad",
  staff: "Personal",
  residente: "Residente",
  copropietario: "Copropietario",
};

/** DB-D / council shell (M14 + M32 + M36). */
export const COUNCIL_SHELL_ROLES: readonly RoleId[] = [
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
  Role.SECRETARIO_CONSEJO,
];

export const FISCAL_OVERSIGHT_ROLES: readonly RoleId[] = [
  Role.REVISOR_FISCAL,
  Role.ACCOUNTANT,
];

export function hasAnyRole(
  userRoles: readonly string[],
  allowed: readonly string[],
): boolean {
  const set = new Set(userRoles);
  return allowed.some((r) => set.has(r));
}

export function hasCouncilShellAccess(userRoles: readonly string[]): boolean {
  return hasAnyRole(userRoles, COUNCIL_SHELL_ROLES);
}