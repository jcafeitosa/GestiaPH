// Active unit links of a user inside one coproperty (M1: person.user_id -> unit_membership). Tiny read shared by
// resident-facing rules. Keep the signature stable so parallel workers merge without conflicts.
import { and, eq, inArray, sql } from "drizzle-orm";
import { persons, unitMemberships } from "../../db/schema.ts";
import { withUserContext } from "../../tenant/rls.ts";

/** Unit ids where the user holds an active copropietario or residente link (validity checked against today). */
export function unitsOfUser(userId: string, copropertyId: string): Promise<string[]> {
  return withUserContext(userId, async (tx) => {
    // The role switch is done by withUserContext; this sets the tenant scope for the same transaction.
    await tx.execute(sql`select set_config('app.coproperty_id', ${copropertyId}, true)`);
    const rows = await tx
      .select({ unitId: unitMemberships.unitId })
      .from(unitMemberships)
      .innerJoin(
        persons,
        and(
          eq(persons.id, unitMemberships.personId),
          eq(persons.copropertyId, unitMemberships.copropertyId),
        ),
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
    return rows.map((r) => r.unitId);
  });
}
