import { errorResponse } from "./errors.ts";

const DEV_AUTH_ENV = "GESTIAPH_E0_DEV_AUTH";

export function isDevAuthEnabled(): boolean {
  return process.env[DEV_AUTH_ENV] === "1";
}

/** E0: X-Dev-User-Id until Better Auth (ADR-001). Disabled unless GESTIAPH_E0_DEV_AUTH=1 */
export function resolveUserIdFromRequest(req: Request): string | Response {
  if (!isDevAuthEnabled()) {
    return errorResponse("unauthenticated", {
      hint: "Set GESTIAPH_E0_DEV_AUTH=1 for local tenant tests",
    });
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