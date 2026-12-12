import type { TenantContext } from "../../tenant/types.ts";
import { listMembershipsForUser } from "./memberships.ts";
import { env } from "../../env.ts";

export type ToolInvokeResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string; message: string };

/** Módulos del portal permitidos para `gestiaph_open_portal_pin`; mismo conjunto que el enum del plugin. */
const PORTAL_MODULES = ["pqrs", "cartera", "dashboard", "settings"] as const;

function isPortalModule(value: unknown): value is (typeof PORTAL_MODULES)[number] {
  return typeof value === "string" && (PORTAL_MODULES as readonly string[]).includes(value);
}

/** Rutas web reales por módulo. `cartera` aún no tiene ruta, por eso no figura aquí. */
const PORTAL_PATHS: Record<Exclude<(typeof PORTAL_MODULES)[number], "cartera">, string> = {
  pqrs: "/admin",
  dashboard: "/",
  settings: "/cuenta/seguridad",
};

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
        error: "not_implemented",
        message:
          "Listado de PQRS abiertas aún no está disponible; use el portal.",
      };
    }
    case "gestiaph_portfolio_summary": {
      return {
        ok: false,
        error: "not_implemented",
        message:
          "Resumen de cartera aún no está disponible; use el portal.",
      };
    }
    case "gestiaph_draft_pqrs_reply": {
      return {
        ok: false,
        error: "not_implemented",
        message:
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
          error: "invalid_module",
          message: "Módulo del portal inválido.",
        };
      }
      if (mod === "cartera") {
        return {
          ok: false,
          error: "not_implemented",
          message: "Cartera aún no está disponible en GestiaPH.",
        };
      }
      return {
        ok: true,
        data: {
          url: `${env.PUBLIC_APP_URL}${PORTAL_PATHS[mod]}`,
          module: mod,
        },
      };
    }
    default:
      return {
        ok: false,
        error: "unknown_tool",
        message: "Herramienta desconocida.",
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
