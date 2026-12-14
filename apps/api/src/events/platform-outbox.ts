// Outbox adapter over platform_outbox_event (migrations 0041, 0043, 0044, 0127). Platform events come from
// the operator/sales/onboarding modules and carry no coproperty.
//
// Column mapping into OutboxEvent (mapPlatformOutboxRow):
//   seq         -> seq (identity, the relay order)
//   id          -> eventId
//   topic       -> type and streamId (no version suffix, no stream; topic is the only key)
//   payload     -> payload
//   created_at  -> occurredAt
//   (none)      -> copropertyId: sentinel PLATFORM_NO_COPROPERTY (nil UUID, as in modules/platform/guard.ts)
//   (none)      -> countryCode: sentinel PLATFORM_COUNTRY_CODE ("ZZ", user-assigned ISO code)
//   (none)      -> streamVersion: 0 (not applicable), correlationId: null
//   actor_id    -> not mapped (OutboxEvent has no actor field)
//
// Scope: platform events are not tenant data, so the relay runs on the relay connection
// (RELAY_DATABASE_URL, gestiaph_relay) with no tenant context, in a transaction the caller provides.
// Migration 0127 adds SELECT and UPDATE(published_at) policies for that login; the row-level guard
// allows exactly one update per row (published_at NULL -> NOT NULL) and refuses DELETE. The app role
// keeps its insert-only grants, so a tenant or platform session cannot mark platform events delivered.
//
// Wiring: no platform.* consumer exists yet, so the relay loop does not drain this outbox. When one is
// registered, run it with `{ unhandled: "hold" }`: the relay default marks unhandled events published,
// which would discard platform events no consumer ever saw.
import { sql } from "drizzle-orm";
import type { DbTx } from "../tenant/rls.ts";
import type { OutboxEvent, OutboxStore } from "./outbox-relay.ts";

export const PLATFORM_NO_COPROPERTY = "00000000-0000-0000-0000-000000000000";
export const PLATFORM_COUNTRY_CODE = "ZZ";

export type PlatformOutboxRow = {
  seq: bigint;
  id: string;
  topic: string;
  payload: unknown;
  createdAt: Date;
};

/** Pure mapping of one platform_outbox_event row. */
export function mapPlatformOutboxRow(row: PlatformOutboxRow): OutboxEvent {
  return {
    seq: row.seq,
    eventId: row.id,
    copropertyId: PLATFORM_NO_COPROPERTY,
    countryCode: PLATFORM_COUNTRY_CODE,
    streamId: row.topic,
    streamVersion: 0,
    type: row.topic,
    payload: row.payload,
    occurredAt: row.createdAt,
    correlationId: null,
  };
}

/** What Bun returns for the selected columns: bigint comes back as a string unless the pool sets bigint: true. */
type PlatformOutboxDbRow = { seq: string; id: string; topic: string; payload: unknown; created_at: Date };

export class PlatformOutbox implements OutboxStore {
  /**
   * @param runInTx opens a transaction on the relay connection (gestiaph_relay, no tenant context), see
   * the header. In the API process that is `relayDb.transaction`.
   */
  constructor(readonly runInTx: <R>(fn: (tx: DbTx) => Promise<R>) => Promise<R>) {}

  async fetchUnpublished(limit: number): Promise<OutboxEvent[]> {
    if (!Number.isInteger(limit) || limit < 1) throw new Error("fetchUnpublished: limit must be an integer >= 1");
    const rows = await this.runInTx((tx) =>
      tx.execute<PlatformOutboxDbRow>(sql`
        select seq, id, topic, payload, created_at
          from platform_outbox_event
         where published_at is null
         order by seq
         limit ${limit}
         for update skip locked
      `),
    );
    return rows.map((row) =>
      mapPlatformOutboxRow({
        seq: BigInt(row.seq),
        id: row.id,
        topic: row.topic,
        payload: row.payload,
        createdAt: row.created_at,
      }),
    );
  }

  async markPublished(seqs: bigint[]): Promise<void> {
    if (seqs.length === 0) return;
    const list = sql.join(
      seqs.map((s) => sql`${s.toString()}::bigint`),
      sql`, `,
    );
    // Idempotent: only unpublished rows change, and the guard trigger refuses a second update anyway.
    await this.runInTx((tx) =>
      tx.execute(sql`
        update platform_outbox_event
           set published_at = now()
         where seq in (${list})
           and published_at is null
      `),
    );
  }
}
