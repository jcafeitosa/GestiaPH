/** Dev-only headers for GESTIAPH_E0_DEV_AUTH (ADR-009). */
const USER_KEY = "gestiaph_dev_user_id";
const COPROPERTY_KEY = "gestiaph_coproperty_id";

export const DEFAULT_DEV_USER =
  "00000000-0000-4000-8000-000000000003";
export const DEFAULT_DEV_COPROPERTY =
  "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

export function readDevSession(): {
  userId: string;
  copropertyId: string;
} {
  return {
    userId: localStorage.getItem(USER_KEY) ?? DEFAULT_DEV_USER,
    copropertyId:
      localStorage.getItem(COPROPERTY_KEY) ?? DEFAULT_DEV_COPROPERTY,
  };
}

export function writeDevSession(userId: string, copropertyId: string): void {
  localStorage.setItem(USER_KEY, userId.trim());
  localStorage.setItem(COPROPERTY_KEY, copropertyId.trim());
}

export function devAuthHeaders(): HeadersInit {
  const { userId, copropertyId } = readDevSession();
  return {
    "X-Dev-User-Id": userId,
    "X-Coproperty-Id": copropertyId,
  };
}