import { z } from "zod";
import { INVITABLE_ROLES } from "./tenant.ts";
import { ACCOUNT_STATUSES } from "./platform-ops.ts";

// Session, memberships and invitations. Shapes mirror apps/api/src/tenant/{routes,invitations}.ts and app.ts (GET /v1/me).

/** Every RoleId from apps/api/src/auth/roles.ts. A membership row may hold any of them. */
export const COPROPERTY_ROLE_IDS = [
  "platform_operator",
  "platform_support",
  "platform_finance",
  "platform_compliance",
  "platform_sales",
  "support_break_glass",
  "director",
  "admin_ph",
  "accountant",
  "presidente_consejo",
  "consejero",
  "tesorero_consejo",
  "secretario_consejo",
  "revisor_fiscal",
  "porteria",
  "staff",
  "residente",
  "copropietario",
] as const;

/** Platform roles (platform_role_grant). Read by GET /v1/session/memberships as platform_roles. */
export const PLATFORM_ROLE_IDS = [
  "platform_operator",
  "platform_support",
  "platform_finance",
  "platform_compliance",
  "platform_sales",
  "support_break_glass",
] as const;

/** GET /v1/me: the Better Auth user (app.ts). */
export const meSchema = z.object({
  id: z.string().min(1),
  email: z.string(),
  name: z.string(),
});

export type Me = z.infer<typeof meSchema>;

/**
 * Status of the coproperty_management link between the membership's management company and coproperty.
 * UNLINKED: the membership exists but no open link does (the link ended or was never written).
 */
export const MEMBERSHIP_STATUS_IDS = [
  "ACTIVE",
  "PENDING_ONBOARDING",
  "SUSPENDED",
  "TRANSFERRING",
  "TERMINATED",
  "UNLINKED",
] as const;

/**
 * One membership of the caller. coproperty_name is present in production only: the dev store has no
 * coproperty rows, so dev-mode responses omit it.
 */
export const membershipSchema = z.object({
  management_company_id: z.uuid(),
  coproperty_id: z.uuid(),
  coproperty_name: z.string().optional(),
  status: z.enum(MEMBERSHIP_STATUS_IDS),
  /** Platform client-account status (RF-114): suspended/closing/closed block tenant use. Absent when none exists. */
  account_status: z.enum(ACCOUNT_STATUSES).optional(),
  roles: z.array(z.enum(COPROPERTY_ROLE_IDS)),
});

export type Membership = z.infer<typeof membershipSchema>;

/** GET /v1/session/memberships. */
export const membershipsListSchema = z.object({
  memberships: z.array(membershipSchema),
  platform_roles: z.array(z.enum(PLATFORM_ROLE_IDS)),
  two_factor_enabled: z.boolean(),
});

export type MembershipsList = z.infer<typeof membershipsListSchema>;

/** POST /v1/session/active-coproperty (200). */
export const activeCopropertyResponseSchema = z.object({
  active_coproperty_id: z.uuid(),
  management_company_id: z.uuid(),
  updated_at: z.iso.datetime(),
});

export type ActiveCopropertyResponse = z.infer<typeof activeCopropertyResponseSchema>;

/**
 * GET /v1/tenant/ping (200). rls_session carries the app.* settings read back in the request transaction.
 * Dev auth has no Postgres RLS session, so its values are null.
 */
export const tenantPingSchema = z.object({
  coproperty_id: z.uuid(),
  management_company_id: z.uuid(),
  roles: z.array(z.enum(COPROPERTY_ROLE_IDS)),
  active_coproperty_matches_header: z.boolean(),
  rls_session: z.object({
    app_coproperty_id: z.uuid().nullable(),
    app_management_company_id: z.uuid().nullable(),
    visible_coproperties: z.number().int().nonnegative().nullable(),
  }),
});

export type TenantPing = z.infer<typeof tenantPingSchema>;

/** POST /v1/memberships/invitations (201). The raw invitation_token is returned once; only its hash is stored. */
export const invitationCreatedSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  roles: z.array(z.enum(INVITABLE_ROLES)).min(1),
  expires_at: z.iso.datetime(),
  invitation_token: z.string().min(16),
});

export type InvitationCreated = z.infer<typeof invitationCreatedSchema>;

/** POST /v1/memberships/invitations/accept (201). */
export const invitationAcceptedSchema = z.object({
  coproperty_id: z.uuid(),
  roles: z.array(z.enum(INVITABLE_ROLES)).min(1),
});

export type InvitationAccepted = z.infer<typeof invitationAcceptedSchema>;
