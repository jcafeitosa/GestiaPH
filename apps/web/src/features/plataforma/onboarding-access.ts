/**
 * Onboarding capabilities per L0 role. Mirrors the server gates in apps/api/src/modules/platform/onboarding.ts:
 * reading a run: platform_operator and platform_support; starting a run, retrying a step, ticking the checklist
 * and marking ready: platform_operator only. The server stays the authority; this only decides what the UI shows.
 */
export type OnboardingControls = { canRead: boolean; canOperate: boolean };

const READ_ROLES = ["platform_operator", "platform_support"] as const;
const OPERATOR_ROLES = ["platform_operator"] as const;

export function onboardingControls(roles: readonly string[]): OnboardingControls {
  const anyOf = (allowed: readonly string[]) => allowed.some((role) => roles.includes(role));
  return { canRead: anyOf(READ_ROLES), canOperate: anyOf(OPERATOR_ROLES) };
}
