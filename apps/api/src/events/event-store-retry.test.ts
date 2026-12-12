// SQL-free tests: a fake transaction stands in for Drizzle. Covers the retry loop, the
// per-attempt transaction, and the PII guard that runs before any statement is sent.
import { describe, expect, test } from "bun:test";
import type { DbTx } from "../tenant/rls.ts";
import {
  appendEvents,
  appendEventsWithRetry,
  currentStreamVersion,
  StreamVersionConflictError,
} from "./event-store.ts";
import { PiiInPayloadError } from "./pii-guard.ts";

type FakeScript = {
  /** Values returned by successive stream-version reads. */
  versions: number[];
  /** Rows returned by successive INSERT statements: [] = conflict, [{...}] = written. */
  inserts: Array<Array<Record<string, unknown>>>;
};

/**
 * A transaction over shared scripted reads and inserts. The queues outlive the transaction, so a
 * retry sees the next scripted result, as a real stream would after a conflict.
 */
function fakeTx(script: FakeScript, log: { executed: number }): DbTx {
  const versions = script.versions;
  const inserts = script.inserts;
  const tx = {
    select: () => ({
      from: () => ({
        where: async () => {
          const next = versions.shift();
          return next === undefined ? [] : [{ max: next }];
        },
      }),
    }),
    execute: async () => {
      log.executed += 1;
      return inserts.shift() ?? [];
    },
  };
  return tx as unknown as DbTx;
}

const target = { copropertyId: "11111111-1111-4111-8111-111111111111", countryCode: "CO", streamId: "s1" };
const event = { type: "coefficient.version.drafted.v1", payload: { n: 1 } };

describe("currentStreamVersion", () => {
  test("returns 0 for an empty stream and the max otherwise", async () => {
    const empty = fakeTx({ versions: [0], inserts: [] }, { executed: 0 });
    expect(await currentStreamVersion(empty, target.copropertyId, "s1")).toBe(0);
    const some = fakeTx({ versions: [7], inserts: [] }, { executed: 0 });
    expect(await currentStreamVersion(some, target.copropertyId, "s1")).toBe(7);
  });
});

describe("appendEventsWithRetry", () => {
  test("retries after a conflict in a new transaction and re-reads the version", async () => {
    const log = { executed: 0 };
    const script: FakeScript = { versions: [0, 1], inserts: [[], [{ stream_version: 2 }]] };
    const txs: DbTx[] = [];
    const seenVersions: number[] = [];
    const runInTx = async <R>(fn: (tx: DbTx) => Promise<R>): Promise<R> => {
      const tx = fakeTx(script, log);
      txs.push(tx);
      return fn(tx);
    };

    const result = await appendEventsWithRetry(runInTx, target, async (_tx, currentVersion) => {
      seenVersions.push(currentVersion);
      return { events: [event], result: "ok" };
    });

    expect(result).toBe("ok");
    expect(seenVersions).toEqual([0, 1]);
    expect(txs).toHaveLength(2);
    expect(txs[0]).not.toBe(txs[1]);
    expect(log.executed).toBe(2);
  });

  test("gives up with StreamVersionConflictError after retries + 1 attempts", async () => {
    let opened = 0;
    const script: FakeScript = { versions: [0, 0, 0], inserts: [[], [], []] };
    const runInTx = <R>(fn: (tx: DbTx) => Promise<R>): Promise<R> => {
      opened += 1;
      return fn(fakeTx(script, { executed: 0 }));
    };
    await expect(
      appendEventsWithRetry(runInTx, target, async () => ({ events: [event], result: null }), { retries: 2 }),
    ).rejects.toBeInstanceOf(StreamVersionConflictError);
    expect(opened).toBe(3);
  });

  test("non-conflict errors are not retried", async () => {
    let opened = 0;
    const runInTx = <R>(fn: (tx: DbTx) => Promise<R>): Promise<R> => {
      opened += 1;
      return fn(fakeTx({ versions: [0], inserts: [] }, { executed: 0 }));
    };
    await expect(
      appendEventsWithRetry(runInTx, target, async () => {
        throw new Error("domain failure");
      }),
    ).rejects.toThrow("domain failure");
    expect(opened).toBe(1);
  });

  test("rejects a negative or fractional retries value", async () => {
    const runInTx = <R>(fn: (tx: DbTx) => Promise<R>): Promise<R> => fn(fakeTx({ versions: [], inserts: [] }, { executed: 0 }));
    await expect(appendEventsWithRetry(runInTx, target, async () => ({ events: [event], result: 0 }), { retries: -1 })).rejects.toThrow("retries");
    await expect(appendEventsWithRetry(runInTx, target, async () => ({ events: [event], result: 0 }), { retries: 1.5 })).rejects.toThrow("retries");
  });
});

describe("appendEvents input checks", () => {
  test("a PII key is rejected before any statement is sent", async () => {
    const log = { executed: 0 };
    const tx = fakeTx({ versions: [], inserts: [] }, log);
    await expect(
      appendEvents(tx, {
        ...target,
        expectedVersion: 0,
        events: [{ type: "coefficient.version.drafted.v1", payload: { owner: { email: "a@b.co" } } }],
      }),
    ).rejects.toBeInstanceOf(PiiInPayloadError);
    expect(log.executed).toBe(0);
  });

  test("extraForbiddenPayloadKeys applies to the event payloads", async () => {
    const tx = fakeTx({ versions: [], inserts: [] }, { executed: 0 });
    await expect(
      appendEvents(tx, {
        ...target,
        expectedVersion: 0,
        extraForbiddenPayloadKeys: ["placa"],
        events: [{ type: "coefficient.version.drafted.v1", payload: { placa: "ABC123" } }],
      }),
    ).rejects.toBeInstanceOf(PiiInPayloadError);
  });
});
