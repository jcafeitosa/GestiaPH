// Units a user may act for, through the M1 link: person.user_id -> unit_membership (role copropietario | residente,
// valid today). Runs as the app role with the user's context; the coproperty predicate is applied in SQL and by RLS.
import { and, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { persons, unitMemberships } from "../../db/schema.ts";
import { withUserContext } from "../../tenant/rls.ts";

export function unitsOfUser(userId: string, copropertyId: string): Promise<string[]> {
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
          lte(unitMemberships.validFrom, sql`current_date`),
          or(isNull(unitMemberships.validTo), gte(unitMemberships.validTo, sql`current_date`)),
        ),
      );
    return [...new Set(rows.map((r) => r.unitId))];
  });
}
