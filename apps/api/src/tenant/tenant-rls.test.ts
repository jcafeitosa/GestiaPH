// RLS isolation against a real Postgres. Runs only when TEST_DATABASE_URL is set and
// migrations are applied (db/migrations/0001_tenant_rls.sql). Without it the suite is skipped.
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies, memberships, user } from "../db/schema.ts";
import { withTenantContext, withUserContext } from "./rls.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("tenant RLS (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const userA = `rls-a-${crypto.randomUUID()}`;
  const userB = `rls-b-${crypto.randomUUID()}`;

  beforeAll(async () => {
    const now = new Date();
    await db.insert(user).values([
      { id: userA, name: "RLS A", email: `${userA}@test.local`, emailVerified: false, createdAt: now, updatedAt: now },
      { id: userB, name: "RLS B", email: `${userB}@test.local`, emailVerified: false, createdAt: now, updatedAt: now },
    ]);
    await db.insert(managementCompanies).values({ id: mcId, legalName: "RLS test" });
    await db.insert(coproperties).values([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
    ]);
    await db.insert(memberships).values([
      { userId: userA, copropertyId: coA, managementCompanyId: mcId, roles: ["copropietario"] },
      { userId: userB, copropertyId: coB, managementCompanyId: mcId, roles: ["copropietario"] },
    ]);
  });

  afterAll(async () => {
    await db.delete(managementCompanies).where(sql`id = ${mcId}`);
    await db.delete(user).where(sql`id in (${userA}, ${userB})`);
  });

  test("tenant context sees only its own coproperty", async () => {
    const rows = await withTenantContext(
      { userId: userA, copropertyId: coA, managementCompanyId: mcId },
      (tx) => tx.select({ id: coproperties.id }).from(coproperties),
    );
    expect(rows.map((r) => r.id)).toEqual([coA]);
  });

  test("tenant context cannot read another coproperty", async () => {
    const rows = await withTenantContext(
      { userId: userA, copropertyId: coA, managementCompanyId: mcId },
      (tx) => tx.select({ id: coproperties.id }).from(coproperties).where(sql`id = ${coB}`),
    );
    expect(rows).toEqual([]);
  });

  test("tenant context cannot insert a membership into another coproperty", async () => {
    const attempt = withTenantContext(
      { userId: userA, copropertyId: coA, managementCompanyId: mcId },
      (tx) =>
        tx.insert(memberships).values({
          userId: userA,
          copropertyId: coB,
          managementCompanyId: mcId,
          roles: ["admin_ph"],
        }),
    );
    await expect(attempt).rejects.toThrow();
  });

  test("without tenant context no coproperty is visible (fail closed)", async () => {
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      return tx.select({ id: coproperties.id }).from(coproperties);
    });
    expect(rows).toEqual([]);
  });

  test("user context reads only own memberships", async () => {
    const rows = await withUserContext(userA, (tx) =>
      tx.select({ copropertyId: memberships.copropertyId }).from(memberships),
    );
    expect(rows.map((r) => r.copropertyId)).toEqual([coA]);
  });
});
