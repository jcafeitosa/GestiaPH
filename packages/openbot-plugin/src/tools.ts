import { z } from "zod";

/** Tool ids exposed to OpenBot MCP — keep in sync with apps/api integrations/openbot/tools.ts */
export const GESTIAPH_TOOL_IDS = [
  "gestiaph_list_coproperties",
  "gestiaph_list_pqrs_open",
  "gestiaph_portfolio_summary",
  "gestiaph_draft_pqrs_reply",
  "gestiaph_open_portal_pin",
] as const;

export type GestiaphToolId = (typeof GESTIAPH_TOOL_IDS)[number];

export const toolSchemas = {
  gestiaph_list_coproperties: {
    description: "List copropiedades the authenticated user can access.",
    inputSchema: z.object({}),
  },
  gestiaph_list_pqrs_open: {
    description: "List open PQRS tickets for the active copropiedad.",
    inputSchema: z.object({
      limit: z.number().int().min(1).max(50).optional(),
    }),
  },
  gestiaph_portfolio_summary: {
    description: "Delinquency summary for the active copropiedad.",
    inputSchema: z.object({}),
  },
  gestiaph_draft_pqrs_reply: {
    description: "Suggest a PQRS reply draft (not sent until confirmed in portal).",
    inputSchema: z.object({
      pqrs_id: z.string().uuid(),
      intent: z.string().min(1).max(2000),
    }),
  },
  gestiaph_open_portal_pin: {
    description: "Return allowlisted portal URL for the browser panel.",
    inputSchema: z.object({
      module: z.enum(["pqrs", "cartera", "dashboard", "settings"]),
    }),
  },
} as const satisfies Record<
  GestiaphToolId,
  { description: string; inputSchema: z.ZodTypeAny }
>;