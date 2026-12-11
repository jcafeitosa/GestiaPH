// M34-1 in Postgres: audit_log is append-only (T-1), the hash chain detects an edit, a removed row and a broken link
// (T-2), the server assigns the chain position and the timestamp, concurrent appends wait instead of failing, the app
// role can append, and tenant A never reads or writes tenant B's trail. Needs TEST_DATABASE_URL.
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

const sha = () => randomUUID().replaceAll("-", "").padEnd(64, "0");

/** Appends three rows for one coproperty, as the owner (setup path). */
async function appendThree(copropertyId: string): Promise<void> {
  await ownerTx(copropertyId, async (tx) => {
    for (const step of ["first", "second", "third"]) {
      await appendAuditEntry(tx, copropertyId, {
        actorType: "system",
        actorId: null,
        action: `test.${step}`,
        entityRef: `entity:${step}`,
        payloadRef: `payload:${step}`,
        payloadHash: sha(),
      });
    }
  });
}

/** Runs a tamper as the table owner with FORCE RLS and the trigger off, then rolls it back by throwing. */
async function tamperAndVerify(copropertyId: string, edit: string): Promise<number[]> {
  let breaks: number[] = [];
  await ownerTx(copropertyId, async (tx) => {
    // Table owner bypasses RLS once FORCE is off; the trigger is off for the edit only.
    await tx.execute(sql`alter table audit_log no force row level security`);
    await tx.execute(sql`alter table audit_log disable trigger audit_log_no_update_delete`);
    await tx.execute(sql.raw(edit));
    breaks = await auditChainBreaks(tx, copropertyId);
    throw new Error("rollback-after-tamper");
  }).catch((error: Error) => {
    if (error.message !== "rollback-after-tamper") throw error;
  });
  return breaks;
}

