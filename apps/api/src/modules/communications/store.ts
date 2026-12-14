// M6 PR 1 store: every statement runs through withTenantContext (FORCE RLS per coproperty_id).
// The announcement row and its outbox event (event_store, ADR-020) are written in the same transaction.
// Idempotency: announcement(coproperty_id, idempotency_key) is UNIQUE; a duplicate insert does nothing and returns the stored row.
import { and, asc, desc, eq, lte, sql } from "drizzle-orm";
import {
  appendEvents,
  currentStreamVersion,
  StreamVersionConflictError,
} from "../../events/event-store.ts";
import { announcement, coproperties, eventStore, processedEvent } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { AnnouncementInput, Audience } from "./announcement-rules.ts";

// Event types follow <context>.<aggregate>.<fact>.v<n> (ADR-020, enforced by EVENT_TYPE_PATTERN).
export const NOTICE_PUBLISHED_EVENT = "communications.notice.published.v1";
// US-3 read receipts live on the same stream as the notice event: there is no read-receipt table yet
// (spec §5 `delivery_attempt` does not exist), and the event store is already tenant-scoped and durable.
export const NOTICE_READ_EVENT = "communications.notice.read.v1";

export type AnnouncementDelivery = { channel: "in-app"; user_id: string; read_at: string };

export type AnnouncementRecord = {
  id: string;
  layer: string;
  title: string;
  body: string;
  audience: Audience;
  crisis_category: string | null;
  justification: string | null;
  approved_by: string | null;
  published_at: string;
  created_at: string;
};

export type StoreResult<T> = { ok: true; value: T } | { ok: false; error: string };

type AnnouncementRow = typeof announcement.$inferSelect;

function toRecord(row: AnnouncementRow): AnnouncementRecord {
  return {
    id: row.id,
    layer: row.layer,
    title: row.title,
    body: row.body,
    audience: row.audience as Audience,
    crisis_category: row.crisisCategory,
    justification: row.justification,
    approved_by: row.approvedBy,
    published_at: row.publishedAt.toISOString(),
    created_at: row.createdAt.toISOString(),
  };
}

async function countryOf(tx: DbTx, copropertyId: string): Promise<string> {
  const [row] = await tx.select({ countryCode: coproperties.countryCode }).from(coproperties).where(eq(coproperties.id, copropertyId));
  if (!row) throw new Error("coproperty not visible in tenant scope");
  return row.countryCode;
}

/**
 * Publishes an announcement, or returns the stored one when the Idempotency-Key was already used in this coproperty.
 * `created` is false on a replay. A replay whose fingerprint differs from the stored one is refused (idempotencyKeyReused).
 */
export function createAnnouncement(
  ctx: TenantContext,
  input: AnnouncementInput,
  idempotency: { key: string; fingerprint: string },
  now: Date,
): Promise<StoreResult<{ record: AnnouncementRecord; created: boolean }>> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .insert(announcement)
      .values({
        copropertyId: ctx.copropertyId,
        layer: input.layer,
        title: input.title,
        body: input.body,
        // jsonb written as text cast to jsonb: a bare object would be stored as a JSON string scalar by the bun driver.
        audience: sql`${JSON.stringify(input.audience)}::text::jsonb`,
        crisisCategory: input.crisisCategory,
        justification: input.justification,
        approvedBy: input.approverId,
        createdBy: ctx.userId,
        publishedAt: now,
        idempotencyKey: idempotency.key,
        requestFingerprint: idempotency.fingerprint,
      })
      .onConflictDoNothing({ target: [announcement.copropertyId, announcement.idempotencyKey] })
      .returning();

    if (!row) {
      // Another request holds this key. ON CONFLICT waited for it to commit, so this read sees its row.
      const [existing] = await tx
        .select()
        .from(announcement)
        .where(and(eq(announcement.copropertyId, ctx.copropertyId), eq(announcement.idempotencyKey, idempotency.key)));
      if (!existing) throw new Error("idempotency conflict without a visible row");
      if (existing.requestFingerprint !== idempotency.fingerprint) {
        return { ok: false, error: "idempotency_key_reused" } as const;
      }
      return { ok: true, value: { record: toRecord(existing), created: false } } as const;
    }

    // Event payload carries identifiers and classification only, never the title or body. Same transaction as the row.
    await appendEvents(tx, {
      copropertyId: ctx.copropertyId,
      countryCode: await countryOf(tx, ctx.copropertyId),
      streamId: `announcement:${row.id}`,
      expectedVersion: 0,
      events: [
        {
          type: NOTICE_PUBLISHED_EVENT,
          payload: {
            announcement_id: row.id,
            layer: row.layer,
            audience_kind: input.audience.kind,
            published_at: row.publishedAt.toISOString(),
          },
          actorUserId: ctx.userId,
        },
      ],
    });
    return { ok: true, value: { record: toRecord(row), created: true } } as const;
  });
}

