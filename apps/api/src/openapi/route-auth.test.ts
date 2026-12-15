import { describe, expect, test } from "bun:test";
import { errorBodySchema } from "@gestiaph/contracts/errors";
import { createApp } from "../app.ts";
import { OPENBOT_TOOL_IDS } from "../integrations/openbot/tools.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
  findMembership,
} from "../tenant/dev-store.ts";
import { ROUTE_CATALOG } from "./catalog.ts";
import type { RouteKey, RouteMeta } from "./types.ts";

// Auth contract over the whole route catalog, with no database. The suite runs under the test preload
// (GESTIAPH_E0_DEV_AUTH=1), so the dev store answers memberships in memory. Only the dev users of coproperty A
// are used. Routes whose handler touches the database before the auth check cannot be asserted here: they are
// listed in KNOWN_GAPS with a reason and reported as todo, so the gap stays visible without failing the suite.

const UUID = "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c";
/** With a database (CI, TEST_DATABASE_URL) the gaps below are asserted for real; without one they stay todo. */
const HAS_DB = (process.env.TEST_DATABASE_URL ?? "") !== "";
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH"]);

/** Routes whose handler opens a database transaction (runInRequestTx) before it checks credentials. */
const DB_BEFORE_AUTH =
  "runInRequestTx opens a DB transaction before the auth check; this suite has no database (500 internal)";

type GapCheck = "401" | "403_role";

/**
 * Route key -> the checks this suite cannot assert, with the reason. Observed without a database: 500 internal.
 * Each entry is a real ordering gap (DB before auth), not a missing credential check: with a database the
 * handler would reach the auth step. Remove an entry once its handler resolves credentials before the DB.
 */
/** Gaps that stay with a database: the check is not reachable through this generic suite. */
const PERMANENT_GAPS: Record<RouteKey, { checks: GapCheck[]; reason: string }> = {
  "POST /v1/memberships/invitations": { checks: ["401", "403_role"], reason: "returns 501 dev_auth_unsupported under dev auth; covered by tenant/invitations tests on the Better Auth path" },
  "POST /v1/memberships/invitations/batch-by-unit": { checks: ["401", "403_role"], reason: "returns 501 dev_auth_unsupported under dev auth; covered by tenant/invitations-batch-db tests on the Better Auth path" },
  "POST /v1/memberships/invitations/accept": { checks: ["401"], reason: "returns 501 dev_auth_unsupported under dev auth; needs the Better Auth path" },
  "POST /v1/calls/token": { checks: ["403_role"], reason: "validates the room kind (422) before the per-kind role grant; role rule lives in livekit/rooms.ts" },
  "POST /v1/calls/recording/consent": { checks: ["403_role"], reason: "validates the room (422) before the role check; needs a real room fixture" },
  "POST /v1/calls/recording/start": { checks: ["403_role"], reason: "validates the room (422) before the role check; needs a real room fixture" },
  // Documents: the handler loads the asset (404 for an unknown id) or parses the multipart body (422 for a JSON body)
  // before its capability check. This suite probes a random id with a JSON body, so the 403 is not reachable here.
  "POST /v1/documents/assets": { checks: ["403_role"], reason: "parses the multipart body (422) before the category role check; suite sends JSON" },
  "DELETE /v1/documents/assets/:id": { checks: ["403_role"], reason: "loads the asset (404 for an unknown id) before the archive role check" },
  "POST /v1/documents/assets/:id/versions": { checks: ["403_role"], reason: "loads the asset (404) and parses the body (422) before the edit role check" },
  "POST /v1/documents/assets/:id/submit-review": { checks: ["403_role"], reason: "loads the asset (404 for an unknown id) before the edit role check" },
  "POST /v1/documents/assets/:id/return-draft": { checks: ["403_role"], reason: "loads the asset (404 for an unknown id) before the edit role check" },
  "POST /v1/documents/assets/:id/approve": { checks: ["403_role"], reason: "loads the asset (404) before the approve role check" },
  "POST /v1/documents/assets/:id/publish": { checks: ["403_role"], reason: "loads the asset (404) before the publish role check" },
  "POST /v1/documents/assets/:id/archive": { checks: ["403_role"], reason: "loads the asset (404 for an unknown id) before the archive role check" },
  "GET /v1/documents/assets/:id/access-log": { checks: ["403_role"], reason: "loads the asset (404 for an unknown id) before the log role check" },
  "POST /v1/documents/assets/:id/signature-requests": { checks: ["403_role"], reason: "loads the asset (404 for an unknown id) before the admin_ph check" },
};

