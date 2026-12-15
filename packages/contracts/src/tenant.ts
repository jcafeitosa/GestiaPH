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

/**
 * POST /v1/memberships/invitations/batch-by-unit (RF-117): invite every active person of the named units.
 * The role of each invitation is the person's unit_membership role (residente|copropietario), never from
 * the body, so a batch cannot grant a staff role to a whole tower.
 */
export const batchByUnitInvitationsBodySchema = z.object({
  unit_ids: z.array(z.string().trim().uuid({ version: "v4" })).min(1).max(100),
});

export type BatchByUnitInvitationsBody = z.infer<typeof batchByUnitInvitationsBodySchema>;

export const BATCH_INVITATION_OUTCOMES = ["invited", "skipped", "failed"] as const;
export const BATCH_INVITATION_SKIP_REASONS = [
  "no_email",
  "already_member",
  "invitation_pending",
  "duplicate_in_batch",
] as const;

export const batchInvitationResultSchema = z.object({
  unit_id: z.uuid(),
  email: z.string().nullable(),
  role: z.enum(["residente", "copropietario"]),
  outcome: z.enum(BATCH_INVITATION_OUTCOMES),
  reason: z
    .union([z.enum(BATCH_INVITATION_SKIP_REASONS), z.literal("email_failed")])
    .optional(),
});

export const batchByUnitInvitationsResponseSchema = z.object({
  results: z.array(batchInvitationResultSchema),
  summary: z.object({
    invited: z.number().int().nonnegative(),
    skipped: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
  }),
});

export type BatchByUnitInvitationsResponse = z.infer<typeof batchByUnitInvitationsResponseSchema>;

export const acceptInvitationBodySchema = z.object({
  token: z.string().trim().min(16).max(128),
});

export type AcceptInvitationBody = z.infer<typeof acceptInvitationBodySchema>;
