import { describe, expect, test } from "bun:test";
import { env } from "../../env.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { invokeOpenBotTool } from "./tools.ts";

const ctx: TenantContext = {
  userId: "00000000-0000-0000-0000-000000000001",
  managementCompanyId: "00000000-0000-0000-0000-000000000002",
  copropertyId: "00000000-0000-0000-0000-000000000003",
  roles: [],
};

describe("gestiaph_open_portal_pin", () => {
  test("rejects a path-traversal module with invalid_module", async () => {
    const res = await invokeOpenBotTool(
      "gestiaph_open_portal_pin",
      { module: "../../etc/passwd" },
      ctx,
    );
    expect(res).toEqual({
      ok: false,
      code: "invalid_module",
      message_es_co: "Módulo del portal inválido.",
    });
  });

  test("returns the portal URL for an allowlisted module", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", { module: "pqrs" }, ctx);
    expect(res).toEqual({
      ok: true,
      data: { url: `${env.PUBLIC_APP_URL}/pqrs`, module: "pqrs" },
    });
  });
});
