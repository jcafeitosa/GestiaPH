// M10 vote identity (#395) against Postgres: the vote belongs to the unit (D-3), so a second owner of the
// same unit cannot vote twice on one item, while another unit can. Also checks RLS, the append-only guard
// and the assembly existence used by the LiveKit admission. Without TEST_DATABASE_URL: skipped.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { assembly, assemblyItem, assemblyVote, coefficientVersions, persons, units } from "../../db/schema.ts";
import { sqlStateOf } from "../../db/pg-errors.ts";
import { assemblyExists } from "../../livekit/assembly-access.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M10 vote identity (Postgres)", () => {
  const tag = crypto.randomUUID().slice(0, 8);
  const unit1 = crypto.randomUUID();
  const unit2 = crypto.randomUUID();
  const ownerA = crypto.randomUUID();
  const ownerB = crypto.randomUUID();
  const ownerC = crypto.randomUUID();
  const coefficientVersion = crypto.randomUUID();
  const assemblyId = crypto.randomUUID();
  const itemId = crypto.randomUUID();
  const ctxA: TenantContext = {
    userId: `m10-a-${tag}`,
    managementCompanyId: "11111111-1111-4111-8111-111111111111",
    copropertyId: DEV_COPROPERTY_A,
    roles: [Role.ADMIN_PH],
  };
  const ctxB: TenantContext = { ...ctxA, userId: `m10-b-${tag}`, copropertyId: DEV_COPROPERTY_B };

  const vote = (unitId: string, personId: string, copropertyId = DEV_COPROPERTY_A) => ({
    copropertyId,
    assemblyItemId: itemId,
    unitId,
    personId,
    choice: "yes",
    coefficient: "0.050000",
    coefficientVersionId: coefficientVersion,
  });

  beforeAll(async () => {
    // Self-contained fixtures: a fresh test database has no dev coproperties (onConflictDoNothing when it does).
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Dev fixtures" });
    await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Dev B", countryCode: "CO" },
    ]);
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.insert(units).values([
        { id: unit1, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `v${tag}1`, unitType: "apartamento", kindCode: "apartamento" },
        { id: unit2, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `v${tag}2`, unitType: "apartamento", kindCode: "apartamento" },
      ]);
      await tx.insert(persons).values([
        { id: ownerA, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", documentType: "CC", documentNumber: `a${tag}`, fullName: "Owner A" },
        { id: ownerB, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", documentType: "CC", documentNumber: `b${tag}`, fullName: "Owner B" },
        { id: ownerC, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", documentType: "CC", documentNumber: `c${tag}`, fullName: "Owner C" },
      ]);
      await tx.insert(coefficientVersions).values({
        id: coefficientVersion,
        copropertyId: DEV_COPROPERTY_A,
        countryCode: "CO",
        version: 900_000 + Math.floor(Math.random() * 99_000),
        validFrom: "2026-01-01",
        status: "published",
      });
    });
    await withTenantContext(ctxA, async (tx) => {
      await tx.insert(assembly).values({
        id: assemblyId,
        copropertyId: DEV_COPROPERTY_A,
        type: "ordinaria",
        modality: "presencial",
        status: "voting",
        scheduledAt: new Date("2026-12-20T15:00:00.000Z"),
        convenedAt: new Date("2026-12-01T15:00:00.000Z"),
        createdByUserId: ctxA.userId,
      });
      await tx.insert(assemblyItem).values({
        id: itemId,
        copropertyId: DEV_COPROPERTY_A,
        assemblyId,
        position: 1,
        title: "Aprobación del presupuesto",
        voteType: "simple",
        status: "open",
      });
    });
  });

  // No cleanup: assembly_vote is append-only (the trigger stops even the owner), and the test database is
  // disposable per run (scripts/test-db.sh). Rows use random ids, so nothing collides with another run.

  test("one vote per unit: the second owner of the same unit is refused, another unit is not", async () => {
    const first = await withTenantContext(ctxA, (tx) =>
      tx.insert(assemblyVote).values(vote(unit1, ownerA)).returning({ id: assemblyVote.id }),
    );
    expect(first).toHaveLength(1);

    // Two owners of unit1, two votes: exactly the RF-123 bug. The unique key is (item, unit), not (item, person).
    const secondOwner = await withTenantContext(ctxA, (tx) =>
      tx.insert(assemblyVote).values(vote(unit1, ownerB)).returning({ id: assemblyVote.id }),
    ).catch((error: unknown) => error);
    expect(sqlStateOf(secondOwner)).toBe("23505");

    const otherUnit = await withTenantContext(ctxA, (tx) =>
      tx.insert(assemblyVote).values(vote(unit2, ownerC)).returning({ id: assemblyVote.id }),
    );
    expect(otherUnit).toHaveLength(1);
  });

  test("tenant B neither sees nor votes on tenant A's assembly (RLS + composite FK)", async () => {
    expect(await withTenantContext(ctxB, (tx) => tx.select({ id: assemblyVote.id }).from(assemblyVote))).toEqual([]);
    const cross = await withTenantContext(ctxB, (tx) =>
      tx.insert(assemblyVote).values(vote(unit1, ownerA, DEV_COPROPERTY_B)),
    ).catch((error: unknown) => error);
    // The item/unit/person rows belong to A: the composite FK refuses the B-scoped row.
    expect(["23503", "42501"]).toContain(sqlStateOf(cross) ?? "");
  });

  test("assemblyExists is true only inside the assembly's own tenant", async () => {
    expect(await withTenantContext(ctxA, (tx) => assemblyExists(tx, assemblyId))).toBe(true);
    expect(await withTenantContext(ctxA, (tx) => assemblyExists(tx, crypto.randomUUID()))).toBe(false);
    expect(await withTenantContext(ctxB, (tx) => assemblyExists(tx, assemblyId))).toBe(false);
  });

  test("the vote is append-only: the app role has no UPDATE/DELETE, and even the owner is stopped by the trigger", async () => {
    const denied = await withTenantContext(ctxA, (tx) =>
      tx.execute(sql`update assembly_vote set choice = 'no'`),
    ).catch((error: unknown) => error);
    expect(sqlStateOf(denied)).toBe("42501");

    const trigger = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`update assembly_vote set choice = 'no'`),
    ).catch((error: unknown) => error);
    const messages: string[] = [];
    for (let cur: unknown = trigger, depth = 0; cur && depth < 5; depth++) {
      const e = cur as { message?: unknown; cause?: unknown };
      if (typeof e.message === "string") messages.push(e.message);
      cur = e.cause;
    }
    expect(messages.join(" | ")).toContain("append-only");
  });
});
