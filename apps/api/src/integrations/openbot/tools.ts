import type { TenantContext } from "../../tenant/types.ts";
import { listMembershipsForUser } from "./memberships.ts";
import { env } from "../../env.ts";
import { canInvokeTool } from "./tool-scopes.ts";
import { listPqrs } from "../../modules/operations/store.ts";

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
      // Scope gate (RF-177): self-scoped to the caller's own memberships; any member may call.
      if (!canInvokeTool(toolId, ctx.roles)) {
        return { ok: false, error: "forbidden_role", message: "No tiene permiso para usar esta herramienta." };
      }
      const data = await listMembershipsForUser(ctx.userId);
      return { ok: true, data };
    }
    case "gestiaph_list_pqrs_open": {
      // Input validation (422) before the role gate (403), as in gestiaph_draft_pqrs_reply.
      let limit = 20;
      if (body !== null && typeof body === "object") {
        const b = body as Record<string, unknown>;
        if (b.limit !== undefined) {
          const lim = b.limit;
          if (typeof lim === "number") {
            if (!Number.isInteger(lim) || lim < 1 || lim > 50) {
              return { ok: false, error: "invalid_input", message: "El parámetro limit debe ser un entero entre 1 y 50." };
            }
            limit = lim;
          } else {
            return { ok: false, error: "invalid_input", message: "El parámetro limit debe ser un entero entre 1 y 50." };
          }
        }
      }

      // Scope gate (RF-177): the tool's declared roles are the PQRS handler roles, the same
      // set the REST PQRS reads use (modules/operations/pqrs-read-roles.ts).
      if (!canInvokeTool(toolId, ctx.roles)) {
        return { ok: false, error: "forbidden_role", message: "No tiene permiso para ver PQRS." };
      }

      const all = await listPqrs(ctx);
      const items = all
        .filter((r) => r.status === "open" || r.status === "in_progress")
        .map((r) => ({
          id: r.id,
          radicado_number: String(r.radicado_number),
          type_code: r.type_code,
          status: r.status,
          created_at: r.created_at,
        }));
      return { ok: true, data: { items: items.slice(0, limit) } };
    }
    case "gestiaph_portfolio_summary": {
      // Scope gate (RF-177) before not_implemented: a financial tool must never answer other
      // roles, not even with the unavailability notice.
      if (!canInvokeTool(toolId, ctx.roles)) {
        return { ok: false, error: "forbidden_role", message: "No tiene permiso para ver la cartera." };
      }
      // Keep not_implemented: no cartera read model on main (7b60c92f)
      return { ok: false, error: "not_implemented", message: "Resumen de cartera aún no está disponible; use el portal." };
    }
    case "gestiaph_draft_pqrs_reply": {
      if (body === null || typeof body !== "object") {
        return { ok: false, error: "invalid_input", message: "El cuerpo debe ser un objeto con pqrs_id e intent." };
      }
      const b = body as Record<string, unknown>;

      // Validate pqrs_id is a string
      if (b.pqrs_id === undefined || typeof b.pqrs_id !== "string") {
        return { ok: false, error: "invalid_input", message: "El campo pqrs_id es obligatorio y debe ser una cadena de texto." };
      }

      // Validate intent is one of the closed enum values
      const validIntents: readonly string[] = ["acknowledge", "request_info", "in_progress", "resolved"];
      if (b.intent === undefined || !validIntents.includes(b.intent as string)) {
        return { ok: false, error: "invalid_input", message: `El campo intent debe ser uno de: ${validIntents.join(", ")}.` };
      }

      // Scope gate (RF-177): same PQRS handler roles as the REST reads; the draft itself
      // never sends (requires_human_confirmation in the result).
      if (!canInvokeTool(toolId, ctx.roles)) {
        return { ok: false, error: "forbidden_role", message: "No tiene permiso para ver/respondir PQRS." };
      }

      // Check PQRS exists and belongs to same coproperty (not_found same for other org)
      const pqrs = await listPqrs(ctx);
      const targetPqrs = pqrs.find((r) => String(r.radicado_number) === b.pqrs_id || r.id === b.pqrs_id);

      if (!targetPqrs) {
        // PQRS not found / from other organization → same response, no leak
        return { ok: false, error: "not_found", message: `No se encontró el PQRS con radicado ${b.pqrs_id}.` };
      }

      // Build es-CO template response (no free-text intent echo, no subject, no deadline)
      // Template fixed per intent value, includes radicado, no plazo legal, no eco de input
      const templates: Record<string, string> = {
        acknowledge: `PQRS ${targetPqrs.radicado_number}: recibido. No se requiere acción adicional.`,
        request_info: `PQRS ${targetPqrs.radicado_number}: se solicita información complementaria.`,
        in_progress: `PQRS ${targetPqrs.radicado_number}: en progreso.`,
        resolved: `PQRS ${targetPqrs.radicado_number}: resuelto.`,
      };

      // Use Object.assign instead of spread to avoid TS2698
      const data: Record<string, unknown> = {
        requires_human_confirmation: true,
        sent: false,
        intent: b.intent as string,
        radicado: targetPqrs.radicado_number,
        status: targetPqrs.status,
      };
      const intentKey = b.intent as keyof Record<string, string>;
      if (templates[intentKey] !== undefined) {
        data.intent = b.intent as string;
        data.intent_template = templates[intentKey];
      }
      return { ok: true, data };
    }
    case "gestiaph_open_portal_pin": {
      // Scope gate (RF-177): returns only a public portal URL; any member may call.
      if (!canInvokeTool(toolId, ctx.roles)) {
        return { ok: false, error: "forbidden_role", message: "No tiene permiso para usar esta herramienta." };
      }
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
      return { ok: false, error: "unknown_tool", message: "Herramienta desconocida." };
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
  "gestiaph_portfolio_summary",
];
