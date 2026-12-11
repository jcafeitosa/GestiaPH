// The runtime role keeps only the privileges the API uses on the tenancy anchor tables (migration 0082).
import { describe, expect, test, beforeAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { memberships } from "../db/schema.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "./owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

async function has(table: string, privilege: string): Promise<boolean> {
  const rows = await db.execute(sql`select has_table_privilege('gestiaph_app', ${table}, ${privilege}) as ok`);
  return (rows[0] as { ok: boolean }).ok;
}

describe.skipIf(!enabled)("gestiaph_app privileges on tenancy tables", () => {
  test("cannot create or delete coproperties or management companies", async () => {
    for (const table of ["coproperties", "management_companies"]) {
      expect(await has(table, "INSERT")).toBe(false);
      expect(await has(table, "DELETE")).toBe(false);
      expect(await has(table, "SELECT")).toBe(true);
    }
  });

  test("cannot update management companies", async () => {
    expect(await has("management_companies", "UPDATE")).toBe(false);
  });

  test("memberships: read and insert only", async () => {
    expect(await has("memberships", "SELECT")).toBe(true);
    expect(await has("memberships", "INSERT")).toBe(true);
    expect(await has("memberships", "UPDATE")).toBe(false);
    expect(await has("memberships", "DELETE")).toBe(false);
  });

  test("memberships: SELECT ... FOR SHARE is allowed to gestiaph_app (SELECT only); vendor_lock_opener_membership still limits it to the session user", async () => {
    const error = await db
      .transaction(async (tx) => {
        await tx.execute(sql`set local role gestiaph_app`);
        await tx.execute(sql`select 1 from memberships for share`);
      })
      .then(
        () => "selected",
        (err) =>
          String(err instanceof Error ? err.message : err) +
          " " +
          String((err as { cause?: { message?: string } }).cause?.message ?? ""),
      );
    expect(error).toBe("selected");
  });
});

describe.skipIf(!enabled)("vendor_lock_opener_membership (M43, migration 0085)", () => {
  const mcId = randomUUID();
  const coA = randomUUID();
  const coB = randomUUID();
  const presidente = `lock-pres-${randomUUID()}`;
  const consejero = `lock-con-${randomUUID()}`;
  /** Consejo member of coproperty B only. Must never be visible to a lock taken for coproperty A. */
  const outsider = `lock-outsider-${randomUUID()}`;

  beforeAll(async () => {
    const now = new Date();
    for (const id of [presidente, consejero, outsider]) {
      await db.insert(user).values({ id, name: id, email: `${id}@test.local`, createdAt: now, updatedAt: now }).onConflictDoNothing();
    }
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Lock function test" });
    await ownerInsertCopropertiesLinked([
      { id: coA, managementCompanyId: mcId, displayName: "Lock A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "Lock B", countryCode: "CO" },
    ]);
    await ownerTx(coA, (tx) =>
      tx.insert(memberships).values([
        { userId: presidente, copropertyId: coA, managementCompanyId: mcId, roles: ["presidente_consejo"] },
        { userId: consejero, copropertyId: coA, managementCompanyId: mcId, roles: ["consejero"] },
      ]),
    );
    await ownerTx(coB, (tx) =>
      tx.insert(memberships).values({
        userId: outsider,
        copropertyId: coB,
        managementCompanyId: mcId,
        roles: ["secretario_consejo"],
      }),
    );
  });

  /** Runs the lock as gestiaph_app with the given session user and coproperty GUCs. */
  async function lockAs(sessionUser: string, scopeCoproperty: string, pCoproperty: string, role: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${sessionUser}, true)`);
      await tx.execute(sql`select set_config('app.coproperty_id', ${scopeCoproperty}, true)`);
      await tx.execute(sql`set local role gestiaph_app`);
      const rows = await tx.execute(sql`select vendor_lock_opener_membership(${pCoproperty}::uuid, ${role}::text) as ok`);
      return (rows[0] as { ok: boolean }).ok;
    });
  }

  /** The error text and the named constraint of a lock that is refused (the RAISE sets CONSTRAINT). */
  async function lockError(sessionUser: string, scopeCoproperty: string, pCoproperty: string, role: string): Promise<string> {
    return lockAs(sessionUser, scopeCoproperty, pCoproperty, role).then(
      () => "selected",
      (err) => {
        const pg = ((err as { cause?: object }).cause ?? err) as { message?: string; constraint?: string };
        return `${pg.message ?? ""} ${pg.constraint ?? ""}`;
      },
    );
  }

  test("returns true when the session user holds the declared role in the coproperty", async () => {
    expect(await lockAs(presidente, coA, coA, "presidente_consejo")).toBe(true);
  });

  test("returns false when the session user lacks the declared role", async () => {
    expect(await lockAs(consejero, coA, coA, "presidente_consejo")).toBe(false);
  });

  test("returns false for a user with no membership in the coproperty, even one who is a member elsewhere", async () => {
    // The outsider holds secretario_consejo in coproperty B. Scoped to A, the lock sees no row for that user.
    expect(await lockAs(outsider, coA, coA, "secretario_consejo")).toBe(false);
  });

  test("raises when app.user_id is empty", async () => {
    const error = await lockError("", coA, coA, "presidente_consejo");
    expect(error).toMatch(/no session user/);
    expect(error).toMatch(/vendor_lock_opener_membership\.no_session_user/);
  });

  test("raises when the coproperty argument is not the scoped coproperty", async () => {
    const error = await lockError(presidente, coA, coB, "presidente_consejo");
    expect(error).toMatch(/coproperty scope does not match/);
    expect(error).toMatch(/vendor_lock_opener_membership\.scope/);
  });
});
