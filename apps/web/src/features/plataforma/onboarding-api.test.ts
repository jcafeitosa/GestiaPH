import { describe, expect, test } from "bun:test";
import { ONBOARDING_ROUTES, STEP_CODES } from "./onboarding-api.ts";

// Contract with apps/api/src/app.ts (586-592): POST runs, GET run, POST retry, POST checklist, POST ready.
describe("ONBOARDING_ROUTES contract", () => {
  test("start is a POST on the runs collection and needs an Idempotency-Key", () => {
    expect(ONBOARDING_ROUTES.start).toEqual({ method: "POST", path: "/v1/platform/onboarding/runs", idempotent: true });
  });

  test("read is a GET on /runs/:id with the id encoded", () => {
    expect(ONBOARDING_ROUTES.read.method).toBe("GET");
    expect(ONBOARDING_ROUTES.read.path("a/1")).toBe("/v1/platform/onboarding/runs/a%2F1");
  });

  test("retry is a POST on /runs/:id/steps/:code/retry and needs an Idempotency-Key", () => {
    expect(ONBOARDING_ROUTES.retry.method).toBe("POST");
    expect(ONBOARDING_ROUTES.retry.idempotent).toBe(true);
    expect(ONBOARDING_ROUTES.retry.path("r1", "tenant_created")).toBe("/v1/platform/onboarding/runs/r1/steps/tenant_created/retry");
  });

  test("checklist is a POST on /runs/:id/checklist/:item without a key", () => {
    expect(ONBOARDING_ROUTES.checklist.method).toBe("POST");
    expect(ONBOARDING_ROUTES.checklist.idempotent).toBe(false);
    expect(ONBOARDING_ROUTES.checklist.path("r1", "admin_accepted")).toBe("/v1/platform/onboarding/runs/r1/checklist/admin_accepted");
  });

  test("ready is a POST on /runs/:id/ready without a key", () => {
    expect(ONBOARDING_ROUTES.ready.method).toBe("POST");
    expect(ONBOARDING_ROUTES.ready.path("r1")).toBe("/v1/platform/onboarding/runs/r1/ready");
  });

  test("cancel is a POST on /runs/:id/cancel without a key (#408)", () => {
    expect(ONBOARDING_ROUTES.cancel.method).toBe("POST");
    expect(ONBOARDING_ROUTES.cancel.idempotent).toBe(false);
    expect(ONBOARDING_ROUTES.cancel.path("r 1")).toBe("/v1/platform/onboarding/runs/r%201/cancel");
  });

  test("the wizard lists the Wompi/DIAN/users/migration steps (#409)", () => {
    expect(STEP_CODES).toEqual([
      "account_linked",
      "tenant_created",
      "admin_invited",
      "units_imported",
      "sedes_configured",
      "payments_configured",
      "fiscal_configured",
      "users_invited",
      "migration_completed",
    ]);
  });
});
