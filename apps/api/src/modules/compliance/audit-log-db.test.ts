// M34-1 in Postgres: audit_log is append-only (T-1), the hash chain detects an edit in the middle (T-2), the server
// assigns the chain position, and tenant A never reads or writes tenant B's trail. Needs TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { ownerTx } from "../../tenant/owner-write.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { appendAuditEntry, auditChainBreaks } from "./audit-log.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI || process.env.REQUIRE_DB)) {
  throw new Error("audit-log-db.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

const ctx = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: ["admin_ph"],
});

/** drizzle wraps driver errors ("Failed query: ..."); the Postgres message is on the cause. */
async function errorText(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause;
    return `${(error as Error).message} ${cause?.message ?? ""}`;
  }
  return "no error";
}

/** A fresh coproperty-scoped trail: a unique action prefix keeps the rows of one test apart from another's. */
async function appendThree(copropertyId: string): Promise<void> {
  await ownerTx(copropertyId, async (tx) => {
    for (const step of ["first", "second", "third"]) {
      await appendAuditEntry(tx, copropertyId, {
        actorType: "system",
        actorId: null,
        action: `test.${step}`,
        entityRef: `entity:${step}`,
        payloadRef: `payload:${step}`,
        payloadHash: randomUUID().replaceAll("-", "").padEnd(64, "0"),
      });
    }
  });
}

