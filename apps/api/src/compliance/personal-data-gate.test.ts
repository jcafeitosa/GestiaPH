// RF-149 (#421): real personal-data intake (visitor POST, staff_members POST) is blocked until the legal
// opinion lands. Fail-closed classification: production needs the explicit env opt-in AND the per-tenant
// flag; development/test with synthetic data stays allowed unless the flag is explicitly "0".
import { describe, expect, test } from "bun:test";
import {
  classifyPersonalDataIntake,
  PERSONAL_DATA_INTAKE_DISABLED,
  personalDataIntakeResponse,
  resolvePersonalDataIntakeMode,
} from "./personal-data-gate.ts";
import type { TenantContext } from "../tenant/types.ts";

const ctx = { copropertyId: "22222222-2222-4222-8222-222222222222" } as TenantContext;

describe("personal-data intake gate classification", () => {
  test("production: unset flag blocks even when the tenant flag is on", () => {
    expect(classifyPersonalDataIntake({ nodeEnv: "production", tenantRealEnabled: true })).toBe("blocked");
    expect(classifyPersonalDataIntake({ rawFlag: "", nodeEnv: "production", tenantRealEnabled: true })).toBe(
      "blocked",
    );
  });

  test("production: env opt-in alone does not enable a new tenant (tenant flag off)", () => {
    expect(classifyPersonalDataIntake({ rawFlag: "1", nodeEnv: "production", tenantRealEnabled: false })).toBe(
      "blocked",
    );
  });

  test("production: env opt-in plus the tenant flag enables real intake", () => {
    expect(classifyPersonalDataIntake({ rawFlag: "1", nodeEnv: "production", tenantRealEnabled: true })).toBe("real");
  });

  test("production: an explicit 0 blocks even with the tenant flag on", () => {
    expect(classifyPersonalDataIntake({ rawFlag: "0", nodeEnv: "production", tenantRealEnabled: true })).toBe(
      "blocked",
    );
  });

  test("production: an unrecognised flag value blocks (fail-closed)", () => {
    expect(classifyPersonalDataIntake({ rawFlag: "yes", nodeEnv: "production", tenantRealEnabled: true })).toBe(
      "blocked",
    );
    expect(classifyPersonalDataIntake({ rawFlag: "true", nodeEnv: "production", tenantRealEnabled: true })).toBe(
      "blocked",
    );
  });

  test("development and test: synthetic data stays allowed with the flag unset", () => {
    expect(classifyPersonalDataIntake({ nodeEnv: "development", tenantRealEnabled: false })).toBe("synthetic");
    expect(classifyPersonalDataIntake({ nodeEnv: "test", tenantRealEnabled: false })).toBe("synthetic");
  });

  test("development and test: an explicit 0 blocks synthetic intake too", () => {
    expect(classifyPersonalDataIntake({ rawFlag: "0", nodeEnv: "test", tenantRealEnabled: false })).toBe("blocked");
    expect(classifyPersonalDataIntake({ rawFlag: "0", nodeEnv: "development", tenantRealEnabled: true })).toBe(
      "blocked",
    );
  });

  test("unknown environments block", () => {
    expect(classifyPersonalDataIntake({ nodeEnv: "staging", tenantRealEnabled: true })).toBe("blocked");
    expect(classifyPersonalDataIntake({ rawFlag: "1", nodeEnv: "staging", tenantRealEnabled: true })).toBe("blocked");
  });
});

describe("resolvePersonalDataIntakeMode", () => {
  test("synthetic and explicitly-blocked modes resolve without touching the tenant switch", async () => {
    expect(await resolvePersonalDataIntakeMode(ctx, { nodeEnv: "test" })).toBe("synthetic");
    expect(await resolvePersonalDataIntakeMode(ctx, { nodeEnv: "development", rawFlag: "0" })).toBe("blocked");
  });

  test("production reads the tenant switch through the loader; a failed read blocks", async () => {
    const deps = (loadTenantRealEnabled: () => Promise<boolean>) => ({
      nodeEnv: "production",
      rawFlag: "1",
      loadTenantRealEnabled,
    });
    expect(await resolvePersonalDataIntakeMode(ctx, deps(async () => true))).toBe("real");
    expect(await resolvePersonalDataIntakeMode(ctx, deps(async () => false))).toBe("blocked");
    expect(
      await resolvePersonalDataIntakeMode(
        ctx,
        deps(async () => {
          throw new Error("db down");
        }),
      ),
    ).toBe("blocked");
  });

  test("production without the env opt-in never reads the tenant switch", async () => {
    let reads = 0;
    const mode = await resolvePersonalDataIntakeMode(ctx, {
      nodeEnv: "production",
      loadTenantRealEnabled: async () => {
        reads += 1;
        return true;
      },
    });
    expect(mode).toBe("blocked");
    expect(reads).toBe(0);
  });
});

describe("blocked answer", () => {
  test("blocked answers 503 with a stable code and no echoed data", async () => {
    const res = personalDataIntakeResponse("blocked");
    expect(res?.status).toBe(503);
    expect(res === null ? null : await res.json()).toEqual(PERSONAL_DATA_INTAKE_DISABLED);
  });

  test("synthetic and real answers carry no refusal", () => {
    expect(personalDataIntakeResponse("synthetic")).toBeNull();
    expect(personalDataIntakeResponse("real")).toBeNull();
  });
});
