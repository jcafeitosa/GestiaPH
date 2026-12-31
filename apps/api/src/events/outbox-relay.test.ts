import { describe, expect, test } from "bun:test";
import { HandlerRegistry, parseUnhandledMode, type OutboxEvent, type OutboxStore, relayOnce } from "./outbox-relay.ts";

function ev(seq: number, type: string, streamId = "s1", copropertyId = "c1"): OutboxEvent {
  return {
    seq: BigInt(seq),
    eventId: `e${seq}`,
    copropertyId,
    countryCode: "CO",
    streamId,
    streamVersion: seq,
    type,
    payload: {},
    occurredAt: new Date(0),
    correlationId: null,
  };
}

function memoryStore(events: OutboxEvent[]): OutboxStore & { published: Set<bigint> } {
  const published = new Set<bigint>();
  return {
    published,
    async fetchUnpublished(limit) {
      return events.filter((e) => !published.has(e.seq)).slice(0, limit);
    },
    async markPublished(seqs) {
      for (const s of seqs) published.add(s);
    },
  };
}

describe("parseUnhandledMode (backlog decision)", () => {
  test("only the exact value publish discards; unset, hold and typos hold", () => {
    expect(parseUnhandledMode("publish")).toBe("publish");
    expect(parseUnhandledMode("hold")).toBe("hold");
    expect(parseUnhandledMode(undefined)).toBe("hold");
    expect(parseUnhandledMode("Publish")).toBe("hold");
    expect(parseUnhandledMode("")).toBe("hold");
  });
});

describe("HandlerRegistry", () => {
  test("prefix match on segment boundary", () => {
    const r = new HandlerRegistry();
    r.register("governance.assembly", "m34", () => {});
    expect(r.match("governance.assembly.convened.v1")).toHaveLength(1);
    expect(r.match("governance.assemblyx.convened.v1")).toHaveLength(0);
    expect(r.match("governance.approval.created.v1")).toHaveLength(0);
  });

  test("exact type and duplicate registration", () => {
    const r = new HandlerRegistry();
    r.register("governance.assembly.convened.v1", "m6", () => {});
    expect(r.match("governance.assembly.convened.v1")).toHaveLength(1);
    expect(() => r.register("governance.assembly.convened.v1", "m6", () => {})).toThrow();
    expect(() => r.register("Bad Prefix", "x", () => {})).toThrow();
  });
});

describe("relayOnce", () => {
  test("delivers to every matching handler and marks published", async () => {
    const seen: string[] = [];
    const r = new HandlerRegistry();
    r.register("governance.assembly", "m34", (e) => void seen.push(`m34:${e.eventId}`));
    r.register("governance.assembly.convened", "m6", (e) => void seen.push(`m6:${e.eventId}`));
    const store = memoryStore([ev(1, "governance.assembly.convened.v1")]);
    const res = await relayOnce(store, r);
    expect(res.published).toBe(1);
    expect(seen).toEqual(["m34:e1", "m6:e1"]);
    expect(store.published.has(1n)).toBe(true);
  });

  test("failure keeps the event unpublished and holds back the same stream only", async () => {
    const r = new HandlerRegistry();
    r.register("a.b", "flaky", (e) => {
      if (e.eventId === "e1") throw new Error("boom");
    });
    const store = memoryStore([
      ev(1, "a.b.c.v1", "streamX"),
      ev(2, "a.b.c.v1", "streamX"),
      ev(3, "a.b.c.v1", "streamY"),
    ]);
    const res = await relayOnce(store, r);
    expect(res.failed).toHaveLength(1);
    expect(res.failed[0]?.error).toBe("boom");
    expect(res.heldBack).toBe(1);
    expect([...store.published]).toEqual([3n]);
  });

  test("retry after recovery delivers in order", async () => {
    let fail = true;
    const order: string[] = [];
    const r = new HandlerRegistry();
    r.register("a.b", "h", (e) => {
      if (fail) throw new Error("down");
      order.push(e.eventId);
    });
    const store = memoryStore([ev(1, "a.b.c.v1"), ev(2, "a.b.c.v1")]);
    await relayOnce(store, r);
    expect(store.published.size).toBe(0);
    fail = false;
    await relayOnce(store, r);
    expect(order).toEqual(["e1", "e2"]);
    expect(store.published.size).toBe(2);
  });

  test("same stream id in different coproperties is independent", async () => {
    const r = new HandlerRegistry();
    r.register("a.b", "h", (e) => {
      if (e.copropertyId === "c1") throw new Error("only c1");
    });
    const store = memoryStore([ev(1, "a.b.c.v1", "s", "c1"), ev(2, "a.b.c.v1", "s", "c2")]);
    const res = await relayOnce(store, r);
    expect(res.published).toBe(1);
    expect(store.published.has(2n)).toBe(true);
  });

  test("unhandled events are published by default and held when asked", async () => {
    const r = new HandlerRegistry();
    const s1 = memoryStore([ev(1, "x.y.z.v1")]);
    const published = await relayOnce(s1, r);
    expect(published.published).toBe(1);
    expect(published.unhandledTypes).toEqual(["x.y.z.v1"]);
    const s2 = memoryStore([ev(1, "x.y.z.v1"), ev(2, "x.y.z.v1", "s2")]);
    const res = await relayOnce(s2, r, { unhandled: "hold" });
    expect(res.published).toBe(0);
    expect(res.unhandledTypes).toEqual(["x.y.z.v1"]);
    expect(s2.published.size).toBe(0);
  });

  // RN-2 durability (M6 T-3): a crash between handling an event and marking it published must lose
  // nothing — the row stays unpublished and the next pass redelivers it (at-least-once). Handlers are
  // idempotent (key on eventId, e.g. the notification consumer's processed_event claim), so the
  // redelivery repeats the handler call but never the side effect.
  test("crash after handling but before markPublished redelivers on the next pass, nothing is lost", async () => {
    const seen: string[] = [];
    const r = new HandlerRegistry();
    r.register("a.b", "h", (e) => void seen.push(e.eventId));
    const base = memoryStore([ev(1, "a.b.c.v1")]);
    let crashOnce = true;
    const crashingStore: OutboxStore = {
      fetchUnpublished: (limit) => base.fetchUnpublished(limit),
      markPublished: async (seqs) => {
        if (crashOnce) {
          crashOnce = false;
          throw new Error("simulated kill -9 before mark");
        }
        await base.markPublished(seqs);
      },
    };
    await expect(relayOnce(crashingStore, r)).rejects.toThrow("simulated kill -9 before mark");
    expect(seen).toEqual(["e1"]); // handler ran, mark never landed
    expect(base.published.size).toBe(0); // still unpublished: the event survived the "crash"

    const res = await relayOnce(crashingStore, r);
    expect(res.published).toBe(1);
    expect(seen).toEqual(["e1", "e1"]); // redelivered exactly once more; idempotent handler absorbs it
    expect(base.published.has(1n)).toBe(true);
  });

  test("respects batch size", async () => {
    const r = new HandlerRegistry();
    r.register("a.b", "h", () => {});
    const store = memoryStore([ev(1, "a.b.c.v1", "s1"), ev(2, "a.b.c.v1", "s2"), ev(3, "a.b.c.v1", "s3")]);
    const res = await relayOnce(store, r, { batchSize: 2 });
    expect(res.published).toBe(2);
  });
});
