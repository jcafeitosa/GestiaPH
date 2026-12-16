// Unit tests (no database) of the row-lock helper and of the #286 rule: tenant code takes no pg_advisory_* lock, except the
// three documented leftovers. The two-session proof against Postgres is row-lock-db.test.ts.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { DbTx } from "./rls.ts";
import { RowLockError, lockCopropertyRow, lockRow } from "./row-lock.ts";
import { coproperties } from "../db/schema.ts";

const SRC = join(import.meta.dir, "..");
const read = (rel: string) => readFileSync(join(SRC, rel), "utf8");

/** Minimal stand-in of the drizzle select chain: records the lock mode and answers with `rows`. */
function fakeTx(rows: unknown[]): { tx: DbTx; modes: string[]; sqlCalls: number } {
  const state = { modes: [] as string[], sqlCalls: 0 };
  const chain = {
    from: () => chain,
    where: () => chain,
    for: (mode: string) => {
      state.modes.push(mode);
      return Promise.resolve(rows);
    },
  };
  const tx = {
    select: () => chain,
    execute: () => {
      state.sqlCalls += 1;
      return Promise.resolve([]);
    },
  };
  return Object.assign(state, { tx: tx as unknown as DbTx });
}

describe("row-lock helper", () => {
  test("lockCopropertyRow locks with FOR NO KEY UPDATE by default and issues no raw SQL (no advisory lock)", async () => {
    const f = fakeTx([{ id: "x" }]);
    await lockCopropertyRow(f.tx, "00000000-0000-0000-0000-00000000000a");
    expect(f.modes).toEqual(["no key update"]);
    expect(f.sqlCalls).toBe(0);
  });

  test("the guard and engagement modes are passed through", async () => {
    const f = fakeTx([{ id: "x" }]);
    await lockCopropertyRow(f.tx, "c", "key share");
    await lockCopropertyRow(f.tx, "c", "update");
    expect(f.modes).toEqual(["key share", "update"]);
  });

  test("a lock that matches no row throws instead of silently locking nothing", async () => {
    const f = fakeTx([]);
    await expect(lockRow(f.tx, coproperties, coproperties.id, "other-tenant", "coproperty")).rejects.toBeInstanceOf(RowLockError);
  });

  test("a lock that matches more than one row throws", async () => {
    const f = fakeTx([{ id: 1 }, { id: 2 }]);
    await expect(lockRow(f.tx, coproperties, coproperties.id, "x", "coproperty")).rejects.toBeInstanceOf(RowLockError);
  });
});

describe("#286: no advisory locks in tenant code", () => {
  const advisory = /pg_(try_)?advisory/;

  test("the helper itself uses no pg_advisory_*", () => {
    // Comments may name the function they replace; only executable text counts.
    const code = read("tenant/row-lock.ts")
      .split("\n")
      .filter((l) => !l.trim().startsWith("//"))
      .join("\n");
    expect(advisory.test(code)).toBe(false);
  });

  test("operations store and attendance service take no advisory lock at all", () => {
    expect(advisory.test(read("modules/operations/store.ts"))).toBe(false);
    expect(advisory.test(read("modules/attendance/service.ts"))).toBe(false);
  });

  test("agent-os keeps exactly the global kill switch lock (deliberate), and says so", () => {
    const src = read("modules/agent-os/service.ts");
    const calls = src.split("\n").filter((l) => /pg_advisory_xact_lock/.test(l) && l.includes("tx.execute"));
    expect(calls.length).toBe(2); // shared guard + exclusive engagement, both on GLOBAL_KILL_LOCK
    for (const line of calls) expect(line).toContain("GLOBAL_KILL_LOCK");
    expect(src).toContain("stays an advisory lock on purpose");
  });
});
