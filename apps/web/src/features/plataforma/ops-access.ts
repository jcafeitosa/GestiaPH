/**
 * Operations capabilities per L0 role. Mirrors the server gates in apps/api/src/modules/platform/ops.ts:
 * health: platform_operator, platform_support, platform_compliance;
 * open and move incidents: platform_operator, platform_support;
 * set flags and retry failed jobs: platform_operator only.
 * The server stays the authority; this only decides what the UI shows and enables.
 */
export type OpsControls = {
  canViewHealth: boolean;
  canManageIncidents: boolean;
  canSetFlag: boolean;
  canRetryJob: boolean;
};

const HEALTH_ROLES = ["platform_operator", "platform_support", "platform_compliance"] as const;
const INCIDENT_ROLES = ["platform_operator", "platform_support"] as const;
const OPERATOR_ONLY = ["platform_operator"] as const;

export function opsControls(roles: readonly string[]): OpsControls {
  const anyOf = (allowed: readonly string[]) => allowed.some((role) => roles.includes(role));
  return {
    canViewHealth: anyOf(HEALTH_ROLES),
    canManageIncidents: anyOf(INCIDENT_ROLES),
    canSetFlag: anyOf(OPERATOR_ONLY),
    canRetryJob: anyOf(OPERATOR_ONLY),
  };
}
