// Outbox adapter over platform_outbox_event (migrations 0041, 0043, 0044). Platform events come from
// the operator/sales/onboarding modules and carry no coproperty.
//
// Column mapping into OutboxEvent (mapPlatformOutboxRow):
//   id          -> eventId
//   topic       -> type and streamId (no version suffix, no stream; topic is the only key)
//   payload     -> payload
//   created_at  -> occurredAt
//   (none)      -> seq: the table has no sequence; the caller must supply one (see below)
//   (none)      -> copropertyId: sentinel PLATFORM_NO_COPROPERTY (nil UUID, as in modules/platform/guard.ts)
//   (none)      -> countryCode: sentinel PLATFORM_COUNTRY_CODE ("ZZ", user-assigned ISO code)
//   (none)      -> streamVersion: 0 (not applicable), correlationId: null
//   actor_id    -> not mapped (OutboxEvent has no actor field)
//
// Blocked: the relay needs `published_at` and an ordered `seq`. platform_outbox_event has neither, and
// migration 0041 makes it append-only for every role (BEFORE UPDATE OR DELETE trigger, plus REVOKE). So
// the relay cannot mark rows published, and a fetch without a marker would redeliver the whole table on
// every pass. PlatformOutbox therefore fails closed: both methods throw until a migration adds the
// marker and the seq. Those migrations are out of scope for this slice.
import type { DbTx } from "../tenant/rls.ts";
import type { OutboxEvent, OutboxStore } from "./outbox-relay.ts";

export const PLATFORM_NO_COPROPERTY = "00000000-0000-0000-0000-000000000000";
export const PLATFORM_COUNTRY_CODE = "ZZ";

export type PlatformOutboxRow = {
  id: string;
  topic: string;
  payload: unknown;
  createdAt: Date;
};

/** Pure mapping of one platform_outbox_event row. `seq` is supplied by the caller (the table has none). */
export function mapPlatformOutboxRow(row: PlatformOutboxRow, seq: bigint): OutboxEvent {
  return {
    seq,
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

export class PlatformOutboxUnavailableError extends Error {
  constructor() {
    super(
      "platform_outbox_event has no published_at or seq and is append-only; the relay cannot run on it until a migration adds them",
    );
    this.name = "PlatformOutboxUnavailableError";
  }
}

export class PlatformOutbox implements OutboxStore {
  /**
   * @param runInTx opens a transaction with the platform (operator) scope. Unused until the blocker
   * above is resolved; it is accepted now so the wiring does not change later.
   */
  constructor(readonly runInTx: <R>(fn: (tx: DbTx) => Promise<R>) => Promise<R>) {}

  async fetchUnpublished(_limit: number): Promise<OutboxEvent[]> {
    throw new PlatformOutboxUnavailableError();
  }

  async markPublished(_seqs: bigint[]): Promise<void> {
    throw new PlatformOutboxUnavailableError();
  }
}
