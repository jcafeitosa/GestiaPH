// G-LK (M65 §3): a tenant context never resolves a unit of another coproperty for a call.
// Needs TEST_DATABASE_URL (same setup as the G-TENANT suite). Runs in the CI "Tenant RLS (Postgres)" job.
import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { db } from "../db/client.ts";
import { coproperties, managementCompanies, units } from "../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../tenant/dev-store.ts";
import { enterTenantContext, enterUserContext, type DbTx } from "../tenant/rls.ts";
import { ownerTx } from "../tenant/owner-write.ts";
import { findCallUnit, hasActiveUnitMembership } from "./handlers.ts";
import { buildRoomName } from "./rooms.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const scopeA = { userId: DEV_USER_ALPHA, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };

const ROLLBACK = Symbol("rollback");

/** Runs fn as the app role under tenant A and always rolls back, so the suite leaves no writes behind. */
async function asTenantA<T>(fn: (tx: DbTx) => Promise<T>): Promise<T> {
  try {
    return await db.transaction(async (tx) => {
      await enterUserContext(tx, DEV_USER_ALPHA);
      await enterTenantContext(tx, scopeA);
      const value = await fn(tx);
      throw Object.assign(new Error("rollback"), { value, [ROLLBACK]: true });
    });
  } catch (err) {
    const e = err as Error & { value?: T; [ROLLBACK]?: boolean };
    if (e[ROLLBACK]) return e.value as T;
    throw err;
  }
}

describe.skipIf(!DB_TESTS)("G-LK: calls resolve units only inside the caller's coproperty", () => {
  let unitA = "";
  let unitB = "";

  beforeAll(async () => {
    await db
      .insert(managementCompanies)
      .values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." })
      .onConflictDoNothing();
    for (const id of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await db
        .insert(coproperties)
        .values({ id, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: `Conjunto ${id.slice(0, 4)}`, countryCode: "CO" })
        .onConflictDoNothing();
    }
    unitA = randomUUID();
    unitB = randomUUID();
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(units).values({ id: unitA, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `A-${unitA.slice(0, 6)}`, unitType: "apartamento", kindCode: "apartamento" }),
    );
    await ownerTx(DEV_COPROPERTY_B, (tx) =>
      tx.insert(units).values({ id: unitB, copropertyId: DEV_COPROPERTY_B, countryCode: "CO", unitCode: `B-${unitB.slice(0, 6)}`, unitType: "apartamento", kindCode: "apartamento" }),
    );
  });

  test("tenant A finds its own unit", async () => {
    const found = await asTenantA((tx) => findCallUnit(tx, unitA));
    expect(found?.id).toBe(unitA);
  });

  test("tenant A cannot resolve a unit of tenant B, so no call can be issued for it", async () => {
    const found = await asTenantA((tx) => findCallUnit(tx, unitB));
    expect(found).toBeNull();
  });

  test("tenant A never sees a unit membership of tenant B, even for the same user id", async () => {
    const member = await asTenantA((tx) => hasActiveUnitMembership(tx, unitB, DEV_USER_ALPHA));
    expect(member).toBe(false);
  });

  test("a room built from B's unit under A's coproperty is not B's room", () => {
    const forA = buildRoomName({ copropertyId: DEV_COPROPERTY_A, kind: "intercom", resourceId: unitB });
    const forB = buildRoomName({ copropertyId: DEV_COPROPERTY_B, kind: "intercom", resourceId: unitB });
    expect(forA).not.toBe(forB);
  });
});