/** Announcements of the caller's coproperty, newest first. Unpublished rows are filtered out unless `includeUnpublished`. */
export function listAnnouncements(
  ctx: TenantContext,
  opts: { includeUnpublished: boolean; limit: number; now: Date },
): Promise<AnnouncementRecord[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(announcement)
      .where(
        opts.includeUnpublished
          ? eq(announcement.copropertyId, ctx.copropertyId)
          : and(eq(announcement.copropertyId, ctx.copropertyId), lte(announcement.publishedAt, opts.now)),
      )
      .orderBy(desc(announcement.publishedAt), desc(announcement.createdAt))
      .limit(opts.limit);
    return rows.map(toRecord);
  });
}

/**
 * Marks an announcement as read by the caller (US-3, spec §6: POST /:id/read -> 204).
 * Idempotent: a repeat mark writes no second event. Visibility matches the feed: unpublished rows are
 * only visible to managers (`includeUnpublished`), and an invisible or foreign row answers `not_found`
 * so existence does not leak across coproperties. Concurrent marks retry on stream-version conflict;
 * the loser re-checks inside its new transaction and sees the winner's read event.
 */
export function markAnnouncementRead(
  ctx: TenantContext,
  announcementId: string,
  opts: { includeUnpublished: boolean; now: Date },
): Promise<StoreResult<{ alreadyRead: boolean }>> {
  const streamId = `announcement:${announcementId}`;
  const attempt = (): Promise<StoreResult<{ alreadyRead: boolean }>> =>
    withTenantContext(ctx, async (tx) => {
      const [row] = await tx
        .select({ publishedAt: announcement.publishedAt })
        .from(announcement)
        .where(and(eq(announcement.copropertyId, ctx.copropertyId), eq(announcement.id, announcementId)));
      if (!row || (!opts.includeUnpublished && row.publishedAt > opts.now)) {
        return { ok: false, error: "not_found" } as const;
      }
      const [seen] = await tx
        .select({ eventId: eventStore.eventId })
        .from(eventStore)
        .where(
          and(
            eq(eventStore.copropertyId, ctx.copropertyId),
            eq(eventStore.streamId, streamId),
            eq(eventStore.type, NOTICE_READ_EVENT),
            eq(eventStore.actorUserId, ctx.userId),
          ),
        )
        .limit(1);
      if (seen) return { ok: true, value: { alreadyRead: true } } as const;
      await appendEvents(tx, {
        copropertyId: ctx.copropertyId,
        countryCode: await countryOf(tx, ctx.copropertyId),
        streamId,
        expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
        events: [
          {
            type: NOTICE_READ_EVENT,
            payload: { announcement_id: announcementId },
            actorUserId: ctx.userId,
          },
        ],
      });
      return { ok: true, value: { alreadyRead: false } } as const;
    });
  return (async () => {
    let lastConflict: StreamVersionConflictError | null = null;
    for (let i = 0; i < 4; i += 1) {
      try {
        return await attempt();
      } catch (err) {
        if (!(err instanceof StreamVersionConflictError)) throw err;
        lastConflict = err;
      }
    }
    throw lastConflict ?? new Error("markAnnouncementRead: unreachable");
  })();
}

/**
 * In-app read receipts for one announcement (US-6, spec §6), earliest read per reader.
 * Gap (QA M6 F-04): per-channel push/email receipts are NOT persisted — there is no `delivery_attempt`
 * table (spec §5) and the push consumer only logs counters — so this returns in-app reads only and
 * must not be read as proof of push delivery.
 */
export function listAnnouncementDeliveries(
  ctx: TenantContext,
  announcementId: string,
): Promise<StoreResult<AnnouncementDelivery[]>> {
  const streamId = `announcement:${announcementId}`;
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select({ id: announcement.id })
      .from(announcement)
      .where(and(eq(announcement.copropertyId, ctx.copropertyId), eq(announcement.id, announcementId)));
    if (!row) return { ok: false, error: "not_found" } as const;
    const rows = await tx
      .select({ actorUserId: eventStore.actorUserId, occurredAt: eventStore.occurredAt })
      .from(eventStore)
      .where(
        and(
          eq(eventStore.copropertyId, ctx.copropertyId),
          eq(eventStore.streamId, streamId),
          eq(eventStore.type, NOTICE_READ_EVENT),
        ),
      )
      .orderBy(asc(eventStore.seq));
    const byReader = new Map<string, AnnouncementDelivery>();
    for (const r of rows) {
      if (!r.actorUserId || byReader.has(r.actorUserId)) continue;
      byReader.set(r.actorUserId, {
        channel: "in-app",
        user_id: r.actorUserId,
        read_at: r.occurredAt.toISOString(),
      });
    }
    return { ok: true, value: [...byReader.values()] } as const;
  });
}

/**
 * Consumer idempotency (spec M6 §5). Returns true the first time a consumer handles an event and false on a repeat.
 * The production consumer (events/notification-consumer.ts, registered in events/composition.ts) claims
 * through `processed_event` directly; this helper stays for module-local callers and its RLS tests.
 */
export function recordProcessedEvent(ctx: TenantContext, consumer: string, eventId: string, now: Date): Promise<boolean> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .insert(processedEvent)
      .values({ consumer, eventId, copropertyId: ctx.copropertyId, processedAt: now })
      .onConflictDoNothing({ target: [processedEvent.consumer, processedEvent.eventId] })
      .returning({ eventId: processedEvent.eventId });
    return rows.length === 1;
  });
}