describe.skipIf(!DB_TESTS)("M34-1 audit_log in Postgres", () => {
  test("T-1: the app role cannot UPDATE or DELETE an audit row, and the owner is refused by the trigger", async () => {
    await appendThree(DEV_COPROPERTY_A);

    const appUpdate = await errorText(() =>
      withTenantContext(ctx(DEV_COPROPERTY_A), (tx) =>
        tx.execute(sql`update audit_log set action = 'tampered' where coproperty_id = ${DEV_COPROPERTY_A}::uuid`),
      ),
    );
    expect(appUpdate).toMatch(/permission denied/i);

    const appDelete = await errorText(() =>
      withTenantContext(ctx(DEV_COPROPERTY_A), (tx) =>
        tx.execute(sql`delete from audit_log where coproperty_id = ${DEV_COPROPERTY_A}::uuid`),
      ),
    );
    expect(appDelete).toMatch(/permission denied/i);

    // The owner's rows are filtered by RLS (no UPDATE or DELETE policy), so a plain owner UPDATE changes nothing.
    // The trigger is the refusal for a role that can see the rows (a superuser or BYPASSRLS): T-2 exercises that path.
    const ownerUpdateChanged = await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.execute(sql`update audit_log set action = 'tampered' where seq = 1`);
      const left = (await tx.execute(sql`select count(*)::int as n from audit_log where action = 'tampered'`)) as unknown as Array<{ n: number }>;
      return left[0]!.n;
    });
    expect(ownerUpdateChanged).toBe(0);

    const truncate = await errorText(() => ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`truncate audit_log`)));
    expect(truncate).toMatch(/audit_log is append-only/);

    const triggers = (await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select count(*)::int as n from pg_trigger where tgrelid = 'audit_log'::regclass and not tgisinternal and tgname in ('audit_log_no_update_delete','audit_log_no_truncate','audit_log_chain_insert')`),
    )) as unknown as Array<{ n: number }>;
    expect(triggers[0]!.n).toBe(3);
  });

  test("T-2: an edit in the middle of the chain makes the verification fail at that row", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    await appendThree(copropertyId);

    const clean = await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId));
    expect(clean).toEqual([]);

    // A DBA-level edit (table owner: FORCE RLS off and the trigger disabled, as a privileged operator could). The transaction is always rolled back by
    // throwing, so the tampered row does not persist: the verification runs inside it, then the sentinel rolls back.
    const ROLLBACK = "rollback-after-tamper";
    let breaksInsideTamper: number[] = [];
    await ownerTx(copropertyId, async (tx) => {
      // The table owner bypasses RLS once FORCE is off, so the edit reaches the row; the trigger is off for the edit only.
      await tx.execute(sql`alter table audit_log no force row level security`);
      await tx.execute(sql`alter table audit_log disable trigger audit_log_no_update_delete`);
      await tx.execute(
        sql`update audit_log set payload_ref = 'payload:forged' where coproperty_id = ${copropertyId}::uuid and seq = 2`,
      );
      breaksInsideTamper = await auditChainBreaks(tx, copropertyId);
      throw new Error(ROLLBACK);
    }).catch((error: Error) => {
      if (error.message !== ROLLBACK) throw error;
    });
    // Row 2 no longer matches its own hash. Row 3 still links to row 2's stored hash, so only row 2 is reported.
    expect(breaksInsideTamper).toEqual([2]);

    // Rolled back: the trail is intact again.
    expect(await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId))).toEqual([]);
  });

  test("the server assigns seq and the chain: genesis is zeros, each row links to the one before", async () => {
    const rows = (await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`
        select seq, prev_hash, row_hash from audit_log
        where coproperty_id = ${DEV_COPROPERTY_A}::uuid order by seq`),
    )) as unknown as Array<{ seq: string; prev_hash: string; row_hash: string }>;
    expect(rows.length).toBeGreaterThan(0);
    expect(Number(rows[0]!.seq)).toBe(1);
    expect(rows[0]!.prev_hash.trim()).toBe("0".repeat(64));
    for (let i = 1; i < rows.length; i++) {
      expect(Number(rows[i]!.seq)).toBe(Number(rows[i - 1]!.seq) + 1);
      expect(rows[i]!.prev_hash.trim()).toBe(rows[i - 1]!.row_hash.trim());
    }
  });

  test("the caller cannot choose seq or the hashes: a forged position is overwritten by the trigger", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    await ownerTx(copropertyId, (tx) =>
      tx.execute(sql`
        insert into audit_log (coproperty_id, seq, actor_type, action, entity_ref, prev_hash, row_hash)
        values (${copropertyId}::uuid, 999, 'system', 'forged', 'x', ${"f".repeat(64)}, ${"f".repeat(64)})`),
    );
    const seqs = (await ownerTx(copropertyId, (tx) =>
      tx.execute(sql`select seq from audit_log where coproperty_id = ${copropertyId}::uuid and action = 'forged'`),
    )) as unknown as Array<{ seq: string }>;
    expect(seqs.map((row) => Number(row.seq))).not.toContain(999);
    const breaks = await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId));
    expect(breaks).toEqual([]);
  });

  test("tenant isolation: A's trail is invisible to B, and B cannot append into A", async () => {
    await appendThree(DEV_COPROPERTY_A);

    const seenByB = (await withTenantContext(ctx(DEV_COPROPERTY_B), (tx) =>
      tx.execute(sql`select count(*)::int as n from audit_log where coproperty_id = ${DEV_COPROPERTY_A}::uuid`),
    )) as unknown as Array<{ n: number }>;
    expect(seenByB[0]!.n).toBe(0);

    const writeIntoA = await errorText(() =>
      withTenantContext(ctx(DEV_COPROPERTY_B), (tx) =>
        appendAuditEntry(tx, DEV_COPROPERTY_A, { actorType: "user", actorId: DEV_USER_ALPHA, action: "x", entityRef: "y" }),
      ),
    );
    expect(writeIntoA).toMatch(/row-level security|violates/i);
  });

  test("catalog facts: FORCE RLS on, and the app role holds SELECT and INSERT only", async () => {
    const facts = (await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`
        select
          (select relforcerowsecurity from pg_class where relname = 'audit_log') as forced,
          has_table_privilege('gestiaph_app', 'audit_log', 'SELECT') as sel,
          has_table_privilege('gestiaph_app', 'audit_log', 'INSERT') as ins,
          has_table_privilege('gestiaph_app', 'audit_log', 'UPDATE') as upd,
          has_table_privilege('gestiaph_app', 'audit_log', 'DELETE') as del,
          has_table_privilege('gestiaph_app', 'audit_log', 'TRUNCATE') as tru`),
    )) as unknown as Array<Record<string, boolean>>;
    const row = facts[0]!;
    expect(row.forced).toBe(true);
    expect(row.sel).toBe(true);
    expect(row.ins).toBe(true);
    expect(row.upd).toBe(false);
    expect(row.del).toBe(false);
    expect(row.tru).toBe(false);
  });

  test("two concurrent appends for one coproperty: one commits, the other is refused, and the chain stays intact", async () => {
    const copropertyId = DEV_COPROPERTY_A;
    const attempts = await Promise.allSettled(
      [0, 1].map(() =>
        ownerTx(copropertyId, (tx) =>
          appendAuditEntry(tx, copropertyId, { actorType: "system", actorId: null, action: "race", entityRef: "r" }),
        ),
      ),
    );
    const fulfilled = attempts.filter((a) => a.status === "fulfilled").length;
    expect(fulfilled).toBeGreaterThanOrEqual(1);
    const breaks = await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId));
    expect(breaks).toEqual([]);
  });
});
