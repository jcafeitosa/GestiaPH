import { env } from "../env.ts";
import { errorResponse } from "./errors.ts";

export function isDevAuthEnabled(): boolean {
  return env.GESTIAPH_E0_DEV_AUTH;
}

/** E0: X-Dev-User-Id until Better Auth (ADR-001). Disabled unless GESTIAPH_E0_DEV_AUTH=1 */
export function resolveUserIdFromRequest(req: Request): string | Response {
  if (!isDevAuthEnabled()) {
    return errorResponse("unauthenticated");
  }
  const userId = req.headers.get("x-dev-user-id")?.trim();
  if (!userId) {
    return errorResponse("unauthenticated");
  }
  return userId;
}

export function isUuidV4(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
