// Test fixture (dev and test only): links a dev user to one unit as residente, through a person row whose user_id is
// set (the M1 user link). Replaces any earlier link of the same user in the dev coproperty.
import { and, eq, or } from "drizzle-orm";
import { persons, user } from "../../db/schema.ts";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { unitMemberships } from "../../db/schema.ts";

const FIXTURE_PERSON_ID = "00000000-0000-4000-8000-0000000000a1";

export async function linkResidentToUnit(userId: string, unitId: string): Promise<void> {
  await ownerTx(DEV_COPROPERTY_A, async (tx) => {
    await tx
      .insert(user)
      .values({
        id: userId,
        name: "Residente de prueba",
        email: `${userId}@dev.test`,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
    // Deleting the person cascades its unit_membership rows.
    await tx
      .delete(persons)
      .where(
        and(
          eq(persons.copropertyId, DEV_COPROPERTY_A),
          or(eq(persons.userId, userId), eq(persons.id, FIXTURE_PERSON_ID)),
        ),
      );
    await tx.insert(persons).values({
      id: FIXTURE_PERSON_ID,
      copropertyId: DEV_COPROPERTY_A,
      countryCode: "CO",
      documentType: "CC",
      documentNumber: "900100",
      userId,
      fullName: "Residente de prueba",
    });
    await tx.insert(unitMemberships).values({
      unitId,
      personId: FIXTURE_PERSON_ID,
      copropertyId: DEV_COPROPERTY_A,
      role: "residente",
      validFrom: "2020-01-01",
    });
  });
}

/** Removes the fixture person of this user from the dev coproperty, so later suites can insert the same user. */
export async function unlinkResidentFixture(userId: string): Promise<void> {
  await ownerTx(DEV_COPROPERTY_A, async (tx) => {
    await tx
      .delete(persons)
      .where(and(eq(persons.copropertyId, DEV_COPROPERTY_A), or(eq(persons.userId, userId), eq(persons.id, FIXTURE_PERSON_ID))));
  });
}
