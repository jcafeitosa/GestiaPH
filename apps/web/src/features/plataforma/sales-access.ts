/**
 * Sales capabilities per L0 role. Mirrors the server gates in apps/api/src/modules/platform/sales.ts
 * (pipeline: sales, operator, finance; create lead: sales, operator; move stage and win: sales only).
 * The server stays the authority; this only decides which controls the UI shows and enables.
 */
export type SalesControls = {
  canViewPipeline: boolean;
  canCreateLead: boolean;
  canMoveStage: boolean;
  canWinLead: boolean;
};

const PIPELINE_ROLES = ["platform_sales", "platform_operator", "platform_finance"] as const;
const CREATE_ROLES = ["platform_sales", "platform_operator"] as const;
const SALES_ONLY_ROLES = ["platform_sales"] as const;

export function salesControls(roles: readonly string[]): SalesControls {
  const anyOf = (allowed: readonly string[]) => allowed.some((role) => roles.includes(role));
  return {
    canViewPipeline: anyOf(PIPELINE_ROLES),
    canCreateLead: anyOf(CREATE_ROLES),
    canMoveStage: anyOf(SALES_ONLY_ROLES),
    canWinLead: anyOf(SALES_ONLY_ROLES),
  };
}
