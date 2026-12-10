// Units a resident may see: the M1 user-to-unit link (person.user_id + active unit_membership). Read under RLS as gestiaph_app.
import { and, eq, inArray, sql } from "drizzle-orm";
import { persons, unitMemberships } from "../../db/schema.ts";
import { withUserContext } from "../../tenant/rls.ts";

/**
 * Unit ids where `userId` is an active copropietario or residente of `copropertyId` today (validFrom <= today, validTo
 * null or >= today). A user with no person row, or a person of another coproperty, gets an empty list.
 */
export async function unitsOfUser(userId: string, copropertyId: string): Promise<string[]> {
  return withUserContext(userId, async (tx) => {
    await tx.execute(sql`select set_config('app.coproperty_id', ${copropertyId}, true)`);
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
          inArray(unitMemberships.role, ["copropietario", "residente"]),
          sql`${unitMemberships.validFrom} <= current_date`,
          sql`(${unitMemberships.validTo} is null or ${unitMemberships.validTo} >= current_date)`,
        ),
      );
    return [...new Set(rows.map((r) => r.unitId))];
  });
}
