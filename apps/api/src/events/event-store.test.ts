// Event store against a real Postgres (ADR-024). Runs only when TEST_DATABASE_URL is set and
// migrations are applied (0004_event_store.sql). Rows are immutable, so the test coproperties are
// not deleted afterwards; every run uses fresh UUIDs.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import { describe, expect, test, beforeAll } from "bun:test";
import { sql } from "drizzle-orm";
import { eventStore } from "../db/schema.ts";
import { withTenantContext } from "../tenant/rls.ts";
import { appendEvents, appendEventsAtCurrentVersion, readStream, StreamVersionConflictError } from "./event-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

/** Drizzle wraps driver errors; the Postgres message lives in `cause`. */
async function rejectionText(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const err = e as { message?: string; cause?: { message?: string } };
    return `${err.message ?? ""} ${err.cause?.message ?? ""}`;
  }
  return "";
}

describe.skipIf(!enabled)("event store (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const userA = `es-a-${crypto.randomUUID()}`;
  const ctxA = { userId: userA, copropertyId: coA, managementCompanyId: mcId };
  const ctxB = { userId: userA, copropertyId: coB, managementCompanyId: mcId };
  const stream = `coefficient:${crypto.randomUUID()}`;

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "event store test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
    ]);
  });

  test("two writers with the same expectedVersion: one commits, the other gets StreamVersionConflictError", async () => {
    const racing = `coefficient:${crypto.randomUUID()}`;
    const outcomes = await Promise.allSettled(
      ["first", "second"].map((label) =>
        withTenantContext(ctxA, (tx) =>
          appendEvents(tx, {
            copropertyId: coA,
            countryCode: "CO",
            streamId: racing,
            expectedVersion: 0,
            events: [{ type: "coefficient.version.drafted.v1", payload: { label }, actorUserId: userA }],
          }),
        ),
      ),
    );
    const won = outcomes.filter((o) => o.status === "fulfilled");
    const lost = outcomes.filter((o): o is PromiseRejectedResult => o.status === "rejected");
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0]?.reason).toBeInstanceOf(StreamVersionConflictError);
    const events = await withTenantContext(ctxA, (tx) => readStream(tx, coA, racing));
    expect(events).toHaveLength(1);
  });

  test("appendEventsAtCurrentVersion appends sequentially without the caller tracking the version (RF-173 P2-4)", async () => {
    const bucket = `call_token:${crypto.randomUUID().slice(0, 8)}`;
    const v1 = await withTenantContext(ctxA, (tx) =>
      appendEventsAtCurrentVersion(tx, {
        copropertyId: coA,
        countryCode: "CO",
        streamId: bucket,
        events: [{ type: "coefficient.version.drafted.v1", payload: { n: 1 }, actorUserId: userA }],
      }),
    );
    const v2 = await withTenantContext(ctxA, (tx) =>
      appendEventsAtCurrentVersion(tx, {
        copropertyId: coA,
        countryCode: "CO",
        streamId: bucket,
        events: [{ type: "coefficient.version.published.v1", payload: { n: 2 }, actorUserId: userA }],
      }),
    );
    expect([v1, v2]).toEqual([1, 2]);
    const events = await withTenantContext(ctxA, (tx) => readStream(tx, coA, bucket));
    expect(events.map((e) => e.streamVersion)).toEqual([1, 2]);
  });

  test("appendEventsAtCurrentVersion survives two concurrent writers to the same stream (RF-173 P2-4)", async () => {
    const bucket = `call_token:${crypto.randomUUID().slice(0, 8)}`;
    const append = (n: number) =>
      withTenantContext(ctxA, (tx) =>
        appendEventsAtCurrentVersion(tx, {
          copropertyId: coA,
          countryCode: "CO",
          streamId: bucket,
          events: [{ type: "coefficient.version.drafted.v1", payload: { n }, actorUserId: userA }],
        }),
      );
    // The loser must retry in place (savepoint rollback on a unique violation, version re-read on a
    // zero-row check): both appends commit, with distinct consecutive versions and no aborted-tx error.
    const versions = await Promise.all([append(1), append(2)]);
    expect([...versions].sort((a, b) => a - b)).toEqual([1, 2]);
    const events = await withTenantContext(ctxA, (tx) => readStream(tx, coA, bucket));
    expect(events.map((e) => e.streamVersion)).toEqual([1, 2]);
  });

  test("appends in order and reads the stream back", async () => {
    const last = await withTenantContext(ctxA, (tx) =>
      appendEvents(tx, {
        copropertyId: coA,
        countryCode: "CO",
        streamId: stream,
        expectedVersion: 0,
        events: [
          { type: "coefficient.version.drafted.v1", payload: { n: 1 }, actorUserId: userA },
          { type: "coefficient.version.published.v1", payload: { n: 2 }, actorUserId: userA },
        ],
      }),
    );
    expect(last).toBe(2);

    const events = await withTenantContext(ctxA, (tx) => readStream(tx, coA, stream));
    expect(events.map((e) => [e.streamVersion, e.type, e.payload])).toEqual([
      [1, "coefficient.version.drafted.v1", { n: 1 }],
      [2, "coefficient.version.published.v1", { n: 2 }],
    ]);
  });

  test("stale expectedVersion is rejected and writes nothing", async () => {
    const before = await withTenantContext(ctxA, (tx) => readStream(tx, coA, stream));
    await expect(
      withTenantContext(ctxA, (tx) =>
        appendEvents(tx, {
          copropertyId: coA,
          countryCode: "CO",
          streamId: stream,
          expectedVersion: 0,
          events: [{ type: "coefficient.version.drafted.v1", payload: {} }],
        }),
      ),
    ).rejects.toBeInstanceOf(StreamVersionConflictError);
    const after = await withTenantContext(ctxA, (tx) => readStream(tx, coA, stream));
    expect(after.length).toBe(before.length);
  });

  test("future expectedVersion (gap) is rejected", async () => {
    await expect(
      withTenantContext(ctxA, (tx) =>
        appendEvents(tx, {
          copropertyId: coA,
          countryCode: "CO",
          streamId: stream,
          expectedVersion: 5,
          events: [{ type: "coefficient.version.drafted.v1", payload: {} }],
        }),
      ),
    ).rejects.toBeInstanceOf(StreamVersionConflictError);
    const events = await withTenantContext(ctxA, (tx) => readStream(tx, coA, stream));
    expect(events.map((e) => e.streamVersion)).toEqual([1, 2]);
  });

  test("another coproperty cannot read the stream", async () => {
    const events = await withTenantContext(ctxB, (tx) => readStream(tx, coB, stream));
    expect(events).toEqual([]);
  });

  test("cannot append to a coproperty other than the tenant context", async () => {
    await expect(
      withTenantContext(ctxB, (tx) =>
        appendEvents(tx, {
          copropertyId: coA,
          countryCode: "CO",
          streamId: `intrusion:${crypto.randomUUID()}`,
          expectedVersion: 0,
          events: [{ type: "intrusion.attempt.logged.v1", payload: {} }],
        }),
      ),
    ).rejects.toThrow();
  });

  test("invalid event type is rejected before the database", async () => {
    await expect(
      withTenantContext(ctxA, (tx) =>
        appendEvents(tx, {
          copropertyId: coA,
          countryCode: "CO",
          streamId: `bad:${crypto.randomUUID()}`,
          expectedVersion: 0,
          events: [{ type: "NotAType", payload: {} }],
        }),
      ),
    ).rejects.toThrow("invalid event type");
  });

  test("app role cannot UPDATE payload or DELETE; published_at may change", async () => {
    const [row] = await ownerTx(coA, (tx) => tx
      .select({ eventId: eventStore.eventId })
      .from(eventStore)
      .where(sql`${eventStore.streamId} = ${stream}`)
      .limit(1));
    if (!row) throw new Error("no event row for the stream");

    const updateText = await rejectionText(
      withTenantContext(ctxA, (tx) =>
        tx.execute(sql`update event_store set payload = '{"x":1}' where event_id = ${row.eventId}`),
      ),
    );
    expect(updateText).toContain("permission denied");

    const deleteText = await rejectionText(
      withTenantContext(ctxA, (tx) => tx.execute(sql`delete from event_store where event_id = ${row.eventId}`)),
    );
    expect(deleteText).toContain("permission denied");

    await withTenantContext(ctxA, (tx) =>
      tx.execute(sql`update event_store set published_at = now() where event_id = ${row.eventId}`),
    );
  });

  test("published_at cannot be reset once set", async () => {
    const streamId = `reset:${crypto.randomUUID()}`;
    await withTenantContext(ctxA, (tx) =>
      appendEvents(tx, {
        copropertyId: coA,
        countryCode: "CO",
        streamId,
        expectedVersion: 0,
        events: [{ type: "coefficient.version.drafted.v1", payload: {} }],
      }),
    );
    await withTenantContext(ctxA, (tx) =>
      tx.execute(sql`update event_store set published_at = now() where stream_id = ${streamId}`),
    );
    const text = await rejectionText(
      withTenantContext(ctxA, (tx) =>
        tx.execute(sql`update event_store set published_at = null where stream_id = ${streamId}`),
      ),
    );
    expect(text).toContain("published_at cannot be changed once set");
  });

  test("trigger blocks UPDATE of payload and DELETE even for the owner connection", async () => {
    const [row] = await ownerTx(coA, (tx) => tx
      .select({ eventId: eventStore.eventId })
      .from(eventStore)
      .where(sql`${eventStore.streamId} = ${stream}`)
      .limit(1));
    if (!row) throw new Error("no event row for the stream");

    const updateText = await rejectionText(
      ownerTx(coA, (tx) => tx.execute(sql`update event_store set payload = '{"x":1}' where event_id = ${row.eventId}`)),
    );
    expect(updateText).toContain("append-only");

    const deleteText = await rejectionText(
      ownerTx(coA, (tx) => tx.execute(sql`delete from event_store where event_id = ${row.eventId}`)),
    );
    expect(deleteText).toContain("append-only");
  });
});
