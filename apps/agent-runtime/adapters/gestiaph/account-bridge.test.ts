import { describe, expect, it } from "bun:test";
import {
  CAPABILITY_UNAVAILABLE,
  activeMembershipsFromResponse,
  disabledCapabilityResponse,
  filterActiveMemberships,
  isActiveMembership,
  projectPlatformMe,
  resolveAccountRoute,
  type DisabledRoute,
} from "./account-bridge";

describe("projectPlatformMe", () => {
  it("adds the nullable fields the desktop account decoder requires", () => {
    expect(projectPlatformMe({ id: "usr_001", email: "ana@example.test", name: "Ana" })).toEqual({
      id: "usr_001",
      email: "ana@example.test",
      name: "Ana",
      avatarUrl: null,
      analyticsEnabled: null,
    });
  });

  it("refuses a response without id or email instead of showing an empty account", () => {
    expect(() => projectPlatformMe({ name: "Ana" })).toThrow(/no tiene identificador o correo/);
    expect(() => projectPlatformMe(null)).toThrow(/no tiene identificador o correo/);
  });
});

describe("isActiveMembership and filterActiveMemberships", () => {
  it("accepts only the platform's uppercase ACTIVE status", () => {
    expect(isActiveMembership("ACTIVE")).toBe(true);
    expect(isActiveMembership("active")).toBe(false);
    expect(isActiveMembership(" ACTIVE")).toBe(false);
    expect(isActiveMembership(undefined)).toBe(false);
  });

  it("keeps ACTIVE memberships and drops inactive or unlinked ones", () => {
    const kept = filterActiveMemberships([{ status: "ACTIVE" }, { status: "UNLINKED" }, { status: "active" }]);
    expect(kept).toEqual([{ status: "ACTIVE" }]);
  });
});

describe("activeMembershipsFromResponse", () => {
  it("returns only ACTIVE memberships and removes UNLINKED from the platform response", () => {
    const body = {
      memberships: [
        { management_company_id: "mc_001", status: "ACTIVE" },
        { management_company_id: "mc_002", status: "UNLINKED" },
        { management_company_id: "mc_003", status: "SUSPENDED" },
      ],
    };
    expect(activeMembershipsFromResponse(body)).toEqual([{ management_company_id: "mc_001", status: "ACTIVE" }]);
  });

  it("refuses a response without a memberships array instead of treating it as empty access", () => {
    expect(() => activeMembershipsFromResponse({})).toThrow(/no es válida/);
    expect(() => activeMembershipsFromResponse(null)).toThrow(/no es válida/);
  });

  it("skips entries that are not objects instead of crashing", () => {
    expect(activeMembershipsFromResponse({ memberships: [null, "x", { status: "ACTIVE" }] })).toEqual([
      { status: "ACTIVE" },
    ]);
  });
});

