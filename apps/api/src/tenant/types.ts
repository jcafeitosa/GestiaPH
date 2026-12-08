import type { RoleId } from "../auth/roles.ts";

export type CopropertyRole = RoleId;

export type TenantContext = {
  userId: string;
  managementCompanyId: string;
  copropertyId: string;
  roles: CopropertyRole[];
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