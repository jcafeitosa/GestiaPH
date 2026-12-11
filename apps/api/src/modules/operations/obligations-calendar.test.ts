// M44 calendar read: director joins the read roles (D-4), and the calendar takes an inclusive due-date range
// (from, to) as plain YYYY-MM-DD dates (D-4). Role and range answers run without a database; the filter itself
// is checked against Postgres when TEST_DATABASE_URL is set.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { listObligations, resetOperationsFixtures } from "./store.ts";
import { parseObligationRange } from "./handlers.ts";

const app = createApp();

function get(path: string, user: string): Request {
  return new Request(`http://localhost${path}`, {
    method: "GET",
    headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": user },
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

  test("a date that is not YYYY-MM-DD is invalid_date", () => {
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

describe("M44 calendar role and range answers (no database)", () => {
  test("director reads the calendar (D-4): the role gate does not answer 403", async () => {
    const res = await app.handle(get("/v1/obligations", DEV_USER_ETA));
    expect(res.status).not.toBe(403);
  });

  test("a residente is still refused with 403 forbidden_role", async () => {
    const res = await app.handle(get("/v1/obligations", DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("a malformed date answers 422 invalid_date before any database read", async () => {
    const res = await app.handle(get("/v1/obligations?from=2026-1-5", DEV_USER_ALPHA));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: "invalid_date" });
  });

  test("from after to answers 422 invalid_range before any database read", async () => {
    const res = await app.handle(get("/v1/obligations?from=2026-03-01&to=2026-02-01", DEV_USER_ALPHA));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: "invalid_range" });
  });

  test("porteria stays refused for the calendar", async () => {
    const res = await app.handle(get("/v1/obligations", DEV_USER_DELTA));
    expect(res.status).toBe(403);
  });
});

// Queries Postgres: runs only when TEST_DATABASE_URL is set.
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
describe.skipIf(!DB_TESTS)("M44 calendar range filter in Postgres", () => {
  const ctx: TenantContext = {
    userId: DEV_USER_ALPHA,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: [Role.ADMIN_PH],
  };

  test("an inclusive range returns only the obligations due inside it", async () => {
    await resetOperationsFixtures();
    // Seeded due dates: obl-001 2026-01-15, obl-004 2026-01-31, obl-003 2026-02-10, obl-002 2026-03-31.
    const january = (await listObligations(ctx, { from: "2026-01-01", to: "2026-01-31" })).map((o) => o.id);
    expect(january.sort()).toEqual(["obl-001", "obl-004"]);
  });

  test("a range with no bound returns every obligation of the coproperty", async () => {
    await resetOperationsFixtures();
    const all = await listObligations(ctx);
    expect(all.length).toBeGreaterThanOrEqual(4);
  });

  test("the range is still tenant-scoped: an empty range answers an empty list, never another coproperty's rows", async () => {
    await resetOperationsFixtures();
    const none = await listObligations(ctx, { from: "2030-01-01", to: "2030-12-31" });
    expect(none).toEqual([]);
  });
});
