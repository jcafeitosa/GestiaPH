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
//
// Explicit exception: the fiscal emisor routes (FISCAL_EMISOR_PREFLIGHT_ROUTES) run fiscalEmisorPreflight before the
// tenant transaction (app.ts), so the caller check (401) and the emisorId format (400 invalid_emisor_id) answer before
// tenant/guard.ts. The probes fill :emisorId with PARAM_UUID, which is not an emisorId, so they answer
// invalid_emisor_id. The order (auth, then format, then guard) is pinned by the "fiscal emisor routes" block below,
// with a valid emisorId that reaches the guard.

/** A v4 uuid used for every path parameter. */
const PARAM_UUID = "7f3c1d2e-5a6b-4c8d-9e0f-1a2b3c4d5e6f";
/** A valid emisorId (NIT digits, dash, prefix). It passes the format check and reaches the tenant guard. */
const VALID_EMISOR_ID = "900123456-FE";
/** An emisorId that fails the format check (legacy key with its check digit). */
const INVALID_EMISOR_ID = "900123456-7-FE";
const HAS_DB = (process.env.TEST_DATABASE_URL ?? "") !== "";

type Observed = { status: number; error?: string };

const FISCAL_EMISOR_PREFLIGHT_ROUTES: readonly string[] = [
  "GET /v1/fiscal/emisores/:emisorId/fila",
  "POST /v1/fiscal/emisores/:emisorId/fila",
  "POST /v1/fiscal/emisores/:emisorId/fila/:itemId/registro",
  "POST /v1/fiscal/emisores/:emisorId/fila/:itemId/faturar",
  "POST /v1/fiscal/emisores/:emisorId/fila/:itemId/event",
];

const FISCAL_PREFLIGHT_REASON =
  "fiscalEmisorPreflight answers 400 invalid_emisor_id before the tenant guard; the probe emisorId is not a valid emisorId (order pinned in the fiscal emisor routes block)";
const FISCAL_PREFLIGHT_OBSERVED: Observed = { status: 400, error: "invalid_emisor_id" };

/**
 * Routes where the membership check is not the first thing that answers. The fiscal emisor routes are the explicit
 * exception described above; every other route answers the generic guard denials.
 */
const KNOWN_GAPS: Record<string, { reason: string; cross: Observed; malformed: Observed; missing: Observed }> =
  Object.fromEntries(
    FISCAL_EMISOR_PREFLIGHT_ROUTES.map((key) => [
      key,
      { reason: FISCAL_PREFLIGHT_REASON, cross: FISCAL_PREFLIGHT_OBSERVED, malformed: FISCAL_PREFLIGHT_OBSERVED, missing: FISCAL_PREFLIGHT_OBSERVED },
    ]),
  );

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

// Order for the fiscal emisor routes: caller (401), then emisorId format (400 invalid_emisor_id, before any tenant
// transaction), then the tenant guard (403 forbidden_coproperty, 400 missing/invalid_coproperty_id). The first two
// steps need no database. The guard steps reach runInRequestTx and need TEST_DATABASE_URL.
describe("fiscal emisor routes: order is auth, then emisorId format, then the tenant guard", () => {
  test("the preflight exception lists every fiscal emisor route in the catalog", () => {
    const catalogRoutes = Object.keys(ROUTE_CATALOG).filter((key) => key.includes("/v1/fiscal/emisores/:emisorId/"));
    expect([...catalogRoutes].sort()).toEqual([...FISCAL_EMISOR_PREFLIGHT_ROUTES].sort());
  });

  for (const key of FISCAL_EMISOR_PREFLIGHT_ROUTES) {
    const method = key.slice(0, key.indexOf(" "));
    const pathFor = (emisorId: string): string =>
      key
        .slice(key.indexOf(" ") + 1)
        .replace(":emisorId", emisorId)
        .replace(/:itemId/g, PARAM_UUID);

    test(`${key}: without credentials the answer is 401 unauthenticated, before the emisorId is parsed`, async () => {
      resetDevTenantStore();
      const app = createApp();
      expect(
        await call(app, { key, method, path: pathFor(INVALID_EMISOR_ID) }, {}),
      ).toEqual({ status: 401, error: "unauthenticated" });
    });

    test(`${key}: an invalid emisorId is 400 invalid_emisor_id before the guard (a foreign coproperty header does not reach it)`, async () => {
      resetDevTenantStore();
      const app = createApp();
      expect(
        await call(
          app,
          { key, method, path: pathFor(INVALID_EMISOR_ID) },
          { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_B },
        ),
      ).toEqual(FISCAL_PREFLIGHT_OBSERVED);
    });

    test.skipIf(!HAS_DB)(`${key}: a valid emisorId reaches the guard: foreign coproperty is 403 forbidden_coproperty`, async () => {
      resetDevTenantStore();
      const app = createApp();
      expect(
        await call(
          app,
          { key, method, path: pathFor(VALID_EMISOR_ID) },
          { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_B },
        ),
      ).toEqual(FORBIDDEN);
    });

    test.skipIf(!HAS_DB)(`${key}: a valid emisorId without X-Coproperty-Id is 400 missing_coproperty_id`, async () => {
      resetDevTenantStore();
      const app = createApp();
      expect(
        await call(app, { key, method, path: pathFor(VALID_EMISOR_ID) }, { "x-dev-user-id": DEV_USER_ALPHA }),
      ).toEqual(MISSING);
    });
  }
});
