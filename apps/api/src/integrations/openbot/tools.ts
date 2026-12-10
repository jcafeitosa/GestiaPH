import type { TenantContext } from "../../tenant/types.ts";
import { listMembershipsForUser } from "./memberships.ts";
import { env } from "../../env.ts";

export type ToolInvokeResult =
  | { ok: true; data: unknown }
  | { ok: false; code: string; message_es_co: string };

/** Módulos del portal permitidos para `gestiaph_open_portal_pin`; mismo conjunto que el enum del plugin. */
const PORTAL_MODULES = ["pqrs", "cartera", "dashboard", "settings"] as const;

function isPortalModule(value: unknown): value is (typeof PORTAL_MODULES)[number] {
  return typeof value === "string" && (PORTAL_MODULES as readonly string[]).includes(value);
}

export async function invokeOpenBotTool(
  toolId: string,
  body: unknown,
  ctx: TenantContext,
): Promise<ToolInvokeResult> {
  switch (toolId) {
    case "gestiaph_list_coproperties": {
      const data = await listMembershipsForUser(ctx.userId);
      return { ok: true, data };
    }
    case "gestiaph_list_pqrs_open": {
      return {
        ok: false,
        code: "not_implemented",
        message_es_co:
          "Listado de PQRS abiertas aún no está disponible; use el portal.",
      };
    }
    case "gestiaph_portfolio_summary": {
      return {
        ok: false,
        code: "not_implemented",
        message_es_co:
          "Resumen de cartera aún no está disponible; use el portal.",
      };
    }
    case "gestiaph_draft_pqrs_reply": {
      return {
        ok: false,
        code: "not_implemented",
        message_es_co:
          "Borrador PQRS disponible en fase E5; use el portal para confirmar.",
      };
    }
    case "gestiaph_open_portal_pin": {
      const mod =
        typeof body === "object" && body !== null && "module" in body
          ? body.module
          : "dashboard";
      if (!isPortalModule(mod)) {
        return {
          ok: false,
          code: "invalid_module",
          message_es_co: "Módulo del portal inválido.",
        };
      }
      return {
        ok: true,
        data: {
          url: `${env.PUBLIC_APP_URL}/${mod}`,
          module: mod,
        },
      };
    }
    default:
      return {
        ok: false,
        code: "unknown_tool",
        message_es_co: "Herramienta desconocida.",
      };
  }
}

export const OPENBOT_TOOL_IDS = [
  "gestiaph_list_coproperties",
  "gestiaph_list_pqrs_open",
  "gestiaph_portfolio_summary",
  "gestiaph_draft_pqrs_reply",
  "gestiaph_open_portal_pin",
] as const;

/** Tools that answer with code `not_implemented`; the agent card marks them explicitly. */
export const OPENBOT_NOT_IMPLEMENTED_TOOL_IDS: readonly string[] = [
  "gestiaph_list_pqrs_open",
  "gestiaph_portfolio_summary",
  "gestiaph_draft_pqrs_reply",
];
