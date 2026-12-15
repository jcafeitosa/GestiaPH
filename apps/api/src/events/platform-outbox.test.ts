// Platform outbox adapter against Postgres (migration 0127): the DB suite is gated on TEST_DATABASE_URL
// and TEST_RELAY_DATABASE_URL. The relay runs on the relay connection (gestiaph_relay, no tenant
// context), so these tests do the same.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db, relayDb } from "../db/client.ts";
import { platformRoleGrants, user } from "../db/schema.ts";
import type { DbTx } from "../tenant/rls.ts";
import type { OutboxEvent } from "./outbox-relay.ts";
import {
  mapPlatformOutboxRow,
  PLATFORM_COUNTRY_CODE,
  PLATFORM_NO_COPROPERTY,
  PlatformOutbox,
} from "./platform-outbox.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL && process.env.TEST_RELAY_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);

describe("mapPlatformOutboxRow", () => {
  test("maps seq, topic, payload and created_at and fills documented sentinels", () => {
    const createdAt = new Date("2026-01-02T03:04:05Z");
    const event = mapPlatformOutboxRow({
      seq: 5n,
      id: "7d1f0c1e-0000-4000-8000-000000000001",
      topic: "platform.lead.won",
      payload: { lead_id: "l1" },
      createdAt,
    });
    expect(event).toEqual({
      seq: 5n,
      eventId: "7d1f0c1e-0000-4000-8000-000000000001",
      copropertyId: PLATFORM_NO_COPROPERTY,
      countryCode: PLATFORM_COUNTRY_CODE,
      streamId: "platform.lead.won",
      streamVersion: 0,
      type: "platform.lead.won",
      payload: { lead_id: "l1" },
      occurredAt: createdAt,
      correlationId: null,
    });
  });
});