describe("resolveAccountRoute", () => {
  it("maps GET /v1/me to the platform account endpoint", () => {
    expect(resolveAccountRoute("GET", "/v1/me")).toEqual({ kind: "platform", method: "GET", path: "/v1/me" });
  });

  it("maps GET /v1/session/memberships to the platform memberships endpoint", () => {
    expect(resolveAccountRoute("GET", "/v1/session/memberships")).toEqual({
      kind: "platform",
      method: "GET",
      path: "/v1/session/memberships",
    });
  });

  it("accepts a lowercase method name", () => {
    expect(resolveAccountRoute("get", "/v1/me").kind).toBe("platform");
  });

  it("maps any known method under /api/auth/ to the Better Auth handler", () => {
    expect(resolveAccountRoute("POST", "/api/auth/sign-in/email").kind).toBe("platform");
    expect(resolveAccountRoute("GET", "/api/auth/get-session").kind).toBe("platform");
    expect(resolveAccountRoute("OPTIONS", "/api/auth/get-session").kind).toBe("platform");
  });

  it("disables a POST to /v1/me, which the platform does not serve", () => {
    expect(resolveAccountRoute("POST", "/v1/me").kind).toBe("disabled");
  });

  it("disables each sign-in, account-edit, team, mobile and remote call the platform does not serve", () => {
    const unserved = [
      ["POST", "/v1/auth/email/start"],
      ["POST", "/v1/auth/email/verify"],
      ["POST", "/v1/auth/company/start"],
      ["POST", "/v1/auth/company/exchange"],
      ["POST", "/v1/auth/logout"],
      ["PATCH", "/v1/me/profile"],
      ["GET", "/v1/me/analytics"],
      ["PATCH", "/v1/me/chat-color"],
      ["POST", "/v1/team-auth/ticket"],
      ["POST", "/v1/mobile-auth/ticket"],
      ["GET", "/v2/remote/hosts"],
    ] as const;
    for (const [method, path] of unserved) {
      expect(resolveAccountRoute(method, path).kind).toBe("disabled");
    }
  });

  it("disables an unknown path by default instead of returning no route", () => {
    expect(resolveAccountRoute("GET", "/v1/unknown-thing").kind).toBe("disabled");
  });

  it("matches on the path alone, so a query string cannot reach a platform route", () => {
    expect(resolveAccountRoute("GET", "/v1/me?access_token=abc")).toEqual({
      kind: "platform",
      method: "GET",
      path: "/v1/me",
    });
  });

  it("never echoes a query string with a token into a disabled route", () => {
    const route = resolveAccountRoute("POST", "/v1/auth/logout?access_token=secret123");
    expect(JSON.stringify(route)).not.toContain("secret123");
  });

  it("refuses ../../ traversal that would escape /api/auth/ to another platform route", () => {
    expect(resolveAccountRoute("GET", "/api/auth/../../v1/me").kind).toBe("disabled");
    expect(resolveAccountRoute("GET", "/api/auth/../v1/me").kind).toBe("disabled");
    expect(resolveAccountRoute("GET", "/v1/me/../session/memberships").kind).toBe("disabled");
  });

  it("refuses percent-encoded dot segments in any letter case", () => {
    expect(resolveAccountRoute("GET", "/api/auth/%2e%2e/%2e%2e/v1/me").kind).toBe("disabled");
    expect(resolveAccountRoute("GET", "/api/auth/%2E%2E/%2E%2E/v1/me").kind).toBe("disabled");
    expect(resolveAccountRoute("GET", "/api/auth/%2e%2e/v1/me").kind).toBe("disabled");
  });

  it("refuses percent-encoded or empty path segments even when they decode to an allowed path", () => {
    expect(resolveAccountRoute("GET", "/v%31/me").kind).toBe("disabled");
    expect(resolveAccountRoute("GET", "/api//auth/get-session").kind).toBe("disabled");
    expect(resolveAccountRoute("GET", "/api/auth/x\\..\\..\\v1\\me").kind).toBe("disabled");
  });

  it("accepts the six allowed methods and refuses the rest, even on platform paths", () => {
    for (const verb of ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"]) {
      expect(resolveAccountRoute(verb, "/api/auth/get-session").kind).toBe("platform");
    }
    expect(resolveAccountRoute("TRACE", "/v1/me").kind).toBe("disabled");
    expect(resolveAccountRoute("CONNECT", "/api/auth/get-session").kind).toBe("disabled");
    expect(resolveAccountRoute("__proto__", "/api/auth/get-session").kind).toBe("disabled");
  });

  it("does not echo an invalid method name anywhere in the disabled route", () => {
    const route = resolveAccountRoute("TRACE", "/v1/me");
    expect(JSON.stringify(route)).not.toContain("TRACE");
    expect(JSON.stringify(disabledCapabilityResponse(route as DisabledRoute))).not.toContain("TRACE");
  });
});

describe("disabledCapabilityResponse", () => {
  const route: DisabledRoute = { kind: "disabled", method: "POST", path: "/v1/me" };

  it("answers 501 with the capability code and an es-CO message", () => {
    const response = disabledCapabilityResponse(route);
    expect(response.status).toBe(501);
    expect(response.body.code).toBe(CAPABILITY_UNAVAILABLE);
    expect(response.body.message).toContain("no está disponible");
  });

  it("never echoes a raw path, so a token in the URL cannot reach the message", () => {
    const secret: DisabledRoute = { kind: "disabled", method: "GET", path: "/v1/x?access_token=secret123" };
    expect(JSON.stringify(disabledCapabilityResponse(secret))).not.toContain("secret123");
  });
});
