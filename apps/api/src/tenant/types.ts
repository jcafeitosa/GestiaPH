import type { RoleId } from "../auth/roles.ts";

export type CopropertyRole = RoleId;

export type TenantContext = {
  userId: string;
  managementCompanyId: string;
  copropertyId: string;
  roles: CopropertyRole[];
  /**
   * Who is acting: a person (session) or an agent (M52/M53). The session paths set "human"; the API has no agent
   * credential yet (M52 RN-13/14, D-9). Handlers derive the actor kind from it (S5). Absent counts as an agent there
   * (fail closed), so a context that does not say "human" can never issue invitations or open bids.
   */
  principalKind?: "human" | "agent";
};

export type MembershipRecord = {
  userId: string;
  managementCompanyId: string;
  copropertyId: string;
  roles: CopropertyRole[];
};

export type ActiveCopropertySession = {
  userId: string;
  copropertyId: string;
  managementCompanyId: string;
  updatedAt: string;
};