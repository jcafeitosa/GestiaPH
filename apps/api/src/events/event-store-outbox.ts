// Outbox adapter over event_store (ADR-024: one table for store and outbox; ADR-020 §3: the relay
// reads `published_at IS NULL` ordered by seq, with FOR UPDATE SKIP LOCKED, and sets published_at per row).
//
// Production relay (relayPendingTenants, migrations 0091_outbox_relay_functions.sql and 0145_rf175_relay_login.sql), per pass:
//   1. listTenantsWithPending: runs as gestiaph_relay (relayDb, RELAY_DATABASE_URL) and calls outbox_list_tenants_with_pending(limit). The function
//      returns coproperty ids only (no payload), in pending_seq order (first pending tenant first).
//   2. For each tenant (at most maxPerTenant events, default 100, per pass): TenantScopedOutbox opens a transaction on
//      relayDb as gestiaph_relay (RF-175: the relay's own login, NOBYPASSRLS, no membership in gestiaph_app, so no
//      SET LOCAL ROLE) with only the tenant GUCs set. Fetch reads that tenant's unpublished rows through the
//      event_store_relay_select policy (0145) with FOR UPDATE SKIP LOCKED. Mark is a direct UPDATE(published_at)
//      through event_store_relay_update, like PlatformOutbox.markPublished: the column grant plus the
//      event_store_immutable trigger still allow exactly one published_at NULL -> NOT NULL transition per row.
// There is no cross-tenant role, BYPASSRLS, or global credential in the relay path. The only cross-tenant read is the
// list function, which returns ids.
//
// EventStoreOutbox is the single-scope adapter: the caller's runInTx decides the scope (tests use ownerTx(tenant)).
//
// Concurrency: each method runs in its own transaction. SKIP LOCKED only prevents two relays from fetching the same
// rows while one fetch transaction is open. Once it commits, another relay can fetch the same rows before they are
// marked. Delivery is at-least-once, so handlers must be idempotent.
import { and, asc, inArray, isNull, sql } from "drizzle-orm";
import { relayDb } from "../db/client.ts";
import { eventStore } from "../db/schema.ts";
import { type DbTx, setTenantScope, type TenantScope } from "../tenant/rls.ts";
import { type HandlerRegistry, type OutboxEvent, type OutboxStore, type RelayOptions, type RelayResult, relayOnce } from "./outbox-relay.ts";

export type RunInTx = <R>(fn: (tx: DbTx) => Promise<R>) => Promise<R>;

export class EventStoreOutbox implements OutboxStore {
  /**
   * @param runInTx opens a new transaction per call with the scope the caller chose (see header).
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

/** System actor of the relay. It is not a user: no membership matches it, and the relay touches event_store only. */
const RELAY_USER_ID = "outbox-relay";

/** The relay has no management company. An empty GUC reads back as NULL (nullif), so that table stays closed to it. */
function relayScope(copropertyId: string): TenantScope {
  return { userId: RELAY_USER_ID, copropertyId, managementCompanyId: "" };
}

/**
 * Coproperties with at least one unpublished event, in pending_seq order, via outbox_list_tenants_with_pending.
 * Runs on relayDb as gestiaph_relay (list-only login, no tenant context). The function is the only cross-tenant step,
 * and it returns ids only. gestiaph_app has no privilege on the pending table or the function (migration 0091).
 */
export async function listTenantsWithPending(limit: number): Promise<string[]> {
  if (!Number.isInteger(limit) || limit < 1) throw new Error("listTenantsWithPending: limit must be an integer >= 1");
  const rows = await relayDb.execute<{ coproperty_id: string }>(
    sql`select o as coproperty_id from outbox_list_tenants_with_pending(${limit}::integer) as o`,
  );
  return rows.map((r) => r.coproperty_id);
}

/**
 * Runs `fn` in one transaction on the relay connection (gestiaph_relay) scoped to one tenant by GUC only.
 * No SET LOCAL ROLE: gestiaph_relay has no membership in gestiaph_app, and the 0145 policies name the relay
 * login itself. Without the scope the policies match no rows (fail closed, as in the database).
 */
function withRelayTenant<T>(copropertyId: string, fn: (tx: DbTx) => Promise<T>): Promise<T> {
  return relayDb.transaction(async (tx) => {
    const dbTx = tx as unknown as DbTx;
    await setTenantScope(dbTx, relayScope(copropertyId));
    return fn(dbTx);
  });
}

/**
 * OutboxStore for one tenant on the relay login (RF-175, migration 0145). Every call opens a relayDb
 * transaction with that tenant's GUCs, so the relay policies limit fetch and mark to that tenant
 * (fail closed, as in the database). The relay login has no INSERT or DELETE privilege on event_store.
 */
export class TenantScopedOutbox implements OutboxStore {
  constructor(private readonly copropertyId: string) {}

