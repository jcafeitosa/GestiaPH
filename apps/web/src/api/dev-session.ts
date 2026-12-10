import { DEV_AUTH_BYPASS } from "@/auth/dev-auth";
/**
 * Dev-only identity header for GESTIAPH_E0_DEV_AUTH (ADR-009).
 * Inert in production builds: `devAuthHeaders` returns no headers and the dev panel does not render.
 */
const USER_KEY = "gestiaph_dev_user_id";
const DEFAULT_DEV_USER = "00000000-0000-4000-8000-000000000003";

export function readDevUserId(): string {
  return localStorage.getItem(USER_KEY) ?? DEFAULT_DEV_USER;
}

export function writeDevUserId(userId: string): void {
  localStorage.setItem(USER_KEY, userId.trim());
}

export function devAuthHeaders(): Record<string, string> {
  if (!DEV_AUTH_BYPASS) return {};
  return { "X-Dev-User-Id": readDevUserId() };
}
