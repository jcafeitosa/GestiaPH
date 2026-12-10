// M1 user -> unit link: the units a Better Auth user lives in (or owns) in one coproperty, through person.user_id and
// an active unit_membership (validity dates, role copropietario|residente). Runs as gestiaph_app under FORCE RLS.
import { and, eq, sql } from "drizzle-orm";
import { persons, unitMemberships } from "../../db/schema.ts";
import { withUserContext } from "../../tenant/rls.ts";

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
          eq(unitMemberships.copropertyId, copropertyId),
          eq(persons.userId, userId),
          sql`${unitMemberships.validFrom} <= current_date`,
          sql`(${unitMemberships.validTo} is null or ${unitMemberships.validTo} >= current_date)`,
        ),
      );
    return [...new Set(rows.map((r) => r.unitId))];
  });
}