describe.skipIf(!enabled)("PlatformOutbox (Postgres)", () => {
  const salesId = crypto.randomUUID();
  const operatorId = crypto.randomUUID();
  const outbox = new PlatformOutbox(<R>(fn: (tx: DbTx) => Promise<R>): Promise<R> =>
    relayDb.transaction((tx) => fn(tx as unknown as DbTx)),
  );

  /** Inserts one platform outbox event as the sales session, the way the platform modules do. */
  async function insertEvent(topic: string, payload: unknown): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${salesId}, true)`);
      await tx.execute(sql`
        insert into platform_outbox_event (topic, payload, actor_id)
        values (${topic}, ${payload}, ${salesId})
      `);
    });
  }

  /** The single event of the given type, or a clear failure instead of a non-null assertion. */
  function findEvent(events: OutboxEvent[], type: string): OutboxEvent {
    const event = events.find((e) => e.type === type);
    if (!event) throw new Error(`no event of type ${type}`);
    return event;
  }

  async function rowOf(eventId: string): Promise<{ seq: string; published_at: Date | null } | undefined> {
    // Read as the relay (SELECT policy USING (true)), which also sees already published rows.
    const rows = await relayDb.execute<{ seq: string; published_at: Date | null }>(
      sql`select seq, published_at from platform_outbox_event where id = ${eventId}::uuid`,
    );
    return rows[0] as { seq: string; published_at: Date | null } | undefined;
  }

  beforeAll(async () => {
    const now = new Date();
    const mk = (id: string) => ({ id, name: "Outbox L0", email: `${id}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(user).values([mk(salesId), mk(operatorId)]);
    await db.insert(platformRoleGrants).values([
      { userId: salesId, role: "platform_sales" },
      { userId: operatorId, role: "platform_operator" },
    ]);
  });

  test("fetch returns unpublished events in seq order and markPublished hides them", async () => {
    const first = crypto.randomUUID();
    const second = crypto.randomUUID();
    const topic = `platform.outbox-test.${RUN}`;
    await insertEvent(topic, { id: first });
    await insertEvent(topic, { id: second });

    const fetched = await outbox.fetchUnpublished(1000);
    const mine = fetched.filter((e) => e.type === topic);
    expect(mine.map((e) => (e.payload as { id: string }).id)).toEqual([first, second]);
    // The mapping carries the sentinels and the real seq of the row.
    expect(mine[0]?.copropertyId).toBe(PLATFORM_NO_COPROPERTY);
    expect(mine[0]?.countryCode).toBe(PLATFORM_COUNTRY_CODE);
    expect(mine[0]?.seq).toBeGreaterThan(0n);

    await outbox.markPublished(mine.map((e) => e.seq));
    const again = await outbox.fetchUnpublished(1000);
    expect(again.filter((e) => e.type === topic)).toEqual([]);
    for (const event of mine) {
      const row = await rowOf(event.eventId);
      expect(row?.published_at).not.toBeNull();
    }
  });

  test("markPublished is idempotent: a second call on the same seqs changes nothing and does not raise", async () => {
    const topic = `platform.outbox-idem.${RUN}`;
    await insertEvent(topic, { n: 1 });
    const event = findEvent(await outbox.fetchUnpublished(1000), topic);
    await outbox.markPublished([event.seq]);
    await outbox.markPublished([event.seq]);
    expect((await rowOf(event.eventId))?.published_at).not.toBeNull();
  });

  test("the guard allows only published_at and never DELETE", async () => {
    const topic = `platform.outbox-guard.${RUN}`;
    await insertEvent(topic, { n: 1 });
    const event = findEvent(await outbox.fetchUnpublished(1000), topic);
    const seq = event.seq.toString();
    const refusal = async (statement: () => Promise<unknown>): Promise<string> => {
      try {
        await statement();
        return "";
      } catch (e) {
        return (e as { cause?: { message?: string } }).cause?.message ?? String(e);
      }
    };

    // The owner inherits gestiaph_app, not gestiaph_relay, and has no DELETE policy, so without these
    // temporary owner policies RLS would silently filter the row out and the guard would never run.
    // SELECT is needed too: an UPDATE or DELETE only reaches rows visible through a SELECT policy.
    // With them the statements reach the row-level trigger, which is what must refuse.
    await db.execute(sql`create policy platform_outbox_guard_probe_select on platform_outbox_event for select to gestiaph_owner using (true)`);
    await db.execute(sql`create policy platform_outbox_guard_probe_update on platform_outbox_event for update to gestiaph_owner using (true) with check (true)`);
    await db.execute(sql`create policy platform_outbox_guard_probe_delete on platform_outbox_event for delete to gestiaph_owner using (true)`);
    try {
      // Any other column change is refused, even before the row is marked.
      expect(await refusal(() => db.execute(sql`update platform_outbox_event set topic = topic where seq = ${seq}::bigint`))).toContain(
        "only setting published_at once",
      );
      // DELETE is refused by the guard itself, not by a missing policy.
      expect(await refusal(() => db.execute(sql`delete from platform_outbox_event where seq = ${seq}::bigint`))).toContain(
        "platform_outbox_event is append-only",
      );
      expect(await rowOf(event.eventId)).toBeDefined();

      await outbox.markPublished([event.seq]);
      expect((await rowOf(event.eventId))?.published_at).not.toBeNull();
      // A second write to published_at is refused after the first.
      expect(await refusal(() => db.execute(sql`update platform_outbox_event set published_at = now() where seq = ${seq}::bigint`))).toContain(
        "only setting published_at once",
      );
    } finally {
      await db.execute(sql`drop policy platform_outbox_guard_probe_select on platform_outbox_event`);
      await db.execute(sql`drop policy platform_outbox_guard_probe_update on platform_outbox_event`);
      await db.execute(sql`drop policy platform_outbox_guard_probe_delete on platform_outbox_event`);
    }
  });

  test("the app role cannot mark platform events: UPDATE and DELETE stay without grant", async () => {
    const attempts: Array<[string, (tx: DbTx) => Promise<unknown>]> = [
      ["UPDATE", (tx) => tx.execute(sql`update platform_outbox_event set published_at = now()`)],
      ["DELETE", (tx) => tx.execute(sql`delete from platform_outbox_event`)],
    ];
    for (const [label, fn] of attempts) {
      let message = "";
      try {
        // The failed statement aborts its own transaction; the rejection is caught outside, after rollback.
        await db.transaction(async (tx) => {
          await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
          await tx.execute(sql`set local role gestiaph_app`);
          await fn(tx as unknown as DbTx);
        });
      } catch (e) {
        message = (e as { cause?: { message?: string } }).cause?.message ?? String(e);
      }
      expect(message, `${label} must be refused`).toContain("permission denied");
    }
  });
});