function gapFor(key: RouteKey, check: GapCheck): { checks: GapCheck[]; reason: string } | undefined {
  const permanent = PERMANENT_GAPS[key];
  if (permanent?.checks.includes(check)) return permanent;
  return HAS_DB ? undefined : KNOWN_GAPS[key];
}

const KNOWN_GAPS: Record<RouteKey, { checks: GapCheck[]; reason: string }> = {
  "POST /v1/memberships/invitations": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/memberships/invitations/batch-by-unit": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/memberships/invitations/accept": { checks: ["401"], reason: DB_BEFORE_AUTH },
  "GET /v1/tenant/ping": { checks: ["401"], reason: DB_BEFORE_AUTH },
  "POST /v1/calls/token": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/calls/walkie/channels": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/calls/recording/consent": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/calls/recording/start": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/security/alerts": { checks: ["401"], reason: DB_BEFORE_AUTH },
  "GET /v1/pqrs": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/pqrs": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/pqrs/:id": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/units": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/units": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "PATCH /v1/units/:id": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/persons": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/persons": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/onboarding/imports": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/coefficients/current": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/coefficients/versions": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/wifi/credentials": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/wifi/credentials": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "PUT /v1/wifi/credentials/:id/password": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "DELETE /v1/wifi/credentials/:id": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/wifi/guest-password": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/oncall-contacts": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/oncall-contacts": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "PATCH /v1/oncall-contacts/:id": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "DELETE /v1/oncall-contacts/:id": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/intranet/posts": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/intranet/posts/manage": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/intranet/posts": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "PATCH /v1/intranet/posts/:id": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/intranet/events": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/intranet/events": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "PATCH /v1/intranet/events/:id": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "PUT /v1/intranet/events/:id/rsvp": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/intranet/events/:id/ics": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/agents/mcp": { checks: ["401"], reason: DB_BEFORE_AUTH },
  "POST /v1/convivencia/cases": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/convivencia/cases/:id": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/convivencia/cases/:id/events": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "GET /v1/convivencia/cases/:id/fine-proposal": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/convivencia/cases/:id/notify": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/convivencia/cases/:id/descargos": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/convivencia/cases/:id/committee": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/convivencia/cases/:id/decision": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/convivencia/cases/:id/appeal": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/convivencia/cases/:id/appeal/resolve": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
  "POST /v1/convivencia/cases/:id/close": { checks: ["401", "403_role"], reason: DB_BEFORE_AUTH },
};

/** Dev users of coproperty A, in the order tried for role-denial cases. */
const ROLE_CANDIDATES = [
  DEV_USER_ETA,
  DEV_USER_ALPHA,
  DEV_USER_GAMMA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_ZETA,
  DEV_USER_THETA,
  DEV_USER_IOTA,
] as const;

function pathFor(key: RouteKey): string {
  const path = key.slice(key.indexOf(" ") + 1);
  return path.replace(/:(\w+)/g, (_, name: string) => {
    if (name === "toolId") return OPENBOT_TOOL_IDS[0] ?? "placeholder";
    if (name === "id" || name === "coproperty_id") return UUID;
    return "placeholder";
  });
}

/**
 * MCP endpoints answer 401 with a JSON-RPC error object (-32001). That is the protocol, not the error body format,
 * so those routes are asserted on their JSON-RPC shape instead.
 */
const JSON_RPC_ROUTES: ReadonlySet<string> = new Set(
  Object.keys(ROUTE_CATALOG).filter((key) => key.endsWith("/mcp")),
);

async function expectJsonRpcUnauthorized(response: Response): Promise<void> {
  const body: unknown = await response.json().catch(() => undefined);
  expect(body, `not a JSON-RPC error (status ${response.status})`).toMatchObject({
    jsonrpc: "2.0",
    error: { code: -32001, message: "Unauthorized" },
    id: null,
  });
}

/** Every non-2xx answer carries the common error body: a snake_case code and a Spanish message. */
async function expectErrorBody(response: Response): Promise<{ error: string; message?: string }> {
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = errorBodySchema.safeParse(body);
  expect(parsed.success, `not the error body format (status ${response.status}): ${JSON.stringify(body)}`).toBe(true);
  if (!parsed.success) throw new Error("unreachable: the assertion above failed");
  expect(typeof parsed.data.message, `missing message (status ${response.status})`).toBe("string");
  return parsed.data as { error: string; message?: string };
}

