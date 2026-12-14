// M62 onboarding rules without a database: idempotency key, step codes, and what blocks `ready` (RN-3).
import { describe, expect, test } from "bun:test";
import {
  isChecklistItem,
  isStepCode,
  missingForReady,
  readIdempotencyKey,
  tenantShellErrorCode,
  STEP_CODES,
  CHECKLIST_ITEMS,
} from "./onboarding.ts";

describe("M62 onboarding rules", () => {
  test("Idempotency-Key must be 8 to 128 characters", async () => {
    const ok = readIdempotencyKey(new Request("http://x", { headers: { "idempotency-key": "onb-0001-abcdef" } }));
    expect(ok).toBe("onb-0001-abcdef");
    const short = readIdempotencyKey(new Request("http://x", { headers: { "idempotency-key": "short" } }));
    expect(short).toBeInstanceOf(Response);
    expect((short as Response).status).toBe(400);
    const none = readIdempotencyKey(new Request("http://x"));
    expect(none).toBeInstanceOf(Response);
  });

  test("step and checklist codes are closed lists", () => {
    expect(isStepCode("tenant_created")).toBe(true);
    expect(isStepCode("drop_table")).toBe(false);
    expect(isChecklistItem("go_live_reviewed")).toBe(true);
    expect(isChecklistItem("free_text")).toBe(false);
  });

  test("T-3 / RN-3: nothing done means everything is missing", () => {
    const missing = missingForReady([], []);
    expect(missing.steps).toEqual([...STEP_CODES]);
    expect(missing.checklist).toEqual([...CHECKLIST_ITEMS]);
  });

  test("a complete run has nothing missing", () => {
    const steps = STEP_CODES.map((c) => ({ step_code: c, status: "done" }));
    const checklist = CHECKLIST_ITEMS.map((c) => ({ item_code: c }));
    expect(missingForReady(steps, checklist)).toEqual({ steps: [], checklist: [] });
  });

  test("a failed step is still missing", () => {
    const steps = STEP_CODES.map((c) => ({ step_code: c, status: c === "units_imported" ? "failed" : "done" }));
    const checklist = CHECKLIST_ITEMS.map((c) => ({ item_code: c }));
    expect(missingForReady(steps, checklist).steps).toEqual(["units_imported"]);
  });
});

// #681/#682: SQLSTATE mapping of platform_create_tenant_shell raises. 42501 covers both the function's role gate
// and genuine RLS denials, so only the role message maps to platform_role_required; anything else rethrows (500).
describe("tenantShellErrorCode (#681/#682)", () => {
  const fakeError = (state: string, message: string) => Object.assign(new Error(message), { errno: state });
  const wrapped = (state: string, message: string) => Object.assign(new Error("drizzle wrap"), { cause: fakeError(state, message) });

  test("42501 with the role-gate message maps to platform_role_required, directly or wrapped", () => {
    expect(tenantShellErrorCode(fakeError("42501", "platform_operator role required"))).toBe("platform_role_required");
    expect(tenantShellErrorCode(wrapped("42501", "platform_operator role required"))).toBe("platform_role_required");
  });

  test("42501 from an RLS denial is NOT platform_role_required (undefined: rethrow)", () => {
    expect(tenantShellErrorCode(fakeError("42501", "new row violates row-level security policy"))).toBeUndefined();
    expect(tenantShellErrorCode(fakeError("42501", "permission denied for table management_companies"))).toBeUndefined();
  });

  test("22023 maps to legal_name_invalid and P0002 to account_not_found", () => {
    expect(tenantShellErrorCode(fakeError("22023", "legal name holds control or bidi characters"))).toBe("legal_name_invalid");
    expect(tenantShellErrorCode(fakeError("P0002", "account not found"))).toBe("account_not_found");
    expect(tenantShellErrorCode(fakeError("GP001", "account is not a management_company"))).toBe("account_kind_unsupported");
  });

  test("an unmapped SQLSTATE or a plain error returns undefined (rethrow as 500)", () => {
    expect(tenantShellErrorCode(fakeError("23505", "duplicate key value violates unique constraint"))).toBeUndefined();
    expect(tenantShellErrorCode(new Error("connection refused"))).toBeUndefined();
  });
});

