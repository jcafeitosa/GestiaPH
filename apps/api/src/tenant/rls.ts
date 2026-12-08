import { db } from "../db/client.ts";
import { sql } from "drizzle-orm";
import { isDevAuthEnabled } from "./auth-dev.ts";

export async function setTenantContext(
  copropertyId: string,
  managementCompanyId: string,
): Promise<void> {
  if (isDevAuthEnabled()) return;
  await db.execute(sql`
    SET LOCAL app.coproperty_id = ${copropertyId};
    SET LOCAL app.management_company_id = ${managementCompanyId};
  `);
}

export async function clearTenantContext(): Promise<void> {
  if (isDevAuthEnabled()) return;
  await db.execute(sql`
    RESET app.coproperty_id;
    RESET app.management_company_id;
  `);
}