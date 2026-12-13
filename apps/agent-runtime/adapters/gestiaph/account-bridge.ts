// GestiaPH account bridge for the desktop app (target b).
// Routes every account/session call from the fork to a platform endpoint or to a
// disabled capability. Default is deny: anything not on the allowlist is disabled.

export const CAPABILITY_UNAVAILABLE = "capability_unavailable";

export type PlatformRoute = { kind: "platform"; method: string; path: string };
export type DisabledRoute = { kind: "disabled"; method: string; path: string };
export type AccountRoute = PlatformRoute | DisabledRoute;

const KNOWN_METHODS: Record<string, true> = {
  GET: true,
  HEAD: true,
  OPTIONS: true,
  POST: true,
  PUT: true,
  PATCH: true,
  DELETE: true,
};

const PLATFORM_EXACT: ReadonlyArray<readonly [string, string]> = [
  ["GET", "/v1/me"],
  ["GET", "/v1/session/memberships"],
];

const PLATFORM_PREFIX = "/api/auth/";
const UNSUPPORTED_METHOD = "UNSUPPORTED";

export function resolveAccountRoute(method: string, rawPath: string): AccountRoute {
  const upper = method.toUpperCase();
  const verb = Object.hasOwn(KNOWN_METHODS, upper) ? upper : UNSUPPORTED_METHOD;
  const path = stripQuery(rawPath);
  if (verb === UNSUPPORTED_METHOD || !isCanonicalPath(path)) {
    return { kind: "disabled", method: verb, path };
  }
  if (PLATFORM_EXACT.some(([m, p]) => m === verb && p === path)) {
    return { kind: "platform", method: verb, path };
  }
  if (path.startsWith(PLATFORM_PREFIX)) {
    return { kind: "platform", method: verb, path };
  }
  return { kind: "disabled", method: verb, path };
}

function stripQuery(rawPath: string): string {
  const cut = rawPath.search(/[?#]/);
  return cut === -1 ? rawPath : rawPath.slice(0, cut);
}

// Refuses percent-encoding, backslashes, control characters and empty segments.
// Then requires WHATWG URL normalization to leave the path unchanged, so dot
// segments (`..`, `.`) are rejected rather than resolved into another route.
function isCanonicalPath(path: string): boolean {
  if (!path.startsWith("/") || path.includes("//") || /[%\\\u0000-\u001f]/.test(path)) return false;
  let normalized: string;
  try {
    normalized = new URL(path, "http://gestiaph.invalid").pathname;
  } catch {
    return false;
  }
  return normalized === path;
}

export function isActiveMembership(status: unknown): boolean {
  return status === "ACTIVE";
}

export function filterActiveMemberships<T extends { status: unknown }>(memberships: ReadonlyArray<T>): T[] {
  return memberships.filter(
    (membership) => typeof membership === "object" && membership !== null && isActiveMembership(membership.status),
  );
}

export function activeMembershipsFromResponse<T extends { status: unknown }>(body: unknown): T[] {
  const memberships = (body as { memberships?: unknown } | null)?.memberships;
  if (!Array.isArray(memberships)) {
    throw new Error("La respuesta de membresías de GestiaPH no es válida.");
  }
  return filterActiveMemberships(memberships as T[]);
}

export type PlatformMe = { id: string; email: string; name: string };

export type DesktopAccount = PlatformMe & {
  avatarUrl: null;
  analyticsEnabled: null;
};

export function projectPlatformMe(body: unknown): DesktopAccount {
  const record = (body ?? {}) as Partial<PlatformMe>;
  if (typeof record.id !== "string" || record.id === "" || typeof record.email !== "string" || record.email === "") {
    throw new Error("La cuenta recibida de GestiaPH no tiene identificador o correo.");
  }
  return {
    id: record.id,
    email: record.email,
    name: typeof record.name === "string" ? record.name : "",
    avatarUrl: null,
    analyticsEnabled: null,
  };
}

export type DisabledCapabilityResponse = {
  status: 501;
  body: { code: typeof CAPABILITY_UNAVAILABLE; message: string };
};

// The message never includes the method or the path: either can carry a token or an invalid verb.
export function disabledCapabilityResponse(_route: DisabledRoute): DisabledCapabilityResponse {
  return {
    status: 501,
    body: {
      code: CAPABILITY_UNAVAILABLE,
      message: "Esta función no está disponible en GestiaPH todavía.",
    },
  };
}
