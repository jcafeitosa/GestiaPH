import { describe, expect, test } from "bun:test";
import { toSupportSessionExportRow } from "./compliance.ts";

describe("support-session export allowlist (PLAT-15)", () => {
  test("keeps only the allowlisted fields", () => {
    const row = toSupportSessionExportRow({
      id: "11111111-1111-4111-8111-111111111111",
      operator_user_id: "op-1",
      coproperty_id: "22222222-2222-4222-8222-222222222222",
      reason: "Revisión de cobro reportado",
      started_at: new Date("2026-12-10T13:00:00Z"),
      expires_at: new Date("2026-12-10T17:00:00Z"),
      email: "op@example.com",
      ip_address: "190.84.12.201",
    });
    expect(Object.keys(row).sort()).toEqual(
      ["coproperty_id", "expires_at", "id", "operator_user_id", "reason", "started_at"].sort(),
    );
    expect(row.started_at).toBe("2026-12-10T13:00:00.000Z");
    expect(JSON.stringify(row)).not.toMatch(/example\.com|190\.84/);
  });
});
