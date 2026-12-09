// RLS isolation against a real Postgres. Runs only when TEST_DATABASE_URL is set and
// migrations are applied (db/migrations/0001_tenant_rls.sql). Without it the suite is skipped.
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies, memberships, user } from "../db/schema.ts";
import { withTenantContext, withUserContext } from "./rls.ts";
import { findDbMembership, requireTenantContext } from "./guard.ts";
import { auth } from "../auth/auth.ts";
import { env } from "../env.ts";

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
      { id: coA, managementCompanyId: mcId, displayName: "A" },
      { id: coB, managementCompanyId: mcId, displayName: "B" },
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

  test("membership lookup resolves the caller's own coproperty", async () => {
    const m = await findDbMembership(userA, coA);
    expect(m?.copropertyId).toBe(coA);
    expect(m?.managementCompanyId).toBe(mcId);
  });

  test("membership lookup cannot resolve another tenant's coproperty (guard path)", async () => {
    expect(await findDbMembership(userA, coB)).toBeNull();
  });

  test("user context cannot read another user's membership", async () => {
    const rows = await withUserContext(userB, (tx) =>
      tx.select({ copropertyId: memberships.copropertyId }).from(memberships).where(sql`user_id = ${userA}`),
    );
    expect(rows).toEqual([]);
  });

  describe("production guard path (Better Auth session)", () => {
    const email = `rls-guard-${crypto.randomUUID()}@test.local`;
    let cookie = "";
    let guardUserId = "";

    const guardRequest = (headers: Record<string, string>) =>
      new Request(`${env.BETTER_AUTH_URL}/v1/tenant/ping`, { headers });

    beforeAll(async () => {
      // Real sign-up through the Better Auth API: creates the user and a session row in Postgres.
      const { headers, response } = await auth.api.signUpEmail({
        body: { email, password: "rls-guard-password-123", name: "RLS Guard" },
        returnHeaders: true,
      });
      guardUserId = response.user.id;
      cookie = headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
      await db.insert(memberships).values({
        userId: guardUserId,
        copropertyId: coA,
        managementCompanyId: mcId,
        roles: ["copropietario"],
      });
    });

    afterAll(async () => {
      await db.delete(user).where(sql`id = ${guardUserId}`);
    });

    test("signed-in member resolves its own coproperty", async () => {
      const ctx = await requireTenantContext(guardRequest({ cookie, "x-coproperty-id": coA }));
      expect(ctx).toMatchObject({ userId: guardUserId, copropertyId: coA, managementCompanyId: mcId });
    });

    test("signed-in member gets 403 for another tenant's coproperty", async () => {
      const res = await requireTenantContext(guardRequest({ cookie, "x-coproperty-id": coB }));
      expect(res instanceof Response ? res.status : null).toBe(403);
    });

    test("request without session gets 401", async () => {
      const res = await requireTenantContext(guardRequest({ "x-coproperty-id": coA }));
      expect(res instanceof Response ? res.status : null).toBe(401);
    });

    test("request without X-Coproperty-Id gets 400", async () => {
      const res = await requireTenantContext(guardRequest({ cookie }));
      expect(res instanceof Response ? res.status : null).toBe(400);
    });
  });
});
