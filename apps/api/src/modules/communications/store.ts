// M6 PR 1 store: every statement runs through withTenantContext (FORCE RLS per coproperty_id).
// The announcement row and its outbox event (event_store, ADR-020) are written in the same transaction.
// Idempotency: announcement(coproperty_id, idempotency_key) is UNIQUE; a duplicate insert does nothing and returns the stored row.
import { and, asc, desc, eq, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { appendEvents, appendEventsWithRetry } from "../../events/event-store.ts";
import {
  announcement,
  contactPreference,
  coproperties,
  deliveryAttempt,
  eventStore,
  notificationRequest,
  persons,
  processedEvent,
} from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { AnnouncementInput, Audience } from "./announcement-rules.ts";
import type { PreferenceChannel, PreferenceInput } from "./preference-rules.ts";

// Event types follow <context>.<aggregate>.<fact>.v<n> (ADR-020, enforced by EVENT_TYPE_PATTERN).
export const NOTICE_PUBLISHED_EVENT = "communications.notice.published.v1";
// US-3 read receipts live on the same stream as the notice event: `delivery_attempt` tracks per-channel
// delivery, while a read is a person action recorded as an event (idempotent, durable, no extra table).
export const NOTICE_READ_EVENT = "communications.notice.read.v1";

export type AnnouncementDelivery = { channel: "in-app"; user_id: string; read_at: string };

/** One persisted per-channel delivery attempt (spec M6 §5). */
export type AnnouncementAttempt = {
  channel: string;
  recipient_id: string;
  status: string;
  attempts: number;
  provider_ref: string | null;
  read_at: string | null;
  created_at: string;
};

export type AnnouncementDeliveries = {
  reads: AnnouncementDelivery[];
  attempts: AnnouncementAttempt[];
};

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
export async function markAnnouncementRead(
  ctx: TenantContext,
  announcementId: string,
  opts: { includeUnpublished: boolean; now: Date },
): Promise<StoreResult<{ alreadyRead: boolean }>> {
  const streamId = `announcement:${announcementId}`;
  // The helper needs the country before its first transaction. A coproperty the caller cannot see answers not_found.
  const countryCode = await withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select({ countryCode: coproperties.countryCode })
      .from(coproperties)
      .where(eq(coproperties.id, ctx.copropertyId));
    return row?.countryCode ?? null;
  });
  if (!countryCode) return { ok: false, error: "not_found" };
  try {
    const value = await appendEventsWithRetry(
      (fn) => withTenantContext(ctx, fn),
      { copropertyId: ctx.copropertyId, countryCode, streamId },
      async (tx) => {
        const [row] = await tx
          .select({ publishedAt: announcement.publishedAt })
          .from(announcement)
          .where(and(eq(announcement.copropertyId, ctx.copropertyId), eq(announcement.id, announcementId)));
        if (!row || (!opts.includeUnpublished && row.publishedAt > opts.now)) {
          throw new NoReadWrite({ ok: false, error: "not_found" });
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
        if (seen) throw new NoReadWrite({ ok: true, value: { alreadyRead: true } });
        return {
          events: [
            {
              type: NOTICE_READ_EVENT,
              payload: { announcement_id: announcementId },
              actorUserId: ctx.userId,
            },
          ],
          result: { ok: true, value: { alreadyRead: false } } as StoreResult<{ alreadyRead: boolean }>,
        };
      },
    );
    return value;
  } catch (err) {
    // A mark that writes nothing leaves the helper before any append: its transaction rolls back, reads only.
    if (err instanceof NoReadWrite) return err.result as StoreResult<{ alreadyRead: boolean }>;
    throw err;
  }
}

/** Control flow for a read mark that appends nothing (not visible, or already read). Thrown inside the helper's attempt. */
class NoReadWrite {
  constructor(readonly result: StoreResult<{ alreadyRead: boolean }>) {}
}

/**
 * In-app read receipts plus per-channel delivery attempts for one announcement (US-6, spec §6).
 * Reads come from the announcement stream (earliest read per reader); attempts come from
 * `delivery_attempt` joined through `notification_request.announcement_id`. A channel that never
 * attempted (for example email while G-COMMS-EMAIL-SMS is open) simply has no row: absence is not
 * proof of delivery.
 */
