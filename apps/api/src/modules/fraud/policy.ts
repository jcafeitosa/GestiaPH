// Role policy of the M53 routes. One source for the handlers (enforced) and the route catalog (documented), so the RBAC
// matrix test reads the same table the server enforces.
//
// M53 §3.1: the decision on a hold is human (ADR-019 section 3, RN-12, RN-13). No agent role exists yet (D-9), so an agent
// cannot reach these routes at all: it has no role in roles.ts, and every route below requires one of the roles listed.
import { Role, type RoleId } from "../../auth/roles.ts";

export type FraudRoute = "evaluate" | "read_holds" | "release" | "reject";

/** Evaluating an act: the people who propose or run acts with financial effect (M53 §3.1, "reter pagamento"). */
const EVALUATE_ROLES: readonly RoleId[] = [
  Role.ADMIN_PH,
  Role.DIRECTOR,
  Role.ACCOUNTANT,
  Role.PRESIDENTE_CONSEJO,
  Role.TESORERO_CONSEJO,
];

/** Reading holds: the administration, the fiscal oversight and the council members who vote (M53 §3.1, "ver alerta"). */
const READ_HOLD_ROLES: readonly RoleId[] = [
  Role.ADMIN_PH,
  Role.DIRECTOR,
  Role.ACCOUNTANT,
  Role.REVISOR_FISCAL,
  Role.PRESIDENTE_CONSEJO,
  Role.TESORERO_CONSEJO,
  Role.CONSEJERO,
  Role.SECRETARIO_CONSEJO,
];

/** Releasing a hold: only the council members, after their vote is approved (M53 §3.1, "liberar retención: consejo (AP)"). */
const RELEASE_ROLES: readonly RoleId[] = [Role.PRESIDENTE_CONSEJO, Role.TESORERO_CONSEJO, Role.CONSEJERO];

/** Rejecting a hold keeps the act from happening: the director and the council. */
const REJECT_ROLES: readonly RoleId[] = [Role.DIRECTOR, Role.PRESIDENTE_CONSEJO, Role.TESORERO_CONSEJO];

export const FRAUD_ROUTE_ROLES: Record<FraudRoute, readonly RoleId[]> = {
  evaluate: EVALUATE_ROLES,
  read_holds: READ_HOLD_ROLES,
  release: RELEASE_ROLES,
  reject: REJECT_ROLES,
};

export function roleAllowed(route: FraudRoute, roles: readonly string[]): boolean {
  const allowed = FRAUD_ROUTE_ROLES[route] as readonly string[];
  return roles.some((role) => allowed.includes(role));
}