function methodFor(key: RouteKey): string {
  return key.slice(0, key.indexOf(" "));
}

function buildRequest(key: RouteKey, headers: Record<string, string> = {}): Request {
  const method = methodFor(key);
  const init: RequestInit = { method, headers: { ...headers } };
  if (WRITE_METHODS.has(method)) {
    (init.headers as Record<string, string>)["content-type"] = "application/json";
    init.body = "{}";
  }
  return new Request(`http://localhost${pathFor(key)}`, init);
}

/** First candidate whose coproperty-A roles share nothing with the route roles, or null. */
function disjointUser(roles: readonly string[]): { userId: string; roles: string[] } | null {
  for (const userId of ROLE_CANDIDATES) {
    const membership = findMembership(userId, DEV_COPROPERTY_A);
    if (!membership) continue;
    if (membership.roles.every((r) => !roles.includes(r))) {
      return { userId, roles: [...membership.roles] };
    }
  }
  return null;
}

const app = createApp();

const authRoutes = Object.entries(ROUTE_CATALOG).filter(
  (entry): entry is [RouteKey, RouteMeta] =>
    (entry[1].access === "tenant" || entry[1].access === "platform" || entry[1].access === "session") &&
    !methodFor(entry[0]).startsWith("ALL"),
);

describe("route auth: no credentials -> 401", () => {
  for (const [key, meta] of authRoutes) {
    const gap = gapFor(key, "401");
    const name = `${key} (${meta.access}) answers 401 without credentials`;
    if (gap?.checks.includes("401")) {
      test.todo(`${name} [KNOWN GAP: ${gap.reason}]`);
      continue;
    }
    test(name, async () => {
      const response = await app.handle(buildRequest(key));
      expect(response.status).toBe(401);
      if (JSON_RPC_ROUTES.has(key)) {
        await expectJsonRpcUnauthorized(response);
        return;
      }
      expect((await expectErrorBody(response)).error).toBe("unauthenticated");
    });
  }
});

describe("route auth: wrong role in coproperty A -> 403 forbidden_role", () => {
  const roleRoutes = authRoutes.filter(([, meta]) => meta.access === "tenant" && (meta.roles?.length ?? 0) > 0);
  for (const [key, meta] of roleRoutes) {
    const roles = meta.roles ?? [];
    const user = disjointUser(roles);
    const gap = gapFor(key, "403_role");
    if (user === null) {
      if (key === "GET /v1/billing/my-account") {
        // Every tenant role is allowed on this route, so no coproperty-A member can be role-disjoint.
        // Assert the membership denial instead: DEV_USER_BETA is only a member of coproperty B, and
        // requireTenantContext (the handler's only auth step) answers 403 forbidden_coproperty before any DB work.
        test(`${key} denies non-member of coproperty A (member only of coproperty B) -> 403 forbidden_coproperty`, async () => {
          const response = await app.handle(
            buildRequest(key, { "x-dev-user-id": DEV_USER_BETA, "x-coproperty-id": DEV_COPROPERTY_A }),
          );
          expect(response.status).toBe(403);
          expect((await expectErrorBody(response)).error).toBe("forbidden_coproperty");
        });
        continue;
      }
      // No dev user of coproperty A is outside these roles: nothing to assert for this route.
      test.skip(`${key} role denial: no disjoint dev user in coproperty A for roles [${roles.join(", ")}]`, () => {});
      continue;
    }
    const name = `${key} denies ${user.roles.join("+")} (roles [${roles.join(", ")}])`;
    if (gap?.checks.includes("403_role")) {
      test.todo(`${name} [KNOWN GAP: ${gap.reason}]`);
      continue;
    }
    test(name, async () => {
      const response = await app.handle(
        buildRequest(key, { "x-dev-user-id": user.userId, "x-coproperty-id": DEV_COPROPERTY_A }),
      );
      expect(response.status).toBe(403);
      expect((await expectErrorBody(response)).error).toBe("forbidden_role");
    });
  }
});

describe("route auth: KNOWN_GAPS stay in the catalog", () => {
  test("every KNOWN_GAPS key is a catalog route", () => {
    for (const key of Object.keys(KNOWN_GAPS)) {
      expect(ROUTE_CATALOG[key]).toBeDefined();
    }
  });
});