export function listAnnouncementDeliveries(
  ctx: TenantContext,
  announcementId: string,
): Promise<StoreResult<AnnouncementDeliveries>> {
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
    const attempts = await tx
      .select({
        channel: deliveryAttempt.channel,
        recipientId: deliveryAttempt.recipientId,
        status: deliveryAttempt.status,
        attempts: deliveryAttempt.attempts,
        providerRef: deliveryAttempt.providerRef,
        readAt: deliveryAttempt.readAt,
        createdAt: deliveryAttempt.createdAt,
      })
      .from(deliveryAttempt)
      .innerJoin(
        notificationRequest,
        and(
          eq(notificationRequest.id, deliveryAttempt.requestId),
          eq(notificationRequest.copropertyId, deliveryAttempt.copropertyId),
        ),
      )
      .where(
        and(
          eq(deliveryAttempt.copropertyId, ctx.copropertyId),
          eq(notificationRequest.announcementId, announcementId),
        ),
      )
      .orderBy(asc(deliveryAttempt.createdAt));
    return {
      ok: true,
      value: {
        reads: [...byReader.values()],
        attempts: attempts.map((a) => ({
          channel: a.channel,
          recipient_id: a.recipientId,
          status: a.status,
          attempts: a.attempts,
          provider_ref: a.providerRef,
          read_at: a.readAt?.toISOString() ?? null,
          created_at: a.createdAt.toISOString(),
        })),
      },
    } as const;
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

// ---------------------------------------------------------------------------------------------------
// #563 notification_request: the consumer writes one request per event before delivering. The UNIQUE
// (coproperty_id, dedupe_key) is the idempotency key, so a re-delivered event reuses the same request.
// ---------------------------------------------------------------------------------------------------

export type NotificationRequestInput = {
  countryCode: string;
  category: "operativa" | "comercial";
  dedupeKey: string;
  sourceEventId: string;
  templateId?: string | null;
  announcementId?: string | null;
};

/**
 * Inserts the notification intent or returns the stored one for the same dedupe key.
 * `created` is false on a re-delivery, and the caller must not deliver again.
 */
export function ensureNotificationRequest(
  ctx: TenantContext,
  input: NotificationRequestInput,
  now: Date,
): Promise<{ id: string; created: boolean }> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .insert(notificationRequest)
      .values({
        copropertyId: ctx.copropertyId,
        countryCode: input.countryCode,
        category: input.category,
        dedupeKey: input.dedupeKey,
        sourceEventId: input.sourceEventId,
        templateId: input.templateId ?? null,
        announcementId: input.announcementId ?? null,
        createdAt: now,
      })
      .onConflictDoNothing({ target: [notificationRequest.copropertyId, notificationRequest.dedupeKey] })
      .returning({ id: notificationRequest.id });
    if (row) return { id: row.id, created: true };
    const [existing] = await tx
      .select({ id: notificationRequest.id })
      .from(notificationRequest)
      .where(
        and(
          eq(notificationRequest.copropertyId, ctx.copropertyId),
          eq(notificationRequest.dedupeKey, input.dedupeKey),
        ),
      );
    if (!existing) throw new Error("notification dedupe conflict without a visible row");
    return { id: existing.id, created: false };
  });
}

// ---------------------------------------------------------------------------------------------------
// #561 delivery_attempt: one row per recipient and channel. UNIQUE (channel, provider_ref) makes
// the write idempotent when a consumer re-delivers the same event.
// ---------------------------------------------------------------------------------------------------

export type DeliveryAttemptInput = {
  countryCode: string;
  requestId: string;
  recipientId: string;
  channel: "in-app" | "push" | "email" | "whatsapp" | "sms";
  status: "queued" | "sent" | "delivered" | "read" | "failed" | "dead";
  attempts?: number;
  nextAt?: Date | null;
  providerRef: string;
  readAt?: Date | null;
};

