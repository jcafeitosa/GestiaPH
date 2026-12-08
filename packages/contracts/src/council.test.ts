import { describe, expect, test } from "bun:test";
import { councilDashboardSummarySchema } from "./council.ts";

describe("councilDashboardSummarySchema", () => {
  test("parses API stub shape", () => {
    const sample = {
      shell: "DB-D" as const,
      coproperty_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      roles: ["presidente_consejo"],
      widgets: {
        pending_approvals_m36: 0,
        rendicion_period_open_m32: null,
        prestacion_administradora_pending: false,
        portal_transparencia_nivel: null,
      },
    };
    expect(councilDashboardSummarySchema.parse(sample).shell).toBe("DB-D");
  });
});