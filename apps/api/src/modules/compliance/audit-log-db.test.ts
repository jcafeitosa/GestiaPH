// M34-1 in Postgres and in the API: audit_log is append-only (T-1); an edit, a removed row, a broken link or an edited head
// is detected (T-2) by the structural check in the database and by the HMAC check with the API key; the database refuses
// out-of-order or back-dated rows; signed checkpoints verify only with the key; tenant A never reads or writes tenant B's
// trail; concurrent appends both commit. Needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { ownerTx } from "../../tenant/owner-write.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  appendAuditEntry,
  auditChainBreaks,
  loadAuditChainKey,
  loadAuditRows,
  publishCheckpointOnce,
  signCheckpoint,
  verifyAuditChain,
  verifyCheckpoint,
  verifyCheckpointAgainstTrail,
  type AuditAnchor,
  type AuditChainKey,
  type AuditCheckpoint,
  type CheckpointSink,
} from "./audit-log.ts";

/** Narrows a value the test expects to exist; fails with a clear message instead of a non-null assertion. */
function must<T>(value: T | null | undefined, label: string): T {
	if (value === null || value === undefined) throw new Error(`expected ${label} to be present`);
	return value;
}

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI || process.env.REQUIRE_DB)) {
  throw new Error("audit-log-db.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

// A key generated per process: CI never holds a literal key, and the database never sees it.
const KEY: AuditChainKey = loadAuditChainKey({ AUDIT_CHAIN_HMAC_KEY: randomBytes(32).toString("base64") });
const OTHER_KEY: AuditChainKey = loadAuditChainKey({ AUDIT_CHAIN_HMAC_KEY: randomBytes(32).toString("base64") });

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

const entry = (step: string) => ({
  actorType: "system" as const,
  actorId: null,
  action: `test.${step}`,
  entityRef: `entity:${step}`,
  payloadRef: `payload:${step}`,
  payloadHash: randomUUID().replaceAll("-", "").padEnd(64, "0"),
});

// The local scratch database keeps rows from earlier runs, which were authenticated with earlier keys. Each suite run
// therefore verifies from the head it found when it started (its anchor), not from genesis. CI starts from an empty database.
const ANCHORS: Record<string, AuditAnchor> = {};
async function captureAnchor(copropertyId: string): Promise<void> {
  const head = (await ownerTx(copropertyId, (tx) =>
    tx.execute(sql`select last_seq, last_hash from audit_log_head where coproperty_id = ${copropertyId}::uuid`),
  )) as unknown as Array<{ last_seq: string | number; last_hash: string }>;
  ANCHORS[copropertyId] = head[0] ? { seq: Number(head[0].last_seq), hash: head[0].last_hash.trim() } : { seq: 0, hash: "0".repeat(64) };
}
const anchorOf = (copropertyId: string): AuditAnchor => ANCHORS[copropertyId] ?? { seq: 0, hash: "0".repeat(64) };

/** Appends three rows for one coproperty, as the owner (setup path). */
async function appendThree(copropertyId: string): Promise<void> {
  await ownerTx(copropertyId, async (tx) => {
    for (const step of ["first", "second", "third"]) {
      await appendAuditEntry(tx, copropertyId, entry(step), KEY);
    }
  });
}

/**
 * Runs an edit as the table owner (FORCE RLS off, trigger off, as a privileged operator could), then reports both checks
 * and rolls the edit back by throwing. Returns the structural breaks (database) and the MAC breaks (API key).
 */
async function tamper(copropertyId: string, edit: string, key: AuditChainKey = KEY): Promise<{ structural: number[]; mac: number[] }> {
  let report = { structural: [] as number[], mac: [] as number[] };
  await ownerTx(copropertyId, async (tx: DbTx) => {
    await tx.execute(sql`alter table audit_log no force row level security`);
    await tx.execute(sql`alter table audit_log disable trigger audit_log_no_update_delete`);
    await tx.execute(sql.raw(edit));
    report = {
      structural: await auditChainBreaks(tx, copropertyId),
      mac: verifyAuditChain(await loadAuditRows(tx, copropertyId), key, anchorOf(copropertyId)),
    };
    throw new Error("rollback-after-tamper");
  }).catch((error: Error) => {
    if (error.message !== "rollback-after-tamper") throw error;
  });
  return report;
}

describe("M34-1 key handling and checkpoints (no database)", () => {
  test("the key comes from the environment and is at least 32 bytes", () => {
    expect(() => loadAuditChainKey({})).toThrow(/audit_chain_key_missing/);
    expect(() => loadAuditChainKey({ AUDIT_CHAIN_HMAC_KEY: Buffer.from("short").toString("base64") })).toThrow(/audit_chain_key_short/);
    const ok = loadAuditChainKey({ AUDIT_CHAIN_HMAC_KEY: randomBytes(32).toString("base64") });
    expect(ok.bytes.length).toBeGreaterThanOrEqual(32);
  });

  describe("CISO #633: key custody in production", () => {
    const b64 = randomBytes(32).toString("base64");
    const withKeyFile = (content: string, fn: (path: string) => void) => {
      const dir = mkdtempSync(join(tmpdir(), "audit-key-"));
      const path = join(dir, "key");
      writeFileSync(path, `${content}\n`);
      try {
        fn(path);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };

    test("production refuses the key from the environment and never echoes the value", () => {
      let message = "";
      try {
        loadAuditChainKey({ APP_ENV: "production", AUDIT_CHAIN_HMAC_KEY: b64 });
      } catch (e) {
        message = (e as Error).message;
      }
      expect(message).toMatch(/audit_chain_key_env_forbidden/);
      expect(message).not.toContain(b64);
    });

    test("production without a key file fails; NODE_ENV=production behaves the same", () => {
      expect(() => loadAuditChainKey({ APP_ENV: "production" })).toThrow(/audit_chain_key_missing/);
      expect(() => loadAuditChainKey({ NODE_ENV: "production", AUDIT_CHAIN_HMAC_KEY: b64 })).toThrow(/audit_chain_key_env_forbidden/);
    });

    test("production with the key file passes", () => {
      withKeyFile(b64, (path) => {
        const key = loadAuditChainKey({ APP_ENV: "production", AUDIT_CHAIN_HMAC_KEY_FILE: path });
        expect(key.bytes.equals(Buffer.from(b64, "base64"))).toBe(true);
      });
    });

    test("production refuses a leftover env key even when the file is set, without leaking either value", () => {
      withKeyFile(b64, (path) => {
        const other = randomBytes(32).toString("base64");
        let message = "";
        try {
          loadAuditChainKey({ APP_ENV: "production", AUDIT_CHAIN_HMAC_KEY_FILE: path, AUDIT_CHAIN_HMAC_KEY: other });
        } catch (e) {
          message = (e as Error).message;
        }
        expect(message).toMatch(/audit_chain_key_env_forbidden/);
        expect(message).not.toContain(other);
        expect(message).not.toContain(b64);
      });
    });

    test("a short key in a production file fails without leaking it", () => {
      const short = Buffer.from("short").toString("base64");
      withKeyFile(short, (path) => {
        let message = "";
        try {
          loadAuditChainKey({ APP_ENV: "production", AUDIT_CHAIN_HMAC_KEY_FILE: path });
        } catch (e) {
          message = (e as Error).message;
        }
        expect(message).toMatch(/audit_chain_key_short/);
        expect(message).not.toContain(short);
      });
    });

    test("development and test keep accepting the environment variable", () => {
      for (const APP_ENV of ["development", "test"]) {
        expect(loadAuditChainKey({ APP_ENV, AUDIT_CHAIN_HMAC_KEY: b64 }).bytes.length).toBe(32);
      }
      expect(loadAuditChainKey({ NODE_ENV: "development", AUDIT_CHAIN_HMAC_KEY: b64 }).bytes.length).toBe(32);
    });

    test("#1002: APP_ENV=development does not open the env key when NODE_ENV=production (either order)", () => {
      for (const env of [
        { APP_ENV: "development", NODE_ENV: "production" },
        { APP_ENV: "production", NODE_ENV: "development" },
        { APP_ENV: "", NODE_ENV: "development" },
        { APP_ENV: "development", NODE_ENV: "" },
      ]) {
        let message = "";
        try {
          loadAuditChainKey({ ...env, AUDIT_CHAIN_HMAC_KEY: b64 });
        } catch (e) {
          message = (e as Error).message;
        }
        expect(message).toMatch(/audit_chain_key_env_forbidden/);
        expect(message).not.toContain(b64);
      }
    });

    test("#1002: APP_ENV=development with NODE_ENV=production and no key file fails closed as production", () => {
      expect(() => loadAuditChainKey({ APP_ENV: "development", NODE_ENV: "production" })).toThrow(/audit_chain_key_missing/);
    });
  });

  test("signed checkpoints verify with the key and fail with another key or a changed head", () => {
    const at = new Date("2026-12-11T15:00:00.000Z");
    const cp = signCheckpoint(KEY, { coproperty_id: DEV_COPROPERTY_A, last_seq: 7, last_hash: "a".repeat(64) }, at);
    expect(verifyCheckpoint(KEY, cp)).toBe(true);
    expect(verifyCheckpoint(OTHER_KEY, cp)).toBe(false);
    expect(verifyCheckpoint(KEY, { ...cp, last_seq: 8 })).toBe(false);
  });
});

describe.skipIf(!DB_TESTS)("M34-1 audit_log in Postgres", () => {
  beforeAll(async () => {
    await captureAnchor(DEV_COPROPERTY_A);
    await captureAnchor(DEV_COPROPERTY_B);
  });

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
      return must(left[0], "left row").n;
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
    expect(must(triggers[0], "trigger").n).toBe(3);
  });

  test("T-2: an edit, a removed row, a broken link, a changed head and a chain rewritten with another key are each detected; the trail is intact after rollback", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    await appendThree(copropertyId);
    // Rows of this run start after the anchor; the targets below are this run's rows, not earlier runs'.
    const first = anchorOf(copropertyId).seq + 1;
    expect(await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId))).toEqual([]);
    expect(verifyAuditChain(await ownerTx(copropertyId, (tx) => loadAuditRows(tx, copropertyId)), KEY, anchorOf(copropertyId))).toEqual([]);

    // An edited payload: the structure still holds (the database has no key), so only the MAC check finds it.
    const edited = await tamper(copropertyId, `update audit_log set payload_ref = 'payload:forged' where coproperty_id = '${copropertyId}' and seq = ${first + 1}`);
    expect(edited.structural).toEqual([]);
    expect(edited.mac).toContain(first + 1);

    // An edited action on row 2: the MAC covers every field.
    const editedAction = await tamper(copropertyId, `update audit_log set action = 'test.forged' where coproperty_id = '${copropertyId}' and seq = ${first + 1}`);
    expect(editedAction.mac).toContain(first + 1);

    // A link edit: the structural check reports the broken link on row 2.
    const relinked = await tamper(copropertyId, `update audit_log set prev_hash = '${"e".repeat(64)}' where coproperty_id = '${copropertyId}' and seq = ${first + 1}`);
    expect(relinked.structural).toEqual([first + 1]);

    // A removed middle row: row 3 no longer follows row 1, so the structure and the MAC both fail at 3.
    const removedMiddle = await tamper(copropertyId, `delete from audit_log where coproperty_id = '${copropertyId}' and seq = ${first + 1}`);
    expect(removedMiddle.structural).toContain(first + 2);
    expect(removedMiddle.mac).toContain(first + 2);

    // A removed tail: the head still names the removed row, so the structural check reports the head mismatch.
    const removedTail = await tamper(
      copropertyId,
      `delete from audit_log where coproperty_id = '${copropertyId}' and seq = (select max(seq) from audit_log where coproperty_id = '${copropertyId}')`,
    );
    expect(removedTail.structural).toHaveLength(1);

    // An edited head: the same mismatch from the other side.
    const editedHead = await tamper(copropertyId, `update audit_log_head set last_hash = '${"a".repeat(64)}' where coproperty_id = '${copropertyId}'`);
    expect(editedHead.structural).toHaveLength(1);

    // An edit to row 1 is a MAC failure with the real key, and stays one with a guessed key (the rewrite cannot be made valid).
    const rewrite = `update audit_log set payload_ref = 'payload:rewritten' where coproperty_id = '${copropertyId}' and seq = ${first}`;
    expect((await tamper(copropertyId, rewrite, KEY)).mac).toContain(first);
    expect((await tamper(copropertyId, rewrite, OTHER_KEY)).mac).toContain(first);

    // Rolled back: every edit above was inside a rolled-back transaction.
    expect(await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId))).toEqual([]);
    expect(verifyAuditChain(await ownerTx(copropertyId, (tx) => loadAuditRows(tx, copropertyId)), KEY, anchorOf(copropertyId))).toEqual([]);
  });

  test("the server assigns seq, prev_hash and occurred_at: genesis is zeros, each row links to the one before", async () => {
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) => loadAuditRows(tx, DEV_COPROPERTY_A));
    expect(rows.length).toBeGreaterThan(0);
    expect(Number(must(rows[0], "first row").seq)).toBe(1);
    expect(must(rows[0], "first row").prev_hash.trim()).toBe("0".repeat(64));
    for (let i = 1; i < rows.length; i++) {
      expect(Number(must(rows[i], "row i").seq)).toBe(Number(must(rows[i - 1], "previous row").seq) + 1);
      expect(must(rows[i], "row i").prev_hash.trim()).toBe(must(rows[i - 1], "previous row").row_hash.trim());
    }
    expect(verifyAuditChain(rows, KEY, anchorOf(DEV_COPROPERTY_A))).toEqual([]);
  });

  test("the database refuses an out-of-order position, a wrong link and a back-dated or future timestamp", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    await appendThree(copropertyId);
    const head = must((await ownerTx(copropertyId, (tx) => loadAuditRows(tx, copropertyId))).at(-1), "audit head");
    const nextSeq = Number(head.seq) + 1;
    const insertRaw = (seq: number, prev: string, at: string) =>
      errorText(() =>
        ownerTx(copropertyId, (tx) =>
          tx.execute(sql`
            insert into audit_log (id, coproperty_id, seq, actor_type, action, entity_ref, prev_hash, row_hash, occurred_at)
            values (${randomUUID()}::uuid, ${copropertyId}::uuid, ${seq}, 'system', 'test.forged', 'x', ${prev}, ${"f".repeat(64)}, ${at}::timestamptz)`),
        ),
      );

    expect(await insertRaw(999, head.row_hash.trim(), new Date().toISOString())).toMatch(/audit_chain_out_of_order/);
    expect(await insertRaw(nextSeq, "e".repeat(64), new Date().toISOString())).toMatch(/audit_chain_out_of_order/);
    expect(await insertRaw(nextSeq, head.row_hash.trim(), "2001-01-01T00:00:00.000Z")).toMatch(/audit_occurred_at_backwards/);
    expect(await insertRaw(nextSeq, head.row_hash.trim(), new Date(Date.now() + 3_600_000).toISOString())).toMatch(/audit_occurred_at_future/);
  });

  test("invalid input is refused by the database: action format, actor type, payload pair and hash shape", async () => {
    const attempt = (overrides: Partial<{ action: string; actorType: "user" | "agent" | "system"; payloadRef: string | null; payloadHash: string | null }>) =>
      errorText(() =>
        ownerTx(DEV_COPROPERTY_A, (tx) =>
          appendAuditEntry(
            tx,
            DEV_COPROPERTY_A,
            {
              actorType: overrides.actorType ?? "system",
              actorId: null,
              action: overrides.action ?? "test.ok",
              entityRef: "e",
              payloadRef: overrides.payloadRef ?? null,
              payloadHash: overrides.payloadHash ?? null,
            },
            KEY,
          ),
        ),
      );

    expect(await attempt({ action: "NoDots" })).toMatch(/audit_log_action_check/);
    expect(await attempt({ actorType: "robot" as "system" })).toMatch(/audit_log_actor_type_check/);
    expect(await attempt({ payloadRef: "payload:x" })).toMatch(/audit_entry_payload_pair|audit_log_payload_pair_check/);
    expect(await attempt({ payloadRef: "payload:x", payloadHash: "NOT-HEX" })).toMatch(/audit_entry_payload_hash|audit_log_payload_hash_check/);
  });

  test("tenant isolation: A's trail is invisible to B, and B cannot append into A", async () => {
    await appendThree(DEV_COPROPERTY_A);

    const seenByB = await withTenantContext(ctx(DEV_COPROPERTY_B), (tx) => loadAuditRows(tx, DEV_COPROPERTY_A));
    expect(seenByB).toHaveLength(0);

    const writeIntoA = await errorText(() =>
      withTenantContext(ctx(DEV_COPROPERTY_B), (tx) => appendAuditEntry(tx, DEV_COPROPERTY_A, entry("cross"), KEY)),
    );
    expect(writeIntoA).toMatch(/row-level security/);

    // B's structural check of A's chain reads nothing.
    const breaksSeenByB = await withTenantContext(ctx(DEV_COPROPERTY_B), (tx) => auditChainBreaks(tx, DEV_COPROPERTY_A));
    expect(breaksSeenByB).toEqual([]);
  });

  test("the INSERT policy on audit_log refuses a row for another coproperty on its own (chain trigger off, rolled back)", async () => {
    const refused = await ownerTx(DEV_COPROPERTY_B, async (tx) => {
      await tx.execute(sql`alter table audit_log disable trigger audit_log_chain_insert`);
      let message = "no error";
      try {
        // GUC is B; the row names A. FORCE RLS applies to the owner, so only the INSERT policy can refuse it.
        await tx.execute(sql`
          insert into audit_log (id, coproperty_id, seq, actor_type, action, entity_ref, prev_hash, row_hash, occurred_at)
          values (${randomUUID()}::uuid, ${DEV_COPROPERTY_A}::uuid, 1, 'system', 'test.policy', 'p', ${"0".repeat(64)}, ${"0".repeat(64)}, now())`);
      } catch (error) {
        const cause = (error as { cause?: { message?: string } }).cause;
        message = `${(error as Error).message} ${cause?.message ?? ""}`;
      }
      throw new Error(`policy-probe:${message}`);
    }).catch((error: Error) => error.message);
    expect(refused).toMatch(/policy-probe:[\s\S]*row-level security policy for table "audit_log"/);
  });

  test("the app role appends through its own grants (the production path), and the MAC chain stays intact", async () => {
    const copropertyId = DEV_COPROPERTY_A;
    await withTenantContext(ctx(copropertyId), (tx) =>
      appendAuditEntry(tx, copropertyId, { actorType: "user", actorId: DEV_USER_ALPHA, action: "test.app_role", entityRef: "app:1" }, KEY),
    );
    const rows = await ownerTx(copropertyId, (tx) => loadAuditRows(tx, copropertyId));
    expect(verifyAuditChain(rows, KEY, anchorOf(copropertyId))).toEqual([]);
    expect(rows.some((row) => row.action === "test.app_role")).toBe(true);
  });

  test("two concurrent appends for one coproperty both commit: the second waits on the head lock and the chain stays intact", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    const attempts = await Promise.allSettled(
      [0, 1].map(() =>
        ownerTx(copropertyId, (tx) =>
          appendAuditEntry(tx, copropertyId, { actorType: "system", actorId: null, action: "test.race", entityRef: "r" }, KEY),
        ),
      ),
    );
    expect(attempts.map((a) => a.status)).toEqual(["fulfilled", "fulfilled"]);
    const rows = await ownerTx(copropertyId, (tx) => loadAuditRows(tx, copropertyId));
    expect(verifyAuditChain(rows, KEY, anchorOf(copropertyId))).toEqual([]);
    expect(await ownerTx(copropertyId, (tx) => auditChainBreaks(tx, copropertyId))).toEqual([]);
  });

  test("a checkpoint published before a tail removal with a reset head is refused against the trail; the structure alone does not see it", async () => {
    const copropertyId = DEV_COPROPERTY_B;
    await appendThree(copropertyId);
    const published: AuditCheckpoint[] = [];
    await publishCheckpointOnce((fn) => ownerTx(copropertyId, fn), copropertyId, KEY, { publish: async (cp) => void published.push(cp) });
    const cp = must(published[0], "checkpoint");
    const rowsBefore = await ownerTx(copropertyId, (tx) => loadAuditRows(tx, copropertyId));
    expect(verifyCheckpointAgainstTrail(KEY, cp, rowsBefore, anchorOf(copropertyId))).toBe(true);

    // The operator removes the last row and resets the head to the row before it: the structure is consistent again.
    const report = await ownerTx(copropertyId, async (tx) => {
      await tx.execute(sql`alter table audit_log no force row level security`);
      await tx.execute(sql`alter table audit_log disable trigger audit_log_no_update_delete`);
      await tx.execute(sql`delete from audit_log where coproperty_id = ${copropertyId}::uuid and seq = ${cp.last_seq}`);
      await tx.execute(sql`
        update audit_log_head set last_seq = ${cp.last_seq - 1},
          last_hash = (select row_hash from audit_log where coproperty_id = ${copropertyId}::uuid and seq = ${cp.last_seq - 1})
        where coproperty_id = ${copropertyId}::uuid`);
      const structural = await auditChainBreaks(tx, copropertyId);
      const rows = await loadAuditRows(tx, copropertyId);
      throw Object.assign(new Error("rollback-after-tamper"), { report: { structural, checkpoint: verifyCheckpointAgainstTrail(KEY, cp, rows, anchorOf(copropertyId)) } });
    }).catch((error: Error & { report?: { structural: number[]; checkpoint: boolean } }) => {
      if (error.message !== "rollback-after-tamper") throw error;
      return must(error.report, "report");
    });
    expect(report.structural).toEqual([]);
    expect(report.checkpoint).toBe(false);
  });

  test("a signed checkpoint of the head is published outside the database and verifies with the key", async () => {
    const copropertyId = DEV_COPROPERTY_A;
    const published: AuditCheckpoint[] = [];
    const sink: CheckpointSink = { publish: async (cp) => void published.push(cp) };
    const cp = await publishCheckpointOnce((fn) => ownerTx(copropertyId, fn), copropertyId, KEY, sink);
    expect(cp).not.toBeNull();
    expect(published).toHaveLength(1);
    expect(verifyCheckpoint(KEY, must(published[0], "checkpoint"))).toBe(true);
    expect(verifyCheckpoint(OTHER_KEY, must(published[0], "checkpoint"))).toBe(false);
    const rows = await ownerTx(copropertyId, (tx) => loadAuditRows(tx, copropertyId));
    expect(must(published[0], "checkpoint").last_seq).toBe(Number(must(rows.at(-1), "last row").seq));
    expect(must(published[0], "checkpoint").last_hash).toBe(must(rows.at(-1), "last row").row_hash.trim());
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
    const row = must(facts[0], "fact");
    expect(row.forced).toBe(true);
    expect(row.head_forced).toBe(true);
    expect(row.sel).toBe(true);
    expect(row.ins).toBe(true);
    expect(row.upd).toBe(false);
    expect(row.del).toBe(false);
    expect(row.tru).toBe(false);
  });
});
