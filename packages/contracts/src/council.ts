import { z } from "zod";

export const councilDashboardSummarySchema = z.object({
  shell: z.literal("DB-D"),
  coproperty_id: z.string().uuid(),
  roles: z.array(z.string()),
  widgets: z.object({
    pending_approvals_m36: z.number().int().nonnegative(),
    rendicion_period_open_m32: z.string().nullable(),
    prestacion_administradora_pending: z.boolean(),
    portal_transparencia_nivel: z.string().nullable(),
  }),
  _note: z.string().optional(),
});

export type CouncilDashboardSummary = z.infer<
  typeof councilDashboardSummarySchema
>;