// M6 PR 1 store: every statement runs through withTenantContext (FORCE RLS per coproperty_id).
// The announcement row and its outbox event (event_store, ADR-020) are written in the same transaction.
// Idempotency: announcement(coproperty_id, idempotency_key) is UNIQUE; a duplicate insert does nothing and returns the stored row.
import { and, desc, eq, lte, sql } from "drizzle-orm";
import { appendEvents } from "../../events/event-store.ts";
import { announcement, coproperties, processedEvent } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { AnnouncementInput, Audience } from "./announcement-rules.ts";

// Event types follow <context>.<aggregate>.<fact>.v<n> (ADR-020, enforced by EVENT_TYPE_PATTERN).
export const NOTICE_PUBLISHED_EVENT = "communications.notice.published.v1";

export type AnnouncementRecord = {
  id: string;
  layer: string;
  title: string;
  body: string;
  audience: Audience;
  crisis_category: string | null;
  justification: string | null;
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
 * Consumer idempotency (spec M6 §5). Returns true the first time a consumer handles an event and false on a repeat.
 * No consumer exists in PR 1; the function is here so the table and its RLS are exercised.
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
