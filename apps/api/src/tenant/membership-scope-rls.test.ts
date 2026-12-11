// P0 (CISO, after #241): the management-company scope of a session came from memberships.management_company_id, which an
// application session could write for any company. Migration 0085 closes it on real Postgres, as the non-superuser owner:
//   - memberships INSERT/UPDATE (gestiaph_app): RESTRICTIVE WITH CHECK, an ACTIVE coproperty_management link must exist for
//     the row's (coproperty_id, management_company_id). Column UPDATE: only roles. coproperty_id, management_company_id and
//     user_id are not updatable by the app role.
//   - coproperties and management_companies (gestiaph_app): no INSERT, no DELETE. UPDATE on display_name (coproperties) and
//     legal_name (management_companies) only.
//   - tenant/guard.ts findDbMembership: the scope comes from an ACTIVE link; no ACTIVE link, no membership (fail closed).
// Every session runs in a transaction that always rolls back. Needs TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { copropertyManagements, coproperties, managementCompanies, memberships, user } from "../db/schema.ts";
import { findDbMembership } from "./guard.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "./owner-write.ts";
import { enterUserContext, type DbTx } from "./rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

type Scope = { copropertyId?: string; managementCompanyId?: string };
type Attempt<T> = { ok: true; value: T } | { ok: false; error: unknown };

const ROLLBACK = new Error("rollback");

/**
 * Runs fn as the app role with the given tenant scope, then rolls back. A refusal is returned, not thrown. After a refused
 * statement the transaction is aborted, so each session makes one attempt.
 */
async function session<T>(userId: string, scope: Scope, fn: (tx: DbTx) => Promise<T>): Promise<Attempt<T>> {
  let outcome: Attempt<T> | undefined;
  try {
    await db.transaction(async (tx) => {
      await enterUserContext(tx, userId);
      await tx.execute(sql`select set_config('app.coproperty_id', ${scope.copropertyId ?? ""}, true)`);
      await tx.execute(sql`select set_config('app.management_company_id', ${scope.managementCompanyId ?? ""}, true)`);
      try {
        outcome = { ok: true, value: await fn(tx) };
      } catch (error) {
        outcome = { ok: false, error };
      }
      throw ROLLBACK;
    });
  } catch (err) {
    if (err !== ROLLBACK) throw err;
  }
  if (!outcome) throw new Error("session did not run");
  return outcome;
}

/** Rows changed by an UPDATE or DELETE, from the driver's command result (never RETURNING). */
function affected(result: unknown): number {
  const count = (result as { count?: unknown } | null)?.count;
  if (typeof count !== "number") throw new Error("driver result has no affected-row count");
  return count;
}

function errorText(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = err.cause instanceof Error ? err.cause : undefined;
  return `${err.message} ${cause?.message ?? ""}`;
}

/** Moves the open link of a coproperty to a management company on the owner connection (the operator's path). */
function setLinkStatus(
  copropertyId: string,
  managementCompanyId: string,
  change: { status: "PENDING_ONBOARDING" | "SUSPENDED" | "TERMINATED"; endedAt?: Date },
): Promise<void> {
  return ownerTx(copropertyId, async (tx) => {
    await tx
      .update(copropertyManagements)
      .set(change)
      .where(
        and(
          eq(copropertyManagements.copropertyId, copropertyId),
          eq(copropertyManagements.managementCompanyId, managementCompanyId),
          isNull(copropertyManagements.endedAt),
        ),
      );
  });
}

const isRlsRefusal = (err: unknown) => /row-level security/i.test(errorText(err));
const isPermissionDenied = (err: unknown) => /permission denied/i.test(errorText(err));

describe.skipIf(!DB_TESTS)("memberships and root tenant rows: a session cannot grant itself a management-company scope (0085)", () => {
  const run = randomUUID().slice(0, 8);
  const mcOwn = randomUUID(); // ACTIVE link to coA; PENDING_ONBOARDING and SUSPENDED links to the other two coproperties
  const mcOther = randomUUID(); // ACTIVE link to coB only; never linked to coA
  const coA = randomUUID(); // ACTIVE link to mcOwn
  const coB = randomUUID(); // ACTIVE link to mcOther
  const coPending = randomUUID(); // PENDING_ONBOARDING link to mcOwn
  const coSuspended = randomUUID(); // SUSPENDED link to mcOwn
  const userA = `msc-a-${run}`; // member of coA under mcOwn
  const userB = `msc-b-${run}`; // member of coB under mcOther
  const userNew = `msc-new-${run}`; // the user the attacker tries to add
  const userPending = `msc-p-${run}`; // member of coPending, under mcOwn (no ACTIVE link)
  const userSuspended = `msc-s-${run}`; // member of coSuspended, under mcOwn (no ACTIVE link)
  const userNoLink = `msc-n-${run}`; // member of coA naming mcOther, whose link to coA is TERMINATED (no ACTIVE link)
  const userIds = [userA, userB, userNew, userPending, userSuspended, userNoLink];

  beforeAll(async () => {
    const now = new Date();
    await db.insert(user).values(
      userIds.map((id) => ({ id, name: id, email: `${id}@test.local`, emailVerified: true, createdAt: now, updatedAt: now })),
    );
    await ownerInsertManagementCompanies([
      { id: mcOwn, legalName: `Scope own ${run}` },
      { id: mcOther, legalName: `Scope other ${run}` },
    ]);
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcOwn, displayName: `Scope A ${run}`, countryCode: "CO" },
      { id: coB, managementCompanyId: mcOther, displayName: `Scope B ${run}`, countryCode: "CO" },
      { id: coPending, managementCompanyId: mcOwn, displayName: `Scope P ${run}`, countryCode: "CO" },
      { id: coSuspended, managementCompanyId: mcOwn, displayName: `Scope S ${run}`, countryCode: "CO" },
    ]);
    await ownerLinkActive(coA, mcOwn);
    await ownerLinkActive(coB, mcOther);
    // 0085 binds the owner connection too (it inherits gestiaph_app, infra/postgres/sql/owner-bootstrap.sql), so a membership
    // can be written only under an ACTIVE link. Each non-ACTIVE state is reached the way it happens in production: the
    // link is ACTIVE when the membership is written, then the link moves on (suspended, pending, ended).
    await ownerLinkActive(coPending, mcOwn);
    await ownerLinkActive(coSuspended, mcOwn);
    await ownerLinkActive(coA, mcOther);
    for (const row of [
      { userId: userA, copropertyId: coA, managementCompanyId: mcOwn, roles: ["admin_ph"] },
      { userId: userB, copropertyId: coB, managementCompanyId: mcOther, roles: ["admin_ph"] },
      { userId: userPending, copropertyId: coPending, managementCompanyId: mcOwn, roles: ["copropietario"] },
      { userId: userSuspended, copropertyId: coSuspended, managementCompanyId: mcOwn, roles: ["copropietario"] },
      { userId: userNoLink, copropertyId: coA, managementCompanyId: mcOther, roles: ["copropietario"] },
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(memberships).values(row));
    }
    await setLinkStatus(coPending, mcOwn, { status: "PENDING_ONBOARDING" });
    await setLinkStatus(coSuspended, mcOwn, { status: "SUSPENDED" });
    await setLinkStatus(coA, mcOther, { status: "TERMINATED", endedAt: new Date() });
  });

  afterAll(async () => {
    // Owner deletes under FORCE RLS: both root scopes must be set. Links and memberships cascade with the coproperties.
    for (const [co, mc] of [
      [coA, mcOwn],
      [coB, mcOther],
      [coPending, mcOwn],
      [coSuspended, mcOwn],
    ] as const) {
      await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.coproperty_id', ${co}, true)`);
        await tx.execute(sql`select set_config('app.management_company_id', ${mc}, true)`);
        await tx.delete(coproperties).where(eq(coproperties.id, co));
      });
    }
    for (const mc of [mcOwn, mcOther]) {
      await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.management_company_id', ${mc}, true)`);
        await tx.delete(managementCompanies).where(eq(managementCompanies.id, mc));
      });
    }
    await db.delete(user).where(inArray(user.id, userIds));
  });

  describe("memberships INSERT: a membership may name a company only with an ACTIVE link", () => {
    test("a coproperty X session cannot add a membership naming M2, which has no link to X", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.insert(memberships).values({ userId: userNew, copropertyId: coA, managementCompanyId: mcOther, roles: ["admin_ph"] }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isRlsRefusal(r.error)).toBe(true);
    });

    test("the M2 scope itself cannot add a membership to X either (no link between X and M2)", async () => {
      const r = await session(userB, { copropertyId: coA, managementCompanyId: mcOther }, (tx) =>
        tx.insert(memberships).values({ userId: userNew, copropertyId: coA, managementCompanyId: mcOther, roles: ["admin_ph"] }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isRlsRefusal(r.error)).toBe(true);
    });

    test("a session cannot add a membership to another coproperty (tenant WITH CHECK, unchanged)", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.insert(memberships).values({ userId: userNew, copropertyId: coB, managementCompanyId: mcOther, roles: ["admin_ph"] }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isRlsRefusal(r.error)).toBe(true);
    });

    test("a PENDING_ONBOARDING link does not grant the scope", async () => {
      const r = await session(userPending, { copropertyId: coPending, managementCompanyId: mcOwn }, (tx) =>
        tx.insert(memberships).values({ userId: userNew, copropertyId: coPending, managementCompanyId: mcOwn, roles: ["admin_ph"] }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isRlsRefusal(r.error)).toBe(true);
    });

    test("a SUSPENDED link does not grant the scope", async () => {
      const r = await session(userSuspended, { copropertyId: coSuspended, managementCompanyId: mcOwn }, (tx) =>
        tx.insert(memberships).values({ userId: userNew, copropertyId: coSuspended, managementCompanyId: mcOwn, roles: ["admin_ph"] }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isRlsRefusal(r.error)).toBe(true);
    });

    test("legitimate: a session adds a membership naming its own company with an ACTIVE link (invitation path)", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.insert(memberships).values({ userId: userNew, copropertyId: coA, managementCompanyId: mcOwn, roles: ["copropietario"] }),
      );
      expect(r.ok).toBe(true);
    });
  });

  describe("memberships UPDATE: only roles is writable by the app role", () => {
    test("a session cannot move its own membership to another management company (column grant)", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(memberships).set({ managementCompanyId: mcOther }).where(eq(memberships.userId, userA)),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("a session cannot move a membership to another coproperty (column grant)", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(memberships).set({ copropertyId: coB }).where(eq(memberships.userId, userA)),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("a session cannot re-key a membership to another user (column grant)", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(memberships).set({ userId: userB }).where(eq(memberships.userId, userA)),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("a session cannot update a membership of another coproperty (no rows, tenant USING)", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(memberships).set({ roles: ["admin_ph"] }).where(eq(memberships.userId, userB)),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(0);
    });

    test("legitimate: roles changes inside the coproperty still work", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(memberships).set({ roles: ["copropietario"] }).where(eq(memberships.userId, userA)),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(1);
    });
  });

  describe("coproperties and management_companies: the app role creates and deletes no root rows", () => {
    test("INSERT on coproperties is refused", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.insert(coproperties).values({ id: randomUUID(), managementCompanyId: mcOwn, displayName: "x", countryCode: "CO" }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("DELETE on coproperties is refused", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.delete(coproperties).where(eq(coproperties.id, coA)),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("UPDATE of coproperties.management_company_id is refused (the root's scope is not editable)", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(coproperties).set({ managementCompanyId: mcOther }).where(eq(coproperties.id, coA)),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("UPDATE of coproperties.country_code is refused (jurisdiction stays with the owner)", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(coproperties).set({ countryCode: "EC" }).where(eq(coproperties.id, coA)),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("legitimate: UPDATE of coproperties.display_name in its own scope", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(coproperties).set({ displayName: `Renombrado ${run}` }).where(eq(coproperties.id, coA)),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(1);
    });

    test("INSERT on management_companies is refused", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.insert(managementCompanies).values({ id: randomUUID(), legalName: "x" }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("DELETE on management_companies is refused", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.delete(managementCompanies).where(eq(managementCompanies.id, mcOwn)),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("legitimate: UPDATE of management_companies.legal_name in its own scope", async () => {
      const r = await session(userA, { copropertyId: coA, managementCompanyId: mcOwn }, (tx) =>
        tx.update(managementCompanies).set({ legalName: `Scope own renamed ${run}` }).where(eq(managementCompanies.id, mcOwn)),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(1);
    });
  });

  describe("findDbMembership (tenant guard): the scope comes from an ACTIVE link, fail closed otherwise", () => {
    test("an ACTIVE link for the membership's company gives the membership", async () => {
      const m = await findDbMembership(userA, coA);
      expect(m?.managementCompanyId).toBe(mcOwn);
    });

    test("a membership whose company has no link to the coproperty is refused", async () => {
      expect(await findDbMembership(userNoLink, coA)).toBeNull();
    });

    test("a PENDING_ONBOARDING link is refused", async () => {
      expect(await findDbMembership(userPending, coPending)).toBeNull();
    });

    test("a SUSPENDED link is refused", async () => {
      expect(await findDbMembership(userSuspended, coSuspended)).toBeNull();
    });

    test("no membership, no scope", async () => {
      expect(await findDbMembership(userB, coA)).toBeNull();
    });
  });
});
