// Outbox adapter and retry helper against a real Postgres (ADR-024). Runs only when TEST_DATABASE_URL is
// set and migrations are applied. Fixtures use fresh UUIDs. Test rows stay in the table (append-only),
// so every run builds its own coproperty and stream.
import { beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { eventStore } from "../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import { type DbTx, withTenantContext } from "../tenant/rls.ts";
import { appendEvents, appendEventsWithRetry, currentStreamVersion } from "./event-store.ts";
import { EventStoreOutbox } from "./event-store-outbox.ts";
import { HandlerRegistry, relayOnce } from "./outbox-relay.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("event store outbox and retry (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const userId = `outbox-${crypto.randomUUID()}`;
  const scope = { userId, copropertyId: coId, managementCompanyId: mcId };
  // Owner connection scoped to one coproperty. Production would use a cross-tenant relay scope (see event-store-outbox.ts).
  const runOwner = <R>(fn: (tx: DbTx) => Promise<R>): Promise<R> => ownerTx(coId, fn);
  const outbox = new EventStoreOutbox(runOwner);

  beforeAll(async () => {
    // Root rows carry their tenant key as their own id: each needs its own scope (owner-write.ts, migration 0074).
    await ownerInsertManagementCompanies({ id: mcId, legalName: "outbox test" });
    await ownerInsertCoproperties({ id: coId, managementCompanyId: mcId, displayName: "outbox", countryCode: "CO" });
  });

  test("fetchUnpublished returns unpublished rows in seq order and markPublished is idempotent", async () => {
    const stream = `coefficient:${crypto.randomUUID()}`;
    await withTenantContext(scope, (tx) =>
      appendEvents(tx, {
        copropertyId: coId,
        countryCode: "CO",
        streamId: stream,
        expectedVersion: 0,
        events: [
          { type: "coefficient.version.drafted.v1", payload: { n: 1 } },
          { type: "coefficient.version.published.v1", payload: { n: 2 } },
        ],
      }),
    );

    const first = await outbox.fetchUnpublished(1000);
    const mine = first.filter((e) => e.streamId === stream);
    expect(mine.map((e) => e.streamVersion)).toEqual([1, 2]);
    const [older, newer] = mine;
    if (!older || !newer) throw new Error("expected two events for the stream");
    expect(older.seq < newer.seq).toBe(true);
    expect(older.copropertyId).toBe(coId);

    await outbox.markPublished(mine.map((e) => e.seq));
    await outbox.markPublished(mine.map((e) => e.seq));
    const after = await outbox.fetchUnpublished(1000);
    expect(after.some((e) => e.streamId === stream)).toBe(false);

    const [row] = await runOwner((tx) =>
      tx.select({ publishedAt: eventStore.publishedAt }).from(eventStore).where(eq(eventStore.seq, older.seq)),
    );
    expect(row?.publishedAt).not.toBeNull();
  });

  test("relayOnce drains the outbox through the adapter", async () => {
    const stream = `coefficient:${crypto.randomUUID()}`;
    await withTenantContext(scope, (tx) =>
      appendEvents(tx, {
        copropertyId: coId,
        countryCode: "CO",
        streamId: stream,
        expectedVersion: 0,
        events: [{ type: "coefficient.version.drafted.v1", payload: {} }],
      }),
    );
    const seen: string[] = [];
    const registry = new HandlerRegistry();
    registry.register("coefficient", "probe", (e) => void seen.push(e.streamId));
    const res = await relayOnce(outbox, registry, { batchSize: 1000 });
    expect(res.failed).toEqual([]);
    expect(seen).toContain(stream);
  });

  test("appendEventsWithRetry: two writers on the same stream both succeed after retry", async () => {
    const stream = `coefficient:${crypto.randomUUID()}`;
    const outcomes = await Promise.all(
      ["a", "b"].map((label) =>
        appendEventsWithRetry(
          (fn) => withTenantContext(scope, fn),
          { copropertyId: coId, countryCode: "CO", streamId: stream },
          async () => ({ events: [{ type: "coefficient.version.drafted.v1", payload: { label } }], result: label }),
          { retries: 5 },
        ),
      ),
    );
    expect(outcomes.sort()).toEqual(["a", "b"]);
    const version = await withTenantContext(scope, (tx) => currentStreamVersion(tx, coId, stream));
    expect(version).toBe(2);
  });
});
