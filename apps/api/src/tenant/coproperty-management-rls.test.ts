// coproperty_management (the management company <-> coproperty link), real Postgres, as the non-superuser owner.
// Product rule: a management company never creates the link by itself, and no application session creates one. Migration
// 0074 (decision after the security review of #241):
//   - INSERT: REVOKE for gestiaph_app (no grant, so every application session is refused, whatever its GUCs). The only
//     policy is for gestiaph_owner, scoped by app.coproperty_id (the platform operator's path). A GUC check cannot tell
//     management-company staff inside coproperty X from the coproperty, so no GUC policy is granted to the app role.
//   - SELECT: the coproperty or its management company (unchanged, migration 0003).
//   - UPDATE: the management company on its own rows, the coproperty on its own rows. Column grant: status and ended_at.
//   - Status guard (BEFORE UPDATE trigger): TERMINATED is final; setting TERMINATED fills ended_at; gestiaph_app may only
//     move ACTIVE->SUSPENDED, ACTIVE->TERMINATED, SUSPENDED->TERMINATED, PENDING_ONBOARDING->TERMINATED; the owner may do
//     anything except undo TERMINATED.
//   - DELETE: no policy and no grant for gestiaph_app. Links end by status, never by delete.
// Every test runs in a transaction that always rolls back, so the fixtures stay the only rows left behind.
// Needs TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { copropertyManagements } from "../db/schema.ts";
import { DEV_USER_ALPHA } from "./dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "./owner-write.ts";
import { enterUserContext, type DbTx } from "./rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

type Scope = { copropertyId?: string; managementCompanyId?: string };
type Attempt<T> = { ok: true; value: T } | { ok: false; error: unknown };

const ROLLBACK = new Error("rollback");

/**
 * Runs fn as the app role with the given tenant scope, then rolls back. A refusal is returned, not thrown. After a
 * refused statement the transaction is aborted, so each session makes one attempt.
 */
async function session<T>(scope: Scope, fn: (tx: DbTx) => Promise<T>): Promise<Attempt<T>> {
  let outcome: Attempt<T> | undefined;
  try {
    await db.transaction(async (tx) => {
      await enterUserContext(tx, DEV_USER_ALPHA);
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

/** Rows changed by an UPDATE or DELETE, from the driver's command result (never RETURNING, see cross-tenant-rls). */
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

const isRlsRefusal = (err: unknown) => /row-level security/i.test(errorText(err));
const isPermissionDenied = (err: unknown) => /permission denied/i.test(errorText(err));

describe.skipIf(!DB_TESTS)("coproperty_management: a link is born only under the coproperty's scope (migration 0074)", () => {
  const mcOwn = randomUUID();
  const mcOther = randomUUID();
  const coA = randomUUID();
  const coB = randomUUID();
  const linkA = randomUUID(); // coA, managed by mcOwn
  const linkB = randomUUID(); // coB, managed by mcOther

  beforeAll(async () => {
    await ownerInsertManagementCompanies([
      { id: mcOwn, legalName: "Link test MC own" },
      { id: mcOther, legalName: "Link test MC other" },
    ]);
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcOwn, displayName: "Link A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcOther, displayName: "Link B", countryCode: "CO" },
    ]);
    await ownerTx(coA, (tx) =>
      tx.insert(copropertyManagements).values({ id: linkA, managementCompanyId: mcOwn, copropertyId: coA, status: "ACTIVE" }),
    );
    await ownerTx(coB, (tx) =>
      tx.insert(copropertyManagements).values({ id: linkB, managementCompanyId: mcOther, copropertyId: coB, status: "ACTIVE" }),
    );
  });

  afterAll(async () => {
    // Links are never deleted by the app role; the owner removes the coproperties and their links cascade.
    for (const [co, mc] of [
      [coA, mcOwn],
      [coB, mcOther],
    ] as const) {
      await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.coproperty_id', ${co}, true)`);
        await tx.execute(sql`select set_config('app.management_company_id', ${mc}, true)`);
        await tx.execute(sql`delete from coproperties where id = ${co}::uuid`);
      });
    }
    for (const mc of [mcOwn, mcOther]) {
      await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.management_company_id', ${mc}, true)`);
        await tx.execute(sql`delete from management_companies where id = ${mc}::uuid`);
      });
    }
  });

  describe("INSERT: no application session creates a link; the owner connection does", () => {
    test("a management-company-only session cannot insert a link to another coproperty", async () => {
      const r = await session({ managementCompanyId: mcOwn }, (tx) =>
        tx.insert(copropertyManagements).values({ managementCompanyId: mcOwn, copropertyId: coB, status: "ACTIVE" }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("a management-company-only session cannot insert a link to its own coproperty either", async () => {
      const r = await session({ managementCompanyId: mcOwn }, (tx) =>
        tx.insert(copropertyManagements).values({ managementCompanyId: mcOwn, copropertyId: coA, status: "ACTIVE" }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("a coproperty session cannot insert a link to a different coproperty", async () => {
      const r = await session({ copropertyId: coA }, (tx) =>
        tx.insert(copropertyManagements).values({ managementCompanyId: mcOwn, copropertyId: coB, status: "ACTIVE" }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("a coproperty session cannot insert a link for its own coproperty either (no INSERT grant)", async () => {
      const r = await session({ copropertyId: coB }, (tx) =>
        tx.insert(copropertyManagements).values({ managementCompanyId: mcOwn, copropertyId: coB, status: "ACTIVE" }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("the owner connection inserts a link under the coproperty's own scope", async () => {
      const id = randomUUID();
      await ownerTx(coA, (tx) =>
        // An ended link: linkA is still active, and one active link per (management company, coproperty) is unique.
        tx.insert(copropertyManagements).values({ id, managementCompanyId: mcOwn, copropertyId: coA, status: "TERMINATED", endedAt: new Date() }),
      );
      const [row] = await ownerTx(coA, (tx) =>
        tx.execute<{ n: number }>(sql`select count(*)::int as n from coproperty_management where id = ${id}::uuid`),
      );
      expect(Number(row?.n ?? 0)).toBe(1);
    });

    test("the owner connection under another coproperty's scope cannot insert a link to coB (FORCE RLS, owner policy)", async () => {
      let error: unknown;
      try {
        await ownerTx(coA, (tx) =>
          tx.insert(copropertyManagements).values({ managementCompanyId: mcOwn, copropertyId: coB, status: "TERMINATED", endedAt: new Date() }),
        );
      } catch (err) {
        error = err;
      }
      expect(error).toBeDefined();
      expect(isRlsRefusal(error)).toBe(true);
    });
  });

  describe("UPDATE: status and ended_at only, on the own side", () => {
    test("the management company can suspend its own link (ACTIVE -> SUSPENDED, the guard allows it)", async () => {
      const r = await session({ managementCompanyId: mcOwn }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'SUSPENDED' where id = ${linkA}::uuid`),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(1);
    });

    test("the management company cannot change coproperty_id of its link", async () => {
      const r = await session({ managementCompanyId: mcOwn }, (tx) =>
        tx.execute(sql`update coproperty_management set coproperty_id = ${coB}::uuid where id = ${linkA}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("the management company cannot change management_company_id of its link", async () => {
      const r = await session({ managementCompanyId: mcOwn }, (tx) =>
        tx.execute(sql`update coproperty_management set management_company_id = ${mcOther}::uuid where id = ${linkA}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("the management company cannot update another management company's link", async () => {
      const r = await session({ managementCompanyId: mcOwn }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'TERMINATED', ended_at = now() where id = ${linkB}::uuid`),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(0);
    });

    test("the coproperty can end its own suspended link (SUSPENDED -> TERMINATED)", async () => {
      const r = await session({ copropertyId: coA }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'TERMINATED', ended_at = now() where id = ${linkA}::uuid`),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(1);
    });

    test("the coproperty cannot change coproperty_id or management_company_id of its link", async () => {
      const toOtherCo = await session({ copropertyId: coA }, (tx) =>
        tx.execute(sql`update coproperty_management set coproperty_id = ${coB}::uuid where id = ${linkA}::uuid`),
      );
      expect(toOtherCo.ok).toBe(false);
      if (!toOtherCo.ok) expect(isPermissionDenied(toOtherCo.error)).toBe(true);

      const toOtherMc = await session({ copropertyId: coA }, (tx) =>
        tx.execute(sql`update coproperty_management set management_company_id = ${mcOther}::uuid where id = ${linkA}::uuid`),
      );
      expect(toOtherMc.ok).toBe(false);
      if (!toOtherMc.ok) expect(isPermissionDenied(toOtherMc.error)).toBe(true);
    });

    test("the coproperty cannot update another coproperty's link", async () => {
      const r = await session({ copropertyId: coA }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'TERMINATED', ended_at = now() where id = ${linkB}::uuid`),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(0);
    });
  });

  describe("DELETE: a link is never deleted", () => {
    test("the management company cannot DELETE its link", async () => {
      const r = await session({ managementCompanyId: mcOwn }, (tx) =>
        tx.execute(sql`delete from coproperty_management where id = ${linkA}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("the coproperty cannot DELETE its link", async () => {
      const r = await session({ copropertyId: coA }, (tx) =>
        tx.execute(sql`delete from coproperty_management where id = ${linkA}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isPermissionDenied(r.error)).toBe(true);
    });

    test("the owner connection under the coproperty's scope deletes no link (no DELETE policy)", async () => {
      const removed = await ownerTx(coA, (tx) => tx.execute(sql`delete from coproperty_management where id = ${linkA}::uuid`));
      expect(affected(removed)).toBe(0);
    });
  });

  describe("SELECT: the link is visible to its coproperty and its management company only", () => {
    test("the other coproperty cannot read the link", async () => {
      const r = await session({ copropertyId: coA }, (tx) =>
        tx.execute(sql`select id from coproperty_management where id = ${linkB}::uuid`),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.value.length).toBe(0);
    });

    test("another management company cannot read the link", async () => {
      const r = await session({ managementCompanyId: mcOwn }, (tx) =>
        tx.execute(sql`select id from coproperty_management where id = ${linkB}::uuid`),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.value.length).toBe(0);
    });

    test("the coproperty and its management company both read their own link", async () => {
      const asCoB = await session({ copropertyId: coB }, (tx) =>
        tx.execute(sql`select id from coproperty_management where id = ${linkB}::uuid`),
      );
      expect(asCoB.ok && asCoB.value.length).toBe(1);
      const asMcOther = await session({ managementCompanyId: mcOther }, (tx) =>
        tx.execute(sql`select id from coproperty_management where id = ${linkB}::uuid`),
      );
      expect(asMcOther.ok && asMcOther.value.length).toBe(1);
    });
  });
});

describe.skipIf(!DB_TESTS)("coproperty_management: status guard (migration 0074 trigger)", () => {
  const mc = randomUUID();
  const coOf = new Map<string, string>(); // link id -> its coproperty
  const created: string[] = [];

  beforeAll(async () => {
    await ownerInsertManagementCompanies([{ id: mc, legalName: "Guard test MC" }]);
  });

  /** A fresh coproperty under `mc` with one link in `status`, inserted on the owner connection. */
  async function makeLink(status: string, endedAt?: Date): Promise<{ co: string; link: string }> {
    const co = randomUUID();
    const link = randomUUID();
    await ownerInsertCoproperties([{ id: co, managementCompanyId: mc, displayName: "Guard", countryCode: "CO" }]);
    await ownerTx(co, (tx) =>
      tx.insert(copropertyManagements).values({ id: link, managementCompanyId: mc, copropertyId: co, status, endedAt: endedAt ?? null }),
    );
    coOf.set(link, co);
    created.push(co);
    return { co, link };
  }

  /** Reads the link as the owner, under its own coproperty's scope (FORCE RLS hides it otherwise). */
  async function statusOf(link: string): Promise<{ status: string; endedAt: Date | null }> {
    const co = coOf.get(link);
    if (!co) throw new Error("unknown link");
    const [row] = await ownerTx(co, (tx) =>
      tx.execute<{ status: string; ended_at: Date | null }>(sql`select status, ended_at from coproperty_management where id = ${link}::uuid`),
    );
    if (!row) throw new Error("link not visible to the owner");
    return { status: row.status, endedAt: row.ended_at ?? null };
  }

  /** Runs one UPDATE and reads the row back in the same session (sessions roll back, so the read must happen inside). */
  function updateThenRead(scope: Scope, link: string, change: ReturnType<typeof sql>) {
    return session(scope, async (tx) => {
      const res = await tx.execute(sql`update coproperty_management set ${change} where id = ${link}::uuid`);
      const [row] = await tx.execute<{ status: string; ended_at: Date | null }>(
        sql`select status, ended_at from coproperty_management where id = ${link}::uuid`,
      );
      return { changed: affected(res), status: row?.status, endedAt: row?.ended_at ?? null };
    });
  }

  const isGuardRefusal = (err: unknown) => /is final|is not allowed|changes only with a termination/i.test(errorText(err));

  afterAll(async () => {
    for (const co of created) {
      await db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.coproperty_id', ${co}, true)`);
        await tx.execute(sql`delete from coproperties where id = ${co}::uuid`);
      });
    }
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.management_company_id', ${mc}, true)`);
      await tx.execute(sql`delete from management_companies where id = ${mc}::uuid`);
    });
  });

  describe("TERMINATED is final", () => {
    test("the management company cannot reactivate a terminated link", async () => {
      const { link } = await makeLink("TERMINATED", new Date());
      const r = await session({ managementCompanyId: mc }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'ACTIVE' where id = ${link}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isGuardRefusal(r.error)).toBe(true);
      expect((await statusOf(link)).status).toBe("TERMINATED");
    });

    test("the coproperty cannot reactivate a terminated link", async () => {
      const { co, link } = await makeLink("TERMINATED", new Date());
      const r = await session({ copropertyId: co }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'ACTIVE' where id = ${link}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isGuardRefusal(r.error)).toBe(true);
      expect((await statusOf(link)).status).toBe("TERMINATED");
    });

    test("the owner cannot undo a termination either", async () => {
      const { co, link } = await makeLink("TERMINATED", new Date());
      let error: unknown;
      try {
        await ownerTx(co, (tx) => tx.execute(sql`update coproperty_management set status = 'SUSPENDED' where id = ${link}::uuid`));
      } catch (err) {
        error = err;
      }
      expect(error).toBeDefined();
      expect(isGuardRefusal(error)).toBe(true);
    });

    test("ended_at of a terminated link cannot change, even with the status unchanged", async () => {
      const { link } = await makeLink("TERMINATED", new Date("2026-01-01T00:00:00Z"));
      const r = await session({ managementCompanyId: mc }, (tx) =>
        tx.execute(sql`update coproperty_management set ended_at = now() where id = ${link}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isGuardRefusal(r.error)).toBe(true);
    });

    test("setting TERMINATED fills ended_at with now() when it is null", async () => {
      const { link } = await makeLink("ACTIVE");
      const before = Date.now();
      const r = await updateThenRead({ managementCompanyId: mc }, link, sql`status = 'TERMINATED'`);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value.changed).toBe(1);
      expect(r.value.status).toBe("TERMINATED");
      expect(r.value.endedAt).not.toBeNull();
      expect(new Date(r.value.endedAt as Date).getTime()).toBeGreaterThanOrEqual(before - 1000);
    });
  });

  describe("the application role moves only along the allowed transitions", () => {
    test("the coproperty cannot set ACTIVE on a pending link", async () => {
      const { co, link } = await makeLink("PENDING_ONBOARDING");
      const r = await session({ copropertyId: co }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'ACTIVE' where id = ${link}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isGuardRefusal(r.error)).toBe(true);
      expect((await statusOf(link)).status).toBe("PENDING_ONBOARDING");
    });

    test("the coproperty cannot set TRANSFERRING on an active link", async () => {
      const { co, link } = await makeLink("ACTIVE");
      const r = await session({ copropertyId: co }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'TRANSFERRING' where id = ${link}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isGuardRefusal(r.error)).toBe(true);
      expect((await statusOf(link)).status).toBe("ACTIVE");
    });

    test("the management company cannot reactivate a suspended link", async () => {
      const { link } = await makeLink("SUSPENDED");
      const r = await session({ managementCompanyId: mc }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'ACTIVE' where id = ${link}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isGuardRefusal(r.error)).toBe(true);
      expect((await statusOf(link)).status).toBe("SUSPENDED");
    });

    test("the application role cannot change ended_at without a status change", async () => {
      const { co, link } = await makeLink("ACTIVE");
      const r = await session({ copropertyId: co }, (tx) =>
        tx.execute(sql`update coproperty_management set ended_at = now() where id = ${link}::uuid`),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(isGuardRefusal(r.error)).toBe(true);
      expect((await statusOf(link)).endedAt).toBeNull();
    });

    test("the management company may suspend an active link", async () => {
      const { link } = await makeLink("ACTIVE");
      const r = await updateThenRead({ managementCompanyId: mc }, link, sql`status = 'SUSPENDED'`);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.value.changed).toBe(1);
        expect(r.value.status).toBe("SUSPENDED");
      }
    });

    test("the coproperty may terminate a suspended link", async () => {
      const { co, link } = await makeLink("SUSPENDED");
      const r = await updateThenRead({ copropertyId: co }, link, sql`status = 'TERMINATED', ended_at = now()`);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.value.changed).toBe(1);
        expect(r.value.status).toBe("TERMINATED");
      }
    });

    test("the management company may terminate a pending link", async () => {
      const { link } = await makeLink("PENDING_ONBOARDING");
      const r = await updateThenRead({ managementCompanyId: mc }, link, sql`status = 'TERMINATED'`);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.value.changed).toBe(1);
        expect(r.value.status).toBe("TERMINATED");
      }
    });

    test("the coproperty may terminate an active link", async () => {
      const { co, link } = await makeLink("ACTIVE");
      const r = await session({ copropertyId: co }, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'TERMINATED', ended_at = now() where id = ${link}::uuid`),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(affected(r.value)).toBe(1);
    });

    test("the owner may reactivate a suspended link", async () => {
      const { co, link } = await makeLink("SUSPENDED");
      const result = await ownerTx(co, (tx) =>
        tx.execute(sql`update coproperty_management set status = 'ACTIVE' where id = ${link}::uuid`),
      );
      expect(affected(result)).toBe(1);
      expect((await statusOf(link)).status).toBe("ACTIVE");
    });
  });
});
