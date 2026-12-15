import { describe, expect, test } from "bun:test";
import { errorBodySchema } from "@gestiaph/contracts/errors";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  resetDevTenantStore,
} from "../tenant/dev-store.ts";
import { OPENBOT_TOOL_IDS } from "../integrations/openbot/tools.ts";
import { ROUTE_CATALOG } from "./catalog.ts";

// Cross-tenant contract for every catalog route with access "tenant" (devOnly excluded).
//
// Each route is called by a dev user who is admin_ph of one coproperty but sends the header of the other one
// (ALPHA -> B, BETA -> A). tenant/guard.ts must answer 403 forbidden_coproperty before any handler logic runs.
// A malformed X-Coproperty-Id must answer 400 invalid_coproperty_id, a missing one 400 missing_coproperty_id.
//
// Path parameters are v4 uuids. The two OpenBot tool routes take a :toolId that must be on the allowlist
// (OPENBOT_TOOL_IDS); an unknown id is refused with 404 before the guard runs. Those routes are probed with an
// allowlisted id so the guard is actually reached, and a separate test pins the unknown-id ordering.
//
// KNOWN_GAPS lists routes whose response under the probes is not the contract above. Each entry pins the exact
// observed status and error code for every probe, with the reason, so the gap stays visible and cannot widen
// silently. The gap tests are not skipped.

/** A v4 uuid used for every path parameter. */
const PARAM_UUID = "7f3c1d2e-5a6b-4c8d-9e0f-1a2b3c4d5e6f";

type Observed = { status: number; error?: string };

/**
 * Routes where the membership check is not the first thing that answers. Observed under dev auth:
 * - POST /v1/memberships/invitations: handleCreateInvitation returns 501 dev_auth_unsupported when dev auth is
 *   on, before requireTenantContext runs. The membership check (403 forbidden_coproperty) is therefore not
 *   exercised here; it runs only under Better Auth (production), which this suite cannot reach.
 */
const KNOWN_GAPS: Record<string, { reason: string; cross: Observed; malformed: Observed; missing: Observed }> = {
  "POST /v1/memberships/invitations": {
    reason: "dev auth short-circuits with 501 before the membership check; production path not covered here",
    cross: { status: 501, error: "dev_auth_unsupported" },
    malformed: { status: 501, error: "dev_auth_unsupported" },
    missing: { status: 501, error: "dev_auth_unsupported" },
  },
  "POST /v1/memberships/invitations/batch-by-unit": {
    reason: "dev auth short-circuits with 501 before the membership check; production path not covered here",
    cross: { status: 501, error: "dev_auth_unsupported" },
    malformed: { status: 501, error: "dev_auth_unsupported" },
    missing: { status: 501, error: "dev_auth_unsupported" },
  },
};

type TenantRoute = { key: string; method: string; path: string };

const TOOL_ROUTE_PARAM = ":toolId";

const TENANT_ROUTES: TenantRoute[] = Object.entries(ROUTE_CATALOG)
  .filter(([, meta]) => meta.access === "tenant" && meta.devOnly !== true)
  .map(([key]) => {
    const [method = "", route = ""] = key.split(" ");
    const path = route.replace(/:[A-Za-z_]+/g, (param) =>
      param === TOOL_ROUTE_PARAM ? OPENBOT_TOOL_IDS[0] : PARAM_UUID,
    );
    return { key, method, path };
  });

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

async function call(
  app: ReturnType<typeof createApp>,
  route: TenantRoute,
  headers: Record<string, string>,
): Promise<Observed> {
  const init: RequestInit = { method: route.method, headers: { ...headers } };
  if (WRITE_METHODS.has(route.method)) {
    (init.headers as Record<string, string>)["content-type"] = "application/json";
    init.body = "{}";
  }
  const res = await app.handle(new Request(`http://localhost${route.path}`, init));
  const body: unknown = await res.json().catch(() => undefined);
  if (res.status >= 400) {
    // Every non-2xx answer of a tenant route is the common error body, with a Spanish message.
    const parsed = errorBodySchema.safeParse(body);
    expect(parsed.success, `not the error body format (${route.key}, status ${res.status}): ${JSON.stringify(body)}`).toBe(true);
    expect(typeof (body as { message?: unknown }).message, `missing message (${route.key})`).toBe("string");
  }
  return { status: res.status, error: (body as { error?: string } | undefined)?.error };
}

const FORBIDDEN: Observed = { status: 403, error: "forbidden_coproperty" };
const MALFORMED: Observed = { status: 400, error: "invalid_coproperty_id" };
const MISSING: Observed = { status: 400, error: "missing_coproperty_id" };

// Needs Postgres: runInRequestTx opens a transaction before the guard runs. Gated like the RLS suites; CI sets TEST_DATABASE_URL.
describe.skipIf((process.env.TEST_DATABASE_URL ?? "") === "")("tenant routes: coproperty membership guard", () => {
  test("the catalog declares tenant routes", () => {
    expect(TENANT_ROUTES.length).toBeGreaterThan(0);
  });

  for (const route of TENANT_ROUTES) {
    const gap = KNOWN_GAPS[route.key];
    if (gap) continue;

    test(`${route.key}: admin_ph of A sending B (and B sending A) is 403 forbidden_coproperty`, async () => {
      resetDevTenantStore();
      const app = createApp();
      expect(
        await call(app, route, { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_B }),
      ).toEqual(FORBIDDEN);
      expect(
        await call(app, route, { "x-dev-user-id": DEV_USER_BETA, "x-coproperty-id": DEV_COPROPERTY_A }),
      ).toEqual(FORBIDDEN);
    });

    test(`${route.key}: malformed X-Coproperty-Id is 400 invalid_coproperty_id`, async () => {
      resetDevTenantStore();
      const app = createApp();
      expect(
        await call(app, route, { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": "not-a-uuid" }),
      ).toEqual(MALFORMED);
    });

    test(`${route.key}: missing X-Coproperty-Id is 400 missing_coproperty_id`, async () => {
      resetDevTenantStore();
      const app = createApp();
      expect(await call(app, route, { "x-dev-user-id": DEV_USER_ALPHA })).toEqual(MISSING);
    });
  }

  for (const [key, gap] of Object.entries(KNOWN_GAPS)) {
    test(`KNOWN_GAPS ${key} (pinned, ${gap.reason})`, async () => {
      resetDevTenantStore();
      const route = TENANT_ROUTES.find((r) => r.key === key);
      expect(route).toBeDefined();
      const app = createApp();
      expect(
        await call(app, route as TenantRoute, { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_B }),
      ).toEqual(gap.cross);
      expect(await call(app, route as TenantRoute, { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": "not-a-uuid" })).toEqual(
        gap.malformed,
      );
      expect(await call(app, route as TenantRoute, { "x-dev-user-id": DEV_USER_ALPHA })).toEqual(gap.missing);
    });
  }

  test("OpenBot tool routes: an unknown toolId is 404 unknown_tool before the guard runs (ordering, pinned)", async () => {
    resetDevTenantStore();
    const app = createApp();
    for (const key of ["POST /v1/agents/tool/:toolId", "POST /v1/integrations/openbot/tool/:toolId"]) {
      const [, template = ""] = key.split(" ");
      const route: TenantRoute = { key, method: "POST", path: template.replace(TOOL_ROUTE_PARAM, "not_a_tool") };
      expect(
        await call(app, route, { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_B }),
      ).toEqual({ status: 404, error: "unknown_tool" });
    }
  });
});
