// M24 vendor input and status rules (no database). Status transitions: active <-> suspended, blocked only from
// active or suspended. The transition table itself is vendors.ts; these tests pin the behaviour the routes rely on.
import { describe, expect, test } from "bun:test";
import { planVendorCreate, planVendorPatch } from "./vendor-input.ts";
import { ProveedoresRuleError, planVendorStatusChange } from "./vendors.ts";
import { countryPackFor } from "./country-pack.ts";

const CO = countryPackFor("CO")?.taxIdTypes ?? [];
const valid = { taxIdType: "NIT", taxId: "900.123.456-7", name: " Aseo Total SAS ", category: "aseo" };

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof ProveedoresRuleError) return error.code;
    throw error;
  }
  return "no_error";
}

describe("country pack (RN-2, D-5)", () => {
  test("T-4: CO accepts NIT, CC and CE, and carries COP and America/Bogota", () => {
    const pack = countryPackFor("CO");
    expect(pack?.taxIdTypes).toEqual(["NIT", "CC", "CE"]);
    expect(pack?.currency).toBe("COP");
    expect(pack?.timezone).toBe("America/Bogota");
  });

  test("a country without a pack has none (fails closed)", () => {
    expect(countryPackFor("XX")).toBeNull();
    expect(countryPackFor("constructor")).toBeNull();
  });
});

describe("vendor creation (RN-2)", () => {
  test("accepts a tax id type from the pack and normalizes name and tax id", () => {
    const plan = planVendorCreate(valid, CO);
    expect(plan.name).toBe("Aseo Total SAS");
    expect(plan.taxId).toBe("900.123.456-7");
    expect(plan.status).toBe("active");
  });

  test("T-4: refuses a tax id type that is not in the country pack", () => {
    expect(codeOf(() => planVendorCreate({ ...valid, taxIdType: "RUT" }, CO))).toBe("TAX_ID_TYPE_NOT_ALLOWED");
  });

  test("refuses an empty pack (no tax id type can be valid)", () => {
    expect(codeOf(() => planVendorCreate(valid, []))).toBe("INVALID_INPUT");
  });

  test("refuses a tax id with characters outside the generic shape", () => {
    expect(codeOf(() => planVendorCreate({ ...valid, taxId: "900 123" }, CO))).toBe("INVALID_INPUT");
  });

  test("name and category are required", () => {
    expect(codeOf(() => planVendorCreate({ ...valid, name: "   " }, CO))).toBe("INVALID_INPUT");
    expect(codeOf(() => planVendorCreate({ ...valid, category: "" }, CO))).toBe("INVALID_INPUT");
  });

  test("contact e-mail is shape-checked and optional", () => {
    expect(planVendorCreate({ ...valid, contactEmail: "  " }, CO).contactEmail).toBeNull();
    expect(planVendorCreate({ ...valid, contactEmail: "a@b.co" }, CO).contactEmail).toBe("a@b.co");
    expect(codeOf(() => planVendorCreate({ ...valid, contactEmail: "no-arroba" }, CO))).toBe("INVALID_INPUT");
  });
});

describe("vendor status transitions (RN-9)", () => {
  test("T-12: active to suspended needs a reason", () => {
    expect(codeOf(() => planVendorStatusChange({ from: "active", to: "suspended", reason: null }))).toBe("REASON_REQUIRED");
    expect(codeOf(() => planVendorStatusChange({ from: "active", to: "suspended", reason: "   " }))).toBe("REASON_REQUIRED");
    const change = planVendorStatusChange({ from: "active", to: "suspended", reason: "  póliza vencida " });
    expect(change).toEqual({ status: "suspended", reason: "póliza vencida" });
  });

  test("suspended back to active is allowed and carries no reason", () => {
    expect(planVendorStatusChange({ from: "suspended", to: "active", reason: null })).toEqual({
      status: "active",
      reason: null,
    });
  });

  test("T-12: active to blocked and suspended to blocked need a reason", () => {
    expect(planVendorStatusChange({ from: "active", to: "blocked", reason: "fraude" }).status).toBe("blocked");
    expect(planVendorStatusChange({ from: "suspended", to: "blocked", reason: "fraude" }).status).toBe("blocked");
    expect(codeOf(() => planVendorStatusChange({ from: "suspended", to: "blocked", reason: "" }))).toBe("REASON_REQUIRED");
  });

  test("T-14: blocked has no exit through the status change (only the unblock route leaves it)", () => {
    for (const to of ["active", "suspended"]) {
      expect(codeOf(() => planVendorStatusChange({ from: "blocked", to, reason: "x" }))).toBe("INVALID_TRANSITION");
    }
  });

  test("a status cannot be set to itself", () => {
    expect(codeOf(() => planVendorStatusChange({ from: "active", to: "active", reason: null }))).toBe("INVALID_TRANSITION");
  });

  test("onboarding statuses of the core are not reachable from a persisted vendor", () => {
    expect(codeOf(() => planVendorStatusChange({ from: "active", to: "draft", reason: null }))).toBe("INVALID_TRANSITION");
    expect(codeOf(() => planVendorStatusChange({ from: "draft", to: "active", reason: null }))).toBe("INVALID_TRANSITION");
  });

  test("an unknown status is an input error", () => {
    expect(codeOf(() => planVendorStatusChange({ from: "active", to: "archivado", reason: null }))).toBe("INVALID_INPUT");
  });
});

describe("vendor PATCH plan", () => {
  test("a field-only patch plans no status change", () => {
    const plan = planVendorPatch({ status: "active" }, { contactPhone: "300" });
    expect(plan.fields).toEqual({ contactPhone: "300" });
    expect(plan.statusChange).toBeNull();
  });

  test("a status patch carries the previous status and the reason", () => {
    const plan = planVendorPatch({ status: "active" }, { status: "suspended", statusReason: "incumplimiento" });
    expect(plan.previousStatus).toBe("active");
    expect(plan.statusChange).toEqual({ status: "suspended", reason: "incumplimiento" });
  });

  test("T-12: a suspension without a reason fails before any write", () => {
    expect(codeOf(() => planVendorPatch({ status: "active" }, { status: "suspended" }))).toBe("REASON_REQUIRED");
  });

  test("a reason without a status change is refused", () => {
    expect(codeOf(() => planVendorPatch({ status: "active" }, { statusReason: "x" }))).toBe("INVALID_INPUT");
  });

  test("null clears a contact field", () => {
    expect(planVendorPatch({ status: "active" }, { contactEmail: null }).fields.contactEmail).toBeNull();
  });
});
