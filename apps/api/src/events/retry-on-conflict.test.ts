// Pure tests for retryOnStreamConflict: no database. The concurrency case uses an in-memory stream.
import { describe, expect, test } from "bun:test";
import { retryOnStreamConflict, STREAM_CONFLICT_MAX_RETRIES } from "./retry-on-conflict.ts";
import { StreamVersionConflictError } from "./event-store.ts";

const noSleep = async () => {};

describe("retryOnStreamConflict", () => {
  test("conflict once, then success: returns the value after one retry", async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const outcome = await retryOnStreamConflict(
      async () => {
        calls += 1;
        if (calls === 1) throw new StreamVersionConflictError("s", 0);
        return "ok";
      },
      { sleep: async (ms) => void sleeps.push(ms), random: () => 0.5 },
    );
    expect(outcome).toEqual({ ok: true, value: "ok" });
    expect(calls).toBe(2);
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0]).toBeGreaterThanOrEqual(10);
    expect(sleeps[0]).toBeLessThanOrEqual(50);
  });

  test("conflict every time: gives up after the retry budget and returns the conflict", async () => {
    let calls = 0;
    const outcome = await retryOnStreamConflict(
      async () => {
        calls += 1;
        throw new StreamVersionConflictError("s", 0);
      },
      { sleep: noSleep },
    );
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.conflict).toBeInstanceOf(StreamVersionConflictError);
    expect(calls).toBe(1 + STREAM_CONFLICT_MAX_RETRIES);
    expect(STREAM_CONFLICT_MAX_RETRIES).toBe(3);
  });

  test("a different error is not retried and propagates", async () => {
    let calls = 0;
    const boom = new Error("db down");
    await expect(
      retryOnStreamConflict(
        async () => {
          calls += 1;
          throw boom;
        },
        { sleep: noSleep },
      ),
    ).rejects.toBe(boom);
    expect(calls).toBe(1);
  });

  test("backoff stays within 10 to 50 ms, including the edges of the jitter", async () => {
    const sleeps: number[] = [];
    const rolls = [0, 0.999999];
    await expect(
      retryOnStreamConflict(
        async () => {
          throw new StreamVersionConflictError("s", 0);
        },
        { sleep: async (ms) => void sleeps.push(ms), random: () => rolls.shift() ?? 0 },
      ),
    ).resolves.toEqual({ ok: false, conflict: expect.any(StreamVersionConflictError) });
    expect(sleeps).toHaveLength(STREAM_CONFLICT_MAX_RETRIES);
    for (const ms of sleeps) {
      expect(ms).toBeGreaterThanOrEqual(10);
      expect(ms).toBeLessThanOrEqual(50);
    }
    expect(sleeps[0]).toBe(10);
    expect(sleeps[1]).toBe(50);
  });

  test("two concurrent appends to the same stream: the loser retries and lands on the next version", async () => {
    // Minimal in-memory stream with the same rule as appendEvents: the write succeeds only if the version it read
    // is still current when it commits.
    let version = 0;
    const log: string[] = [];
    const append = async (label: string, expected: number) => {
      await Promise.resolve(); // let the other writer read the same version first
      if (version !== expected) throw new StreamVersionConflictError("stream", expected);
      version += 1;
      log.push(label);
      return version;
    };
    const writer = (label: string) =>
      retryOnStreamConflict(
        async () => {
          const expected = version; // read, then write in the same "transaction"
          return append(label, expected);
        },
        { sleep: noSleep },
      );

    const [a, b] = await Promise.all([writer("alert-a"), writer("alert-b")]);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(log.sort()).toEqual(["alert-a", "alert-b"]);
    expect(version).toBe(2);
  });
});