describe.skipIf(!DB_TESTS)("M34-1 audit_log in Postgres", () => {
  test("T-1: the app role cannot UPDATE, DELETE or TRUNCATE; a role that bypasses RLS is refused by the trigger", async () => {
    await appendThree(DEV_COPROPERTY_A);

    const appUpdate = await errorText(() =>
      withTenantContext(ctx(DEV_COPROPERTY_A), (tx) =>
        tx.execute(sql`update audit_log set action = 'tampered.x' where coproperty_id = ${DEV_COPROPERTY_A}::uuid`),
      ),
    );
    expect(appUpdate).toMatch(/permission denied/i);

    const appDelete = await errorText(() =>
      withTenantContext(ctx(DEV_COPROPERTY_A), (tx) =>
        tx.execute(sql`delete from audit_log where coproperty_id = ${DEV_COPROPERTY_A}::uuid`),
      ),
    );
    expect(appDelete).toMatch(/permission denied/i);

    // The owner sees its rows only through RLS, so a plain UPDATE matches nothing and changes nothing.
    const ownerChanged = await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.execute(sql`update audit_log set action = 'tampered.x' where seq = 1`);
      const left = (await tx.execute(
        sql`select count(*)::int as n from audit_log where action = 'tampered.x'`,
      )) as unknown as Array<{ n: number }>;
      return left[0]!.n;
    });
    expect(ownerChanged).toBe(0);

    // With RLS off (a role that can see every row), the trigger is what refuses the change.
    const triggerRefusesUpdate = await errorText(() =>
      ownerTx(DEV_COPROPERTY_A, async (tx) => {
        await tx.execute(sql`alter table audit_log no force row level security`);
        await tx.execute(sql`update audit_log set action = 'tampered.x' where seq = 1`);
      }),
    );
    expect(triggerRefusesUpdate).toMatch(/audit_log is append-only/);

    const triggerRefusesDelete = await errorText(() =>
      ownerTx(DEV_COPROPERTY_A, async (tx) => {
        await tx.execute(sql`alter table audit_log no force row level security`);
        await tx.execute(sql`delete from audit_log where seq = 1`);
      }),
    );
    expect(triggerRefusesDelete).toMatch(/audit_log is append-only/);

    const truncate = await errorText(() => ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`truncate audit_log`)));
    expect(truncate).toMatch(/audit_log is append-only/);

    const triggers = (await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select count(*)::int as n from pg_trigger where tgrelid = 'audit_log'::regclass and not tgisinternal and tgname in ('audit_log_no_update_delete','audit_log_no_truncate','audit_log_chain_insert')`),
    )) as unknown as Array<{ n: number }>;
    expect(triggers[0]!.n).toBe(3);
  });

  test("T-2: an edited row, a removed row and a broken link are each detected, and the trail is intact after rollback", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    await appendThree(copropertyId);
    expect(await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId))).toEqual([]);

    // Edited payload of row 2: its stored hash no longer matches its content. Row 3 still links to the stored hash.
    const edited = await tamperAndVerify(
      copropertyId,
      `update audit_log set payload_ref = 'payload:forged' where coproperty_id = '${copropertyId}' and seq = 2`,
    );
    expect(edited).toEqual([2]);

    // Any stored field is covered by the hash, not only the payload: an edited action on row 2 is detected too.
    const editedAction = await tamperAndVerify(
      copropertyId,
      `update audit_log set action = 'test.forged' where coproperty_id = '${copropertyId}' and seq = 2`,
    );
    expect(editedAction).toEqual([2]);

    // Broken link: row 2's prev_hash points at something else. Its own hash is recomputed from that value, so
    // only the link check fails on row 2 once the stored row_hash is left as it was.
    const relinked = await tamperAndVerify(
      copropertyId,
      `update audit_log set prev_hash = '${"e".repeat(64)}' where coproperty_id = '${copropertyId}' and seq = 2`,
    );
    expect(relinked).toEqual([2]);

    // Removed middle row: row 3 now follows row 1, so its seq gap and its link both fail.
    const removedMiddle = await tamperAndVerify(
      copropertyId,
      `delete from audit_log where coproperty_id = '${copropertyId}' and seq = 2`,
    );
    expect(removedMiddle).toContain(3);

    // Removed tail: the head still points at the removed row, so the verification reports the head mismatch.
    const removedTail = await tamperAndVerify(
      copropertyId,
      `delete from audit_log where coproperty_id = '${copropertyId}' and seq = (select max(seq) from audit_log where coproperty_id = '${copropertyId}')`,
    );
    expect(removedTail).toHaveLength(1);

    // An edited head (gestiaph_app holds UPDATE on it for the append lock) is reported at the last row's seq.
    const editedHead = await tamperAndVerify(
      copropertyId,
      `update audit_log_head set last_hash = '${"a".repeat(64)}' where coproperty_id = '${copropertyId}'`,
    );
    expect(editedHead).toHaveLength(1);

    // Rolled back: every tamper above was inside a rolled-back transaction.
    expect(await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId))).toEqual([]);
  });

  test("the server assigns seq, prev_hash and occurred_at: genesis is zeros and each row links to the one before", async () => {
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

  test("the caller cannot choose seq, the hashes or the timestamp", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    const before = Date.now();
    await ownerTx(copropertyId, (tx) =>
      tx.execute(sql`
        insert into audit_log (coproperty_id, seq, actor_type, action, entity_ref, prev_hash, row_hash, occurred_at)
        values (${copropertyId}::uuid, 999, 'system', 'test.forged', 'x', ${"f".repeat(64)}, ${"f".repeat(64)}, '2001-01-01T00:00:00Z')`),
    );
    const forged = (await ownerTx(copropertyId, (tx) =>
      tx.execute(sql`select seq, occurred_at from audit_log where coproperty_id = ${copropertyId}::uuid and action = 'test.forged' order by seq desc limit 1`),
    )) as unknown as Array<{ seq: string; occurred_at: Date | string }>;
    // The newest forged row is this run's: earlier runs left their own rows behind.
    expect(forged.length).toBe(1);
    expect(Number(forged[0]!.seq)).not.toBe(999);
    expect(new Date(forged[0]!.occurred_at).getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId))).toEqual([]);
  });

  test("invalid input is refused by the database: action format, actor type, payload pair and hash shape", async () => {
    const insert = (values: ReturnType<typeof sql>) =>
      errorText(() => ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(values)));
    const base = (overrides: { action?: string; actorType?: string; payloadRef?: string | null; payloadHash?: string | null }) =>
      sql`insert into audit_log (coproperty_id, seq, actor_type, action, entity_ref, payload_ref, payload_hash, prev_hash, row_hash)
          values (${DEV_COPROPERTY_A}::uuid, 0, ${overrides.actorType ?? "system"}, ${overrides.action ?? "test.ok"}, 'e',
                  ${overrides.payloadRef ?? null}, ${overrides.payloadHash ?? null}, ${"0".repeat(64)}, ${"0".repeat(64)})`;

    expect(await insert(base({ action: "NoDots" }))).toMatch(/audit_log_action_check/);
    expect(await insert(base({ actorType: "robot" }))).toMatch(/audit_log_actor_type_check/);
    expect(await insert(base({ payloadRef: "payload:x" }))).toMatch(/audit_log_payload_pair_check/);
    expect(await insert(base({ payloadRef: "payload:x", payloadHash: "NOT-HEX" }))).toMatch(/audit_log_payload_hash_check/);
  });

  test("tenant isolation: A's trail is invisible to B, and B cannot append into A", async () => {
    await appendThree(DEV_COPROPERTY_A);

    const seenByB = (await withTenantContext(ctx(DEV_COPROPERTY_B), (tx) =>
      tx.execute(sql`select count(*)::int as n from audit_log where coproperty_id = ${DEV_COPROPERTY_A}::uuid`),
    )) as unknown as Array<{ n: number }>;
    expect(seenByB[0]!.n).toBe(0);

    const writeIntoA = await errorText(() =>
      withTenantContext(ctx(DEV_COPROPERTY_B), (tx) =>
        appendAuditEntry(tx, DEV_COPROPERTY_A, { actorType: "user", actorId: DEV_USER_ALPHA, action: "test.cross", entityRef: "y" }),
      ),
    );
    expect(writeIntoA).toMatch(/row-level security/);

    // B's verification of A's chain reads nothing: it reports no break for a coproperty it cannot see.
    const breaksSeenByB = (await withTenantContext(ctx(DEV_COPROPERTY_B), (tx) => auditChainBreaks(tx, DEV_COPROPERTY_A))) as number[];
    expect(breaksSeenByB).toEqual([]);
  });

  test("the app role appends through its own grants (the production path), and the chain stays intact", async () => {
    const copropertyId = DEV_COPROPERTY_A;
    await withTenantContext(ctx(copropertyId), (tx) =>
      appendAuditEntry(tx, copropertyId, { actorType: "user", actorId: DEV_USER_ALPHA, action: "test.app_role", entityRef: "app:1" }),
    );
    const breaks = await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId));
    expect(breaks).toEqual([]);
    const count = (await ownerTx(copropertyId, (tx) =>
      tx.execute(sql`select count(*)::int as n from audit_log where action = 'test.app_role'`),
    )) as unknown as Array<{ n: number }>;
    expect(count[0]!.n).toBeGreaterThanOrEqual(1);
  });

  test("two concurrent appends for one coproperty both commit: the second waits on the head lock and the chain stays intact", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    const attempts = await Promise.allSettled(
      [0, 1].map(() =>
        ownerTx(copropertyId, (tx) =>
          appendAuditEntry(tx, copropertyId, { actorType: "system", actorId: null, action: "test.race", entityRef: "r" }),
        ),
      ),
    );
    expect(attempts.map((a) => a.status)).toEqual(["fulfilled", "fulfilled"]);
    const breaks = await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId));
    expect(breaks).toEqual([]);
  });

  test("the INSERT policy on audit_log refuses a row for another coproperty on its own (chain trigger off, rolled back)", async () => {
    const refused = await ownerTx(DEV_COPROPERTY_B, async (tx) => {
      await tx.execute(sql`alter table audit_log disable trigger audit_log_chain_insert`);
      let message = "no error";
      try {
        // GUC is B; the row names A. FORCE RLS applies to the owner, so only the INSERT policy can refuse it.
        await tx.execute(sql`
          insert into audit_log (coproperty_id, seq, actor_type, action, entity_ref, prev_hash, row_hash)
          values (${DEV_COPROPERTY_A}::uuid, 1, 'system', 'test.policy', 'p', ${"0".repeat(64)}, ${"0".repeat(64)})`);
      } catch (error) {
        const cause = (error as { cause?: { message?: string } }).cause;
        message = `${(error as Error).message} ${cause?.message ?? ""}`;
      }
      throw new Error(`policy-probe:${message}`);
    }).catch((error: Error) => error.message);
    expect(refused).toMatch(/policy-probe:[\s\S]*row-level security policy for table "audit_log"/);
  });

  test("catalog facts: FORCE RLS on both tables, and the app role holds no UPDATE or DELETE on audit_log", async () => {
    const facts = (await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`
        select
          (select relforcerowsecurity from pg_class where relname = 'audit_log') as forced,
          (select relforcerowsecurity from pg_class where relname = 'audit_log_head') as head_forced,
          has_table_privilege('gestiaph_app', 'audit_log', 'SELECT') as sel,
          has_table_privilege('gestiaph_app', 'audit_log', 'INSERT') as ins,
          has_table_privilege('gestiaph_app', 'audit_log', 'UPDATE') as upd,
          has_table_privilege('gestiaph_app', 'audit_log', 'DELETE') as del,
          has_table_privilege('gestiaph_app', 'audit_log', 'TRUNCATE') as tru`),
    )) as unknown as Array<Record<string, boolean>>;
    const row = facts[0]!;
    expect(row.forced).toBe(true);
    expect(row.head_forced).toBe(true);
    expect(row.sel).toBe(true);
    expect(row.ins).toBe(true);
    expect(row.upd).toBe(false);
    expect(row.del).toBe(false);
    expect(row.tru).toBe(false);
  });
});
