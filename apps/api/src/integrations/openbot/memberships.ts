import { isDevAuthEnabled } from "../../tenant/auth-dev.ts";
import { withUserContext } from "../../tenant/rls.ts";
import { memberships } from "../../db/schema.ts";
import { eq } from "drizzle-orm";

export async function listMembershipsForUser(userId: string) {
  if (isDevAuthEnabled()) {
    // Dev store is loaded lazily (RF-169, #441): production reads memberships from Postgres only.
    const { listMembershipsForUser: listDevMemberships } = await import("../../tenant/dev-store.ts");
    return listDevMemberships(userId).map((m) => ({
      coproperty_id: m.copropertyId,
      management_company_id: m.managementCompanyId,
      roles: m.roles,
    }));
  }

  // Under the user context: memberships_self_select returns only this user's rows.
  const rows = await withUserContext(userId, (tx) =>
    tx
      .select({
        copropertyId: memberships.copropertyId,
        managementCompanyId: memberships.managementCompanyId,
        roles: memberships.roles,
      })
      .from(memberships)
      .where(eq(memberships.userId, userId)),
  );

  return rows.map((m) => ({
    coproperty_id: m.copropertyId,
    management_company_id: m.managementCompanyId,
    roles: m.roles,
  }));
}
