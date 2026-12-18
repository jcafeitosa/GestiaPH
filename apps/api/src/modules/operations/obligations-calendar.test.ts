// M44 calendar read: director joins the read roles (D-4), and the calendar takes an inclusive due-date range
// (from, to) as plain YYYY-MM-DD dates (D-4). Role and range answers that need no database run everywhere; the
// filter and tenant scope are checked against Postgres. In CI, a missing TEST_DATABASE_URL fails the run.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { listObligations } from "./store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";
import { parseObligationRange } from "./handlers.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI || process.env.REQUIRE_DB)) {
  throw new Error("obligations-calendar.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

const app = createApp();

function get(path: string, user: string, copropertyId: string = DEV_COPROPERTY_A): Request {
  return new Request(`http://localhost${path}`, {
    method: "GET",
    headers: { "x-coproperty-id": copropertyId, "x-dev-user-id": user },
  });
}

describe("M44 calendar range parsing (pure)", () => {
  test("no parameters means no bound", () => {
    expect(parseObligationRange(new URLSearchParams())).toEqual({ ok: true, range: { from: null, to: null } });
  });

  test("a valid inclusive range passes through as plain dates", () => {
    expect(parseObligationRange(new URLSearchParams("from=2026-01-01&to=2026-01-31"))).toEqual({
      ok: true,
      range: { from: "2026-01-01", to: "2026-01-31" },
    });
  });

  test("a single bound is allowed", () => {
    expect(parseObligationRange(new URLSearchParams("from=2026-02-01"))).toEqual({
      ok: true,
      range: { from: "2026-02-01", to: null },
    });
  });

  test("a date that is not YYYY-MM-DD, or not a real day, is invalid_date", () => {
    for (const value of ["2026-1-5", "15/01/2026", "2026-13-01", "not-a-date", "2026-02-30"]) {
      const result = parseObligationRange(new URLSearchParams(`from=${value}`));
      expect(result).toMatchObject({ ok: false, code: "invalid_date" });
    }
  });

  test("from after to is invalid_range; the same day is allowed", () => {
    expect(parseObligationRange(new URLSearchParams("from=2026-03-01&to=2026-02-01"))).toMatchObject({
      ok: false,
      code: "invalid_range",
    });
    expect(parseObligationRange(new URLSearchParams("from=2026-03-01&to=2026-03-01"))).toMatchObject({ ok: true });
  });
});

describe("M44 calendar role and range answers over HTTP", () => {
  test("T-1 (D-4): a director reads the calendar and gets 200 with items", async () => {
    await resetOperationsFixtures();
    const res = await app.handle(get("/v1/obligations", DEV_USER_ETA));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ items: expect.any(Array) });
  });

  test("T-1: a residente is refused with 403 forbidden_role", async () => {
    const res = await app.handle(get("/v1/obligations", DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("T-1: porteria is refused for the calendar", async () => {
    const res = await app.handle(get("/v1/obligations", DEV_USER_DELTA));
    expect(res.status).toBe(403);
  });

  test("a malformed date answers 422 invalid_date before reading obligations", async () => {
    const res = await app.handle(get("/v1/obligations?from=2026-1-5", DEV_USER_ALPHA));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({
      error: "invalid_date",
      message: "Fecha inválida: use el formato AAAA-MM-DD.",
    });
  });

  test("from after to answers 422 invalid_range before reading obligations", async () => {
    const res = await app.handle(get("/v1/obligations?from=2026-03-01&to=2026-02-01", DEV_USER_ALPHA));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({
      error: "invalid_range",
      message: "Fechas inválidas: la fecha de fin debe ser igual o posterior a la de inicio.",
    });
  });
});

// Queries Postgres: runs only when TEST_DATABASE_URL is set.
describe.skipIf(!DB_TESTS)("M44 calendar range filter in Postgres", () => {
  const adminA: TenantContext = {
    userId: DEV_USER_ALPHA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: [Role.ADMIN_PH],
  };
  const adminB: TenantContext = { ...adminA, copropertyId: DEV_COPROPERTY_B };

  // Seeded due dates in A: obl-001 2026-01-15, obl-004 2026-01-31, obl-003 2026-02-10, obl-002 2026-03-31.
  const ids = async (ctx: TenantContext, range?: { from: string | null; to: string | null }) =>
    (await listObligations(ctx, range)).map((o) => o.id).sort();

  test("the inclusive lower bound keeps a row due on the first day of the range", async () => {
    await resetOperationsFixtures();
    expect(await ids(adminA, { from: "2026-01-15", to: "2026-01-31" })).toEqual(["obl-001", "obl-004"]);
  });

  test("the inclusive upper bound keeps a row due on the last day of the range", async () => {
    await resetOperationsFixtures();
    expect(await ids(adminA, { from: "2026-01-01", to: "2026-01-31" })).toEqual(["obl-001", "obl-004"]);
  });

  test("a single lower bound returns every obligation due on or after it", async () => {
    await resetOperationsFixtures();
    expect(await ids(adminA, { from: "2026-02-10", to: null })).toEqual(["obl-002", "obl-003"]);
  });

  test("a single upper bound returns every obligation due on or before it", async () => {
    await resetOperationsFixtures();
    expect(await ids(adminA, { from: null, to: "2026-01-31" })).toEqual(["obl-001", "obl-004"]);
  });

  test("no bound returns every obligation of the coproperty", async () => {
    await resetOperationsFixtures();
    expect(await ids(adminA)).toEqual(["obl-001", "obl-002", "obl-003", "obl-004"]);
  });

  test("tenant isolation: coproperty B never sees A's obligations, even for A's exact range", async () => {
    await resetOperationsFixtures();
    expect(await ids(adminA, { from: "2026-01-01", to: "2026-03-31" })).toHaveLength(4);
    expect(await ids(adminB, { from: "2026-01-01", to: "2026-03-31" })).toEqual([]);
    expect(await ids(adminB)).toEqual([]);
  });

  test("tenant isolation over HTTP: a user with no membership in B is refused with 403 forbidden_coproperty, never A's rows", async () => {
    await resetOperationsFixtures();
    const res = await app.handle(get("/v1/obligations?from=2026-01-01&to=2026-03-31", DEV_USER_ALPHA, DEV_COPROPERTY_B));
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error?: string; items?: unknown };
    expect(body.error).toBe("forbidden_coproperty");
    expect(body.items).toBeUndefined();
  });
});