/** Inserts attempts, ignoring repeats on (channel, provider_ref). Returns how many rows are new. */
export function recordDeliveryAttempts(
  ctx: TenantContext,
  rows: DeliveryAttemptInput[],
  now: Date,
): Promise<number> {
  if (rows.length === 0) return Promise.resolve(0);
  return withTenantContext(ctx, async (tx) => {
    const inserted = await tx
      .insert(deliveryAttempt)
      .values(
        rows.map((r) => ({
          copropertyId: ctx.copropertyId,
          countryCode: r.countryCode,
          requestId: r.requestId,
          recipientId: r.recipientId,
          channel: r.channel,
          status: r.status,
          attempts: r.attempts ?? 1,
          nextAt: r.nextAt ?? null,
          providerRef: r.providerRef,
          readAt: r.readAt ?? null,
          createdAt: now,
          updatedAt: now,
        })),
      )
      .onConflictDoNothing({ target: [deliveryAttempt.channel, deliveryAttempt.providerRef] })
      .returning({ id: deliveryAttempt.id });
    return inserted.length;
  });
}

// ---------------------------------------------------------------------------------------------------
// #559 contact_preference: one current row per (person, channel, category), rewritten on update.
// ---------------------------------------------------------------------------------------------------

export type ContactPreferenceRecord = {
  person_id: string;
  coproperty_id: string;
  country_code: string;
  channel: PreferenceChannel;
  category: string;
  opt_in_at: string | null;
  opt_out_at: string | null;
  source: string;
};

type ContactPreferenceRow = typeof contactPreference.$inferSelect;

function toPreferenceRecord(row: ContactPreferenceRow): ContactPreferenceRecord {
  return {
    person_id: row.personId,
    coproperty_id: row.copropertyId,
    country_code: row.countryCode,
    channel: row.channel as PreferenceChannel,
    category: row.category,
    opt_in_at: row.optInAt?.toISOString() ?? null,
    opt_out_at: row.optOutAt?.toISOString() ?? null,
    source: row.source,
  };
}

/**
 * Writes the caller's own preference. The person row is resolved from the caller's user id inside the
 * tenant scope: a user cannot write a preference for another person, and a missing link answers
 * person_not_found (404). Opting in clears opt_out_at and vice versa, so the row stays current.
 */
export function upsertContactPreference(
  ctx: TenantContext,
  input: PreferenceInput,
  source: string,
  now: Date,
): Promise<StoreResult<ContactPreferenceRecord>> {
  return withTenantContext(ctx, async (tx) => {
    const [person] = await tx
      .select({ id: persons.id })
      .from(persons)
      .where(and(eq(persons.copropertyId, ctx.copropertyId), eq(persons.userId, ctx.userId)))
      .limit(1);
    if (!person) return { ok: false, error: "person_not_found" } as const;
    const [row] = await tx
      .insert(contactPreference)
      .values({
        personId: person.id,
        copropertyId: ctx.copropertyId,
        countryCode: await countryOf(tx, ctx.copropertyId),
        channel: input.channel,
        category: input.category,
        optInAt: input.optIn ? now : null,
        optOutAt: input.optIn ? null : now,
        source,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [contactPreference.personId, contactPreference.channel, contactPreference.category],
        set: {
          optInAt: input.optIn ? now : null,
          optOutAt: input.optIn ? null : now,
          source,
          updatedAt: now,
        },
      })
      .returning();
    if (!row) throw new Error("contact preference upsert returned no row");
    return { ok: true, value: toPreferenceRecord(row) } as const;
  });
}

/**
 * User ids among `userIds` that opted out of a channel and category. The consumer uses it to keep
 * push out of opted-out people while in-app stays the official channel (RN-4).
 */
export function usersOptedOut(
  ctx: TenantContext,
  channel: PreferenceChannel,
  category: string,
  userIds: string[],
): Promise<Set<string>> {
  if (userIds.length === 0) return Promise.resolve(new Set());
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select({ userId: persons.userId })
      .from(contactPreference)
      .innerJoin(
        persons,
        and(
          eq(persons.id, contactPreference.personId),
          eq(persons.copropertyId, contactPreference.copropertyId),
        ),
      )
      .where(
        and(
          eq(contactPreference.copropertyId, ctx.copropertyId),
          eq(contactPreference.channel, channel),
          eq(contactPreference.category, category),
          isNotNull(contactPreference.optOutAt),
          inArray(persons.userId, userIds),
        ),
      );
    return new Set(rows.map((r) => r.userId).filter((id): id is string => id !== null));
  });
}
