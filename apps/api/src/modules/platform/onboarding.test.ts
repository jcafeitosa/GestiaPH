// M62 onboarding rules without a database: idempotency key, step codes, and what blocks `ready` (RN-3).
import { describe, expect, test } from "bun:test";
import {
  isCancelOutcome,
  isChecklistItem,
  isStepCode,
  missingForReady,
  paymentsOutcome,
  readIdempotencyKey,
  resolveCancel,
  runFiscalConfigured,
  runMigrationCompleted,
  runUsersInvited,
  tenantShellErrorCode,
  REQUIRED_STEP_CODES,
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
    expect(isStepCode("payments_configured")).toBe(true);
    expect(isStepCode("fiscal_configured")).toBe(true);
    expect(isStepCode("users_invited")).toBe(true);
    expect(isStepCode("migration_completed")).toBe(true);
    expect(isStepCode("drop_table")).toBe(false);
    expect(isChecklistItem("go_live_reviewed")).toBe(true);
    expect(isChecklistItem("free_text")).toBe(false);
  });

  test("T-3 / RN-3: nothing done means every required step is missing (migration step excluded)", () => {
    const missing = missingForReady([], []);
    expect(missing.steps).toEqual([...REQUIRED_STEP_CODES]);
    expect(missing.steps).not.toContain("migration_completed");
    expect(missing.checklist).toEqual([...CHECKLIST_ITEMS]);
  });

  test("migration_completed pending does not block ready; a failed required step still does", () => {
    const steps = STEP_CODES.map((c) => ({ step_code: c, status: c === "migration_completed" ? "pending" : "done" }));
    const checklist = CHECKLIST_ITEMS.map((c) => ({ item_code: c }));
    expect(missingForReady(steps, checklist)).toEqual({ steps: [], checklist: [] });
    const fiscalFailed = STEP_CODES.map((c) => ({ step_code: c, status: c === "fiscal_configured" ? "failed" : "done" }));
    expect(missingForReady(fiscalFailed, checklist).steps).toEqual(["fiscal_configured"]);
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

  // The real drizzle shape: the wrapper message carries the SQL text, the driver error (deepest cause) the refusal.
  test("42501 maps by the deepest cause message, not by the wrapper's SQL text", () => {
    const failedQuery = (state: string, message: string) =>
      Object.assign(new Error("Failed query: select platform_create_tenant_shell($1,$2)\nparams: 11111111-1111-4111-8111-111111111111, Acme Ltda"), {
        cause: Object.assign(new Error("driver wrap"), { cause: fakeError(state, message) }),
      });
    expect(tenantShellErrorCode(failedQuery("42501", "platform_operator role required"))).toBe("platform_role_required");
    // The role phrase in an outer message must not map an RLS denial: only the deepest (driver) message counts.
    const spoofedOuter = Object.assign(new Error("Failed query: platform_operator role required\nparams: x"), {
      cause: fakeError("42501", "new row violates row-level security policy"),
    });
    expect(tenantShellErrorCode(spoofedOuter)).toBeUndefined();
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

// #408: a stuck run can be closed terminally. Same outcome replays; a closed run refuses a different outcome.
describe("resolveCancel / isCancelOutcome (#408)", () => {
  test("a running run applies either outcome", () => {
    expect(resolveCancel("running", "cancelled")).toEqual({ kind: "apply" });
    expect(resolveCancel("running", "failed")).toEqual({ kind: "apply" });
  });

  test("repeating the same terminal outcome replays; the opposite outcome is refused", () => {
    expect(resolveCancel("cancelled", "cancelled")).toEqual({ kind: "replay" });
    expect(resolveCancel("failed", "failed")).toEqual({ kind: "replay" });
    expect(resolveCancel("cancelled", "failed")).toEqual({ kind: "closed" });
    expect(resolveCancel("failed", "cancelled")).toEqual({ kind: "closed" });
  });

  test("a ready run is closed for cancellation", () => {
    expect(resolveCancel("ready", "cancelled")).toEqual({ kind: "closed" });
    expect(resolveCancel("ready", "failed")).toEqual({ kind: "closed" });
  });

  test("only cancelled and failed are outcomes", () => {
    expect(isCancelOutcome("cancelled")).toBe(true);
    expect(isCancelOutcome("failed")).toBe(true);
    expect(isCancelOutcome("ready")).toBe(false);
    expect(isCancelOutcome(undefined)).toBe(false);
    expect(isCancelOutcome(42)).toBe(false);
  });
});

// #409: Wompi/DIAN/users steps report done only from real configuration; otherwise pending_configuration.
describe("payments/fiscal/users/migration step outcomes (#409)", () => {
  const fullWompi = {
    WOMPI_ENV: "sandbox",
    WOMPI_PUBLIC_KEY: "pub_test_x",
    WOMPI_PRIVATE_KEY: "priv_test_x",
    WOMPI_INTEGRITY_SECRET: "int_test_x",
    WOMPI_EVENTS_SECRET: "evt_test_x",
  };

  test("payments is done only with a full Wompi config; missing or half-set config stays pending", () => {
    expect(paymentsOutcome(fullWompi)).toEqual({ ok: true });
    expect(paymentsOutcome({})).toEqual({ ok: false, code: "pending_configuration" });
    expect(paymentsOutcome({ ...fullWompi, WOMPI_EVENTS_SECRET: undefined })).toEqual({ ok: false, code: "pending_configuration" });
    expect(paymentsOutcome({ ...fullWompi, WOMPI_ENV: undefined })).toEqual({ ok: false, code: "pending_configuration" });
    expect(paymentsOutcome({ ...fullWompi, WOMPI_ENV: "staging" })).toEqual({ ok: false, code: "pending_configuration" });
  });

  const txWithCounts = (counts: Record<string, number>) =>
    ({ execute: async () => [counts] }) as unknown as Parameters<typeof runFiscalConfigured>[0];

  test("fiscal is done with a numbering range and pending without one", async () => {
    expect(await runFiscalConfigured(txWithCounts({ units: 3, sedes: 1, fiscal_ranges: 1, active_users: 0 }), "acc")).toEqual({ ok: true });
    expect(await runFiscalConfigured(txWithCounts({ units: 3, sedes: 1, fiscal_ranges: 0, active_users: 0 }), "acc")).toEqual({
      ok: false,
      code: "pending_configuration",
    });
  });

  test("users is done once a tenant user exists and users_not_invited before that", async () => {
    expect(await runUsersInvited(txWithCounts({ units: 0, sedes: 1, fiscal_ranges: 1, active_users: 2 }), "acc")).toEqual({ ok: true });
    expect(await runUsersInvited(txWithCounts({ units: 0, sedes: 1, fiscal_ranges: 1, active_users: 0 }), "acc")).toEqual({
      ok: false,
      code: "users_not_invited",
    });
  });

  test("migration never reports done while the M31 tool does not exist", async () => {
    expect(await runMigrationCompleted(txWithCounts({ units: 9, sedes: 9, fiscal_ranges: 9, active_users: 9 }), "acc")).toEqual({
      ok: false,
      code: "pending_configuration",
    });
  });
});
