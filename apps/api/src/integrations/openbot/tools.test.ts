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
      error: "invalid_module",
      message: "Módulo del portal inválido.",
    });
  });

  test("maps pqrs to the admin route that hosts the PQRS section", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", { module: "pqrs" }, ctx);
    expect(res).toEqual({
      ok: true,
      data: { url: `${env.PUBLIC_APP_URL}/admin`, module: "pqrs" },
    });
  });

  test("maps settings to the account security route", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", { module: "settings" }, ctx);
    expect(res).toEqual({
      ok: true,
      data: { url: `${env.PUBLIC_APP_URL}/cuenta/seguridad`, module: "settings" },
    });
  });

  test("defaults a missing module to the dashboard home route", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", {}, ctx);
    expect(res).toEqual({
      ok: true,
      data: { url: `${env.PUBLIC_APP_URL}/`, module: "dashboard" },
    });
  });

  test("returns a typed not_implemented error for cartera, which has no route yet", async () => {
    const res = await invokeOpenBotTool("gestiaph_open_portal_pin", { module: "cartera" }, ctx);
    expect(res).toEqual({
      ok: false,
      error: "not_implemented",
      message: "Cartera aún no está disponible en GestiaPH.",
    });
  });
});