  async fetchUnpublished(limit: number): Promise<OutboxEvent[]> {
    if (!Number.isInteger(limit) || limit < 1) throw new Error("fetchUnpublished: limit must be an integer >= 1");
    return withRelayTenant(this.copropertyId, (tx) =>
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
  }

  async markPublished(seqs: bigint[]): Promise<void> {
    if (seqs.length === 0) return;
    // Only this tenant's unpublished rows can match (relay policy + GUC), so a foreign seq changes nothing
    // and a repeated call is a no-op (idempotent). The immutable trigger allows published_at and nothing else.
    await withRelayTenant(this.copropertyId, (tx) =>
      tx
        .update(eventStore)
        .set({ publishedAt: sql`now()` })
        .where(and(inArray(eventStore.seq, seqs), isNull(eventStore.publishedAt))),
    );
  }
}

export type RelayPendingOptions = Omit<RelayOptions, "batchSize"> & {
  /** Maximum tenants listed per pass (clamped to 500 by the database function). Default 100. */
  tenantLimit?: number;
  /**
   * Maximum events taken from one tenant per pass, so a noisy tenant cannot starve the others. Each tenant gets one
   * fetch of this size per pass; its remaining events wait for the next pass. Default 100.
   */
  maxPerTenant?: number;
};

/**
 * One relay pass over the given tenants: at most `maxPerTenant` events per tenant, with the same handler semantics as
 * relayOnce (handler failures are reported in `failed` and held back per stream). `storeFor` picks the store of a
 * tenant; the default is the production TenantScopedOutbox.
 */
export async function relayTenants(
  tenants: readonly string[],
  registry: HandlerRegistry,
  options: RelayPendingOptions = {},
  storeFor: (copropertyId: string) => OutboxStore = (copropertyId) => new TenantScopedOutbox(copropertyId),
): Promise<RelayResult & { tenants: number }> {
  const maxPerTenant = options.maxPerTenant ?? 100;
  if (!Number.isInteger(maxPerTenant) || maxPerTenant < 1) {
    throw new Error("relayTenants: maxPerTenant must be an integer >= 1");
  }
  const total: RelayResult & { tenants: number } = { published: 0, failed: [], heldBack: 0, unhandledTypes: [], tenants: tenants.length };
  for (const copropertyId of tenants) {
    const res = await relayOnce(storeFor(copropertyId), registry, {
      batchSize: maxPerTenant,
      unhandled: options.unhandled,
    });
    total.published += res.published;
    total.failed.push(...res.failed);
    total.heldBack += res.heldBack;
    for (const type of res.unhandledTypes) if (!total.unhandledTypes.includes(type)) total.unhandledTypes.push(type);
  }
  return total;
}

/**
 * One relay pass over every tenant with pending events (in pending_seq order), capped per tenant by
 * maxPerTenant. A database error aborts the pass; the next pass retries, since unmarked rows stay pending.
 */
export async function relayPendingTenants(
  registry: HandlerRegistry,
  options: RelayPendingOptions = {},
): Promise<RelayResult & { tenants: number }> {
  const tenants = await listTenantsWithPending(options.tenantLimit ?? 100);
  return relayTenants(tenants, registry, options);
}
