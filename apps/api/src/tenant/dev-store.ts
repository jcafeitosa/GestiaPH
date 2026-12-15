import type { ActiveCopropertySession, MembershipRecord } from "./types.ts";

/** E0 in-memory fixtures; replaced by PostgreSQL + Better Auth in E0.2 */
export const DEV_MANAGEMENT_COMPANY_ID = "11111111-1111-4111-8111-111111111111";
export const DEV_COPROPERTY_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const DEV_COPROPERTY_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const DEV_USER_ALPHA = "00000000-0000-4000-8000-000000000001";
export const DEV_USER_BETA = "00000000-0000-4000-8000-000000000002";
export const DEV_USER_GAMMA = "00000000-0000-4000-8000-000000000003";
export const DEV_USER_DELTA = "00000000-0000-4000-8000-000000000004";
export const DEV_USER_EPSILON = "00000000-0000-4000-8000-000000000005";
export const DEV_USER_ZETA = "00000000-0000-4000-8000-000000000006";
export const DEV_USER_ETA = "00000000-0000-4000-8000-000000000007";
// CEO 2026-12-10: dev users for the staff and accountant roles (no real credentials; dev auth only).
export const DEV_USER_THETA = "00000000-0000-4000-8000-000000000008";
export const DEV_USER_IOTA = "00000000-0000-4000-8000-000000000009";
// M12 PR 1: security supervisor for POST /v1/access/doors/:id/unlock (dev auth only; no DB membership yet).
export const DEV_USER_KAPPA = "00000000-0000-4000-8000-00000000000a";
// M36 envelope: second council signer (secretario_consejo) so the sequential turn and multi-signer flow have two
// distinct people in coproperty A.
export const DEV_USER_LAMBDA = "00000000-0000-4000-8000-00000000000b";
// RF-115 (#387): second own-scope PQRS reader (copropietario) so the resident cycle can prove one
// resident never reads another resident's case.
export const DEV_USER_MU = "00000000-0000-4000-8000-00000000000c";

const memberships: MembershipRecord[] = [
  {
    userId: DEV_USER_ALPHA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["admin_ph"],
  },
  {
    userId: DEV_USER_BETA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_B,
    roles: ["admin_ph"],
  },
  {
    userId: DEV_USER_GAMMA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["presidente_consejo", "consejero"],
  },
  {
    userId: DEV_USER_DELTA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["porteria"],
  },
  {
    userId: DEV_USER_EPSILON,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["revisor_fiscal"],
  },
  {
    userId: DEV_USER_ZETA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["residente"],
  },
  {
    userId: DEV_USER_ETA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["director"],
  },

  {
    userId: DEV_USER_THETA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["staff"],
  },
  {
    userId: DEV_USER_IOTA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["accountant"],
  },
  {
    userId: DEV_USER_KAPPA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["supervisor_seguridad"],
  },
  {
    userId: DEV_USER_LAMBDA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["secretario_consejo"],
  },
  {
    userId: DEV_USER_MU,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["copropietario"],
  },
];

const activeSessions = new Map<string, ActiveCopropertySession>();

export function listMembershipsForUser(userId: string): MembershipRecord[] {
  return memberships.filter((m) => m.userId === userId);
}

export function findMembership(
  userId: string,
  copropertyId: string,
): MembershipRecord | undefined {
  return memberships.find(
    (m) => m.userId === userId && m.copropertyId === copropertyId,
  );
}

export function setActiveCoproperty(
  userId: string,
  copropertyId: string,
): ActiveCopropertySession | null {
  const membership = findMembership(userId, copropertyId);
  if (!membership) return null;
  const session: ActiveCopropertySession = {
    userId,
    copropertyId,
    managementCompanyId: membership.managementCompanyId,
    updatedAt: new Date().toISOString(),
  };
  activeSessions.set(userId, session);
  return session;
}

export function getActiveCoproperty(userId: string): ActiveCopropertySession | null {
  return activeSessions.get(userId) ?? null;
}

/** Test-only reset */
export function resetDevTenantStore(): void {
  activeSessions.clear();
}