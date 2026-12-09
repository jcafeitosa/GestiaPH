import type { TenantContext } from "../../tenant/types.ts";
import { listMembershipsForUser } from "./memberships.ts";
import { env } from "../../env.ts";

export type ToolInvokeResult =
  | { ok: true; data: unknown }
  | { ok: false; code: string; message_es_co: string };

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
        ok: true,
        data: {
          coproperty_id: ctx.copropertyId,
          items: [],
          note_es_co:
            "Stub E5: sin datos PQRS en E0; conectar módulo M5 en implementación.",
        },
      };
    }
    case "gestiaph_portfolio_summary": {
      return {
        ok: true,
        data: {
          coproperty_id: ctx.copropertyId,
          delinquent_units: 0,
          note_es_co: "Stub E5: cartera M8 pendiente.",
        },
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
        typeof body === "object" &&
        body !== null &&
        "module" in body &&
        typeof (body as { module: unknown }).module === "string"
          ? (body as { module: string }).module
          : "dashboard";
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