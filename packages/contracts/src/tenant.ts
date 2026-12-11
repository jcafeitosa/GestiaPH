import { z } from "zod";

export const activeCopropertyBodySchema = z.object({
  coproperty_id: z.string().trim().uuid({ version: "v4" }),
});

export type ActiveCopropertyBody = z.infer<typeof activeCopropertyBodySchema>;

// Roles an admin_ph can grant by invitation. Mirrors apps/api/src/auth/roles.ts minus platform_operator
// (platform grants are owner-written only). apps/api/src/tenant/contracts-parity.test.ts checks the two lists.
export const INVITABLE_ROLES = [
  "director",
  "admin_ph",
  "accountant",
  "presidente_consejo",
  "consejero",
  "tesorero_consejo",
  "secretario_consejo",
  "revisor_fiscal",
  "porteria",
  "supervisor_seguridad",
  "staff",
  "residente",
  "copropietario",
] as const;

export const createInvitationBodySchema = z.object({
  email: z.string().trim().toLowerCase().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  roles: z.array(z.enum(INVITABLE_ROLES)).min(1).max(INVITABLE_ROLES.length),
});

export type CreateInvitationBody = z.infer<typeof createInvitationBodySchema>;

export const acceptInvitationBodySchema = z.object({
  token: z.string().trim().min(16).max(128),
});

export type AcceptInvitationBody = z.infer<typeof acceptInvitationBodySchema>;
