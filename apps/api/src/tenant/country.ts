// Jurisdiction of a coproperty, read from its row (coproperties.country_code, drives jurisdiction_rule lookups).
// Event and audit rows take the country from here, never from a constant: a non-Colombian coproperty must not be
// recorded as "CO". Runs inside the caller's tenant transaction, so RLS scopes the read to that coproperty.
import { eq } from "drizzle-orm";
import { coproperties } from "../db/schema.ts";
import type { DbTx } from "./rls.ts";

export async function copropertyCountryCode(tx: DbTx, copropertyId: string): Promise<string> {
  const [row] = await tx
    .select({ countryCode: coproperties.countryCode })
    .from(coproperties)
    .where(eq(coproperties.id, copropertyId))
    .limit(1);
  if (!row) throw new Error(`coproperty ${copropertyId} not found in tenant scope`);
  return row.countryCode;
}
