import { isDevAuthEnabled } from "../../tenant/auth-dev.ts";
import { listMembershipsForUser as listDevMemberships } from "../../tenant/dev-store.ts";
import { db } from "../../db/client.ts";
import { memberships } from "../../db/schema.ts";
import { eq } from "drizzle-orm";

export async function listMembershipsForUser(userId: string) {
  if (isDevAuthEnabled()) {
    return listDevMemberships(userId).map((m) => ({
      coproperty_id: m.copropertyId,
      management_company_id: m.managementCompanyId,
      roles: m.roles,
    }));
  }

  const rows = await db
    .select({
      copropertyId: memberships.copropertyId,
      managementCompanyId: memberships.managementCompanyId,
      roles: memberships.roles,
    })
    .from(memberships)
    .where(eq(memberships.userId, userId));

  return rows.map((m) => ({
    coproperty_id: m.copropertyId,
    management_company_id: m.managementCompanyId,
    roles: m.roles,
  }));
}