// M59 client accounts: pure rules (filters, reason, export allowlist). DB rules are in clients-db.test.ts.
import { describe, expect, test } from "bun:test";
import { isAccountId, parseListFilters, toClientRow, validateReason } from "./clients.ts";

describe("M59 list filters", () => {
  test("defaults to limit 50 with no status or kind filter", () => {
    const f = parseListFilters(new URL("http://x/v1/platform/clients"));
    expect(f).toEqual({ status: undefined, kind: undefined, limit: 50 });
  });

  test("accepts a known status and kind", () => {
    const f = parseListFilters(new URL("http://x/v1/platform/clients?status=suspended&kind=coproperty&limit=10"));
    expect(f).toEqual({ status: "suspended", kind: "coproperty", limit: 10 });
  });

  test("accepts status=provisioning, the state a won lead opens (M59 RN-2)", () => {
    const f = parseListFilters(new URL("http://x/v1/platform/clients?status=provisioning"));
    expect(f).toEqual({ status: "provisioning", kind: undefined, limit: 50 });
  });

  test("rejects unknown status, unknown kind and out-of-range limit", () => {
    for (const q of ["status=gone", "kind=person", "limit=0", "limit=101", "limit=abc"]) {
      const r = parseListFilters(new URL(`http://x/v1/platform/clients?${q}`));
      expect(r).toBeInstanceOf(Response);
      expect((r as Response).status).toBe(400);
    }
  });
});

describe("M59 status-change reason", () => {
  test("trims and keeps a reason of 10 to 500 characters", () => {
    expect(validateReason("  inadimplencia acordada  ")).toBe("inadimplencia acordada");
  });

  test("rejects a missing, short, or long reason with 422", () => {
    for (const raw of [undefined, 42, "corta", " ".repeat(20), "x".repeat(501)]) {
      const r = validateReason(raw);
      expect(r).toBeInstanceOf(Response);
      expect((r as Response).status).toBe(422);
    }
  });
});

describe("M59 export allowlist", () => {
  test("drops any column outside the allowlist", () => {
    const row = toClientRow({
      id: "a1",
      kind: "coproperty",
      ref_id: "b2",
      status: "active",
      plan_code: "basic",
      country_code: "CO",
      created_at: new Date("2026-12-10T12:00:00Z"),
      email: "leak@example.com",
      legal_name: "secret",
    });
    expect(Object.keys(row).sort()).toEqual(["country_code", "created_at", "id", "kind", "plan_code", "ref_id", "status"]);
    expect(row.created_at).toBe("2026-12-10T12:00:00.000Z");
  });
});

describe("M59 account id", () => {
  test("accepts a uuid and rejects anything else", () => {
    expect(isAccountId(crypto.randomUUID())).toBe(true);
    expect(isAccountId("not-a-uuid")).toBe(false);
  });
});
