// Outbox adapter over event_store (ADR-024: one table for store and outbox; ADR-020 §3: the relay
// reads `published_at IS NULL` ordered by seq, with FOR UPDATE SKIP LOCKED, and sets published_at per row).
//
// Scope: the relay reads ALL coproperties, so it is cross-tenant. There is no such scope in the
// database today: event_store has only the tenant policy (`coproperty_id = app.coproperty_id`) and
// gestiaph_app gets SELECT, INSERT and UPDATE(published_at) only. The caller supplies `runInTx`, which
// must open a transaction on a connection whose role/session can read and update every row of
// event_store. That scope must be added in a migration (for example a relay role with a policy on
// `current_setting('app.relay_scope')`, or a SECURITY DEFINER function). Without it, fetch returns
// nothing and markPublished updates nothing, so the relay silently does no work.
//
// Concurrency: each method runs in its own transaction. SKIP LOCKED only prevents two relays from
// fetching the same rows while one fetch transaction is open. Once it commits, another relay can fetch
// the same rows before they are marked. Delivery is at-least-once, so handlers must be idempotent.
import { and, asc, inArray, isNull, sql } from "drizzle-orm";
import { eventStore } from "../db/schema.ts";
import type { DbTx } from "../tenant/rls.ts";
import type { OutboxEvent, OutboxStore } from "./outbox-relay.ts";

export type RunInTx = <R>(fn: (tx: DbTx) => Promise<R>) => Promise<R>;

export class EventStoreOutbox implements OutboxStore {
  /**
   * @param runInTx opens a new transaction per call with the cross-tenant relay scope (see header).
   */
  constructor(private readonly runInTx: RunInTx) {}

  async fetchUnpublished(limit: number): Promise<OutboxEvent[]> {
    if (!Number.isInteger(limit) || limit < 1) throw new Error("fetchUnpublished: limit must be an integer >= 1");
    const rows = await this.runInTx((tx) =>
      tx
        .select({
          seq: eventStore.seq,
          eventId: eventStore.eventId,
          copropertyId: eventStore.copropertyId,
          countryCode: eventStore.countryCode,
          streamId: eventStore.streamId,
          streamVersion: eventStore.streamVersion,
          type: eventStore.type,
          payload: eventStore.payload,
          occurredAt: eventStore.occurredAt,
          correlationId: eventStore.correlationId,
        })
        .from(eventStore)
        .where(isNull(eventStore.publishedAt))
        .orderBy(asc(eventStore.seq))
        .limit(limit)
        .for("update", { skipLocked: true }),
    );
    return rows;
  }

  async markPublished(seqs: bigint[]): Promise<void> {
    if (seqs.length === 0) return;
    // Only unpublished rows are touched, so a repeated call changes nothing (idempotent).
    // The trigger allows changing published_at and nothing else.
    await this.runInTx((tx) =>
      tx
        .update(eventStore)
        .set({ publishedAt: sql`now()` })
        .where(and(inArray(eventStore.seq, seqs), isNull(eventStore.publishedAt))),
    );
  }
}