// #682: SQLSTATE helper functions for error mapping
import { isInsufficientPrivilege, isDataException } from "../../db/pg-errors.ts";
import { isInsufficientPrivilege as rlsIsInsufficientPrivilege, isDataException as rlsIsDataException } from "../../tenant/rls.ts";

describe("SQLSTATE helper functions (#682)", () => {
  const fakeError = (state: string, message: string) => Object.assign(new Error(message), { errno: state });
  const wrapped = (state: string, message: string) => Object.assign(new Error("drizzle wrap"), { cause: fakeError(state, message) });

  test("isInsufficientPrivilege detects 42501 directly and through drizzle wrap", () => {
    expect(isInsufficientPrivilege(fakeError("42501", "permission denied"))).toBe(true);
    expect(isInsufficientPrivilege(wrapped("42501", "permission denied"))).toBe(true);
    expect(isInsufficientPrivilege(fakeError("22023", "data exception"))).toBe(false);
    expect(isInsufficientPrivilege(fakeError("P0002", "account not found"))).toBe(false);
    expect(isInsufficientPrivilege(new Error("network error"))).toBe(false);
  });

  test("isDataException detects 22023 directly and through drizzle wrap", () => {
    expect(isDataException(fakeError("22023", "legal name invalid"))).toBe(true);
    expect(isDataException(wrapped("22023", "legal name invalid"))).toBe(true);
    expect(isDataException(fakeError("42501", "permission denied"))).toBe(false);
    expect(isDataException(fakeError("GP001", "account kind unsupported"))).toBe(false);
    expect(isDataException(new Error("network error"))).toBe(false);
  });

  test("tenant/rls.ts re-exports SQLSTATE helpers", () => {
    expect(rlsIsInsufficientPrivilege(fakeError("42501", "rls denial"))).toBe(true);
    expect(rlsIsDataException(fakeError("22023", "data exception"))).toBe(true);
  });
});

// #682: 22023 is separated by raise message — the kind raise (22023 in 0095, GP001 since 0104) must never
// become legal_name_invalid, and a 22023 that is neither raise rethrows instead of being mislabelled as a bad name.
describe("tenantShellErrorCode 22023 separation (#682)", () => {
  const fakeError = (state: string, message: string) => Object.assign(new Error(message), { errno: state });
  const wrapped = (state: string, message: string) => Object.assign(new Error("Failed query"), { cause: fakeError(state, message) });

  test("22023 with the kind message maps to account_kind_unsupported, direct or drizzle-wrapped", () => {
    expect(tenantShellErrorCode(fakeError("22023", "account is not a management_company"))).toBe("account_kind_unsupported");
    expect(tenantShellErrorCode(wrapped("22023", "account is not a management_company"))).toBe("account_kind_unsupported");
  });

  test("22023 with either legal-name message maps to legal_name_invalid, direct or drizzle-wrapped", () => {
    expect(tenantShellErrorCode(fakeError("22023", "legal name must have 2 to 200 characters"))).toBe("legal_name_invalid");
    expect(tenantShellErrorCode(wrapped("22023", "legal name holds control or bidi characters"))).toBe("legal_name_invalid");
  });

  test("22023 with an unrecognised message rethrows (undefined), never legal_name_invalid", () => {
    expect(tenantShellErrorCode(fakeError("22023", "invalid input syntax for type uuid"))).toBeUndefined();
    expect(tenantShellErrorCode(wrapped("22023", ""))).toBeUndefined();
  });

  test("42501 role raise still maps through the drizzle wrap (deepest message carries the PG text)", () => {
    expect(tenantShellErrorCode(wrapped("42501", "platform_operator role required"))).toBe("platform_role_required");
  });
});
