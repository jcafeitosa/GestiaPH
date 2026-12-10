// Units a user is linked to in one coproperty (M1): person.user_id -> unit_membership, valid today (America/Bogota).
// Read-only. Runs under the user's RLS role with the coproperty scope set, so a user never sees another tenant's links.
import { and, eq, gte, isNull, lte, or } from "drizzle-orm";
import { persons, unitMemberships } from "../../db/schema.ts";
import { enterOwnerTenantScope, withUserContext } from "../../tenant/rls.ts";

const BOGOTA_OFFSET_MS = -5 * 60 * 60 * 1000; // America/Bogota has no DST

export async function unitsOfUser(userId: string, copropertyId: string): Promise<string[]> {
  const today = new Date(Date.now() + BOGOTA_OFFSET_MS).toISOString().slice(0, 10);
  return withUserContext(userId, async (tx) => {
    await enterOwnerTenantScope(tx, copropertyId);
    const rows = await tx
      .select({ unitId: unitMemberships.unitId })
      .from(unitMemberships)
      .innerJoin(
        persons,
        and(eq(persons.id, unitMemberships.personId), eq(persons.copropertyId, unitMemberships.copropertyId)),
      )
      .where(
        and(
          eq(persons.userId, userId),
          eq(unitMemberships.copropertyId, copropertyId),
          lte(unitMemberships.validFrom, today),
          or(isNull(unitMemberships.validTo), gte(unitMemberships.validTo, today)),
        ),
      );
    return [...new Set(rows.map((r) => r.unitId))].sort();
  });
}
