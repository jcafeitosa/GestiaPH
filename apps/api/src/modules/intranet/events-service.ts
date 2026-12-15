// M69 agenda: events per coproperty and RSVP. Each function runs in withTenantContext, so RLS limits rows to the
// active coproperty; the RSVP is always written for the session user, never for a user named by the client.
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { intranetEvent, intranetEventRsvp } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { UUID_RE, decodeCursor, encodeCursor } from "./cursor.ts";
import type { EventInput, EventPatch, RsvpResponse } from "./events-validate.ts";
import { mergedTimesValid } from "./events-validate.ts";

export class EventLockedError extends Error {
  constructor() {
    super("event cannot change after it started or was cancelled");
  }
}
export class EventInvalidTimesError extends Error {
  constructor() {
    super("event times are invalid");
  }
}
export class InvalidCursorError extends Error {
  constructor() {
    super("invalid cursor");
  }
}

export type EventDto = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  audience: "all" | "owners";
  status: "scheduled" | "cancelled";
  starts_at: string;
  ends_at: string;
  my_rsvp: RsvpResponse | null;
  created_at: string;
  updated_at: string;
};
export type EventPage = { items: EventDto[]; next_cursor: string | null };

type Row = typeof intranetEvent.$inferSelect;

function toDto(r: Row, myRsvp: RsvpResponse | null): EventDto {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    location: r.location,
    audience: r.audience as "all" | "owners",
    status: r.status as "scheduled" | "cancelled",
    starts_at: r.startsAt.toISOString(),
    ends_at: r.endsAt.toISOString(),
    my_rsvp: myRsvp,
    created_at: r.createdAt.toISOString(),
    updated_at: r.updatedAt.toISOString(),
  };
}

const ISO_MS_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{3})Z$/;

/** Reject impossible components (Feb 31, 24:00, month 13) that Date would silently normalize. */
function strictIsoMs(s: string): Date | null {
  const m = ISO_MS_RE.exec(s);
  if (!m) return null;
  const groups = m.map((x) => (x === undefined ? NaN : Number(x)));
  const [, y, mo, d, h, mi, se] = groups as [string, number, number, number, number, number, number];
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d) || !Number.isFinite(h) || !Number.isFinite(mi) || !Number.isFinite(se)) return null;
  if (h > 23 || mi > 59 || se > 59 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return null;
  const at = new Date(s);
  if (Number.isNaN(at.getTime()) || at.toISOString() !== s) return null;
  return at;
}

/** Upcoming agenda (not yet ended), chronological. Cancelled events stay visible so residents see the change. */
export function listEventsForReader(
  ctx: TenantContext,
  q: { limit: number; cursor?: string; includeOwnersOnly: boolean },
): Promise<EventPage> {
  return withTenantContext(ctx, async (tx) => {
    const conds = [eq(intranetEvent.copropertyId, ctx.copropertyId), gt(intranetEvent.endsAt, sql`now()`)];
    if (!q.includeOwnersOnly) conds.push(eq(intranetEvent.audience, "all"));
    if (q.cursor) {
      const c = decodeCursor(q.cursor, 2);
      if (!c || typeof c[0] !== "string" || typeof c[1] !== "string" || !UUID_RE.test(c[1])) {
        throw new InvalidCursorError();
      }
      const at = strictIsoMs(c[0]);
      if (!at) throw new InvalidCursorError();
      conds.push(sql`(${intranetEvent.startsAt}, ${intranetEvent.id}) > (${at.toISOString()}::timestamptz, ${c[1]}::uuid)`);
    }
    const rows = await tx
      .select({ event: intranetEvent, response: intranetEventRsvp.response })
      .from(intranetEvent)
      .leftJoin(
        intranetEventRsvp,
        and(eq(intranetEventRsvp.eventId, intranetEvent.id), eq(intranetEventRsvp.userId, ctx.userId)),
      )
      .where(and(...conds))
      .orderBy(asc(intranetEvent.startsAt), asc(intranetEvent.id))
      .limit(q.limit + 1);
    const page = rows.slice(0, q.limit);
    const last = page.at(-1);
    return {
      items: page.map((r) => toDto(r.event, (r.response as RsvpResponse | null) ?? null)),
      next_cursor:
        rows.length > q.limit && last ? encodeCursor([last.event.startsAt.toISOString(), last.event.id]) : null,
    };
  });
}

/** One event as the reader may see it, or null (also for owners-only events a resident asks for). */
export function getEventForReader(
  ctx: TenantContext,
  id: string,
  includeOwnersOnly: boolean,
): Promise<Row | null> {
  return withTenantContext(ctx, async (tx) => {
    const conds = [eq(intranetEvent.copropertyId, ctx.copropertyId), eq(intranetEvent.id, id)];
    if (!includeOwnersOnly) conds.push(eq(intranetEvent.audience, "all"));
    return (await tx.select().from(intranetEvent).where(and(...conds)).limit(1))[0] ?? null;
  });
}

export function createEvent(ctx: TenantContext, input: EventInput): Promise<EventDto> {
  return withTenantContext(ctx, async (tx) => {
    const row = (await tx
      .insert(intranetEvent)
      .values({
        copropertyId: ctx.copropertyId,
        title: input.title,
        description: input.description,
        location: input.location,
        audience: input.audience,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        createdByUserId: ctx.userId,
      })
      .returning())[0];
    if (!row) throw new Error("insert returned no row");
    return toDto(row, null);
  });
}

/** Admin edits and cancellation. Locked once the event has started or been cancelled. Returns null when absent. */
export function updateEvent(ctx: TenantContext, id: string, patch: EventPatch, now: Date = new Date()): Promise<EventDto | null> {
  return withTenantContext(ctx, async (tx) => {
    const current = (
      await tx
        .select()
        .from(intranetEvent)
        .where(and(eq(intranetEvent.id, id), eq(intranetEvent.copropertyId, ctx.copropertyId)))
        .for("update")
        .limit(1)
    )[0];
    if (!current) return null;
    if (current.status === "cancelled" || current.startsAt <= now) throw new EventLockedError();
    const startsAt = patch.startsAt ?? current.startsAt;
    const endsAt = patch.endsAt ?? current.endsAt;
    if (!mergedTimesValid(startsAt, endsAt)) throw new EventInvalidTimesError();
    if ((patch.startsAt !== undefined && startsAt <= now) || (patch.endsAt !== undefined && endsAt <= now)) {
      throw new EventInvalidTimesError();
    }
    const [row] = await tx
      .update(intranetEvent)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(patch.location !== undefined ? { location: patch.location } : {}),
        ...(patch.audience !== undefined ? { audience: patch.audience } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        startsAt,
        endsAt,
        sequence: sql`${intranetEvent.sequence} + 1`,
        updatedAt: sql`now()`,
      })
      .where(and(eq(intranetEvent.id, id), eq(intranetEvent.copropertyId, ctx.copropertyId)))
      .returning();
    if (!row) return null;
    return toDto(row, null);
  });
}

/** Records the session user's answer. Null when the event is not visible; EventLockedError once it ended or was cancelled. */
export function upsertRsvp(
  ctx: TenantContext,
  eventId: string,
  response: RsvpResponse,
  includeOwnersOnly: boolean,
  now: Date = new Date(),
): Promise<{ event_id: string; response: RsvpResponse; updated_at: string } | null> {
  return withTenantContext(ctx, async (tx) => {
    const conds = [eq(intranetEvent.id, eventId), eq(intranetEvent.copropertyId, ctx.copropertyId)];
    if (!includeOwnersOnly) conds.push(eq(intranetEvent.audience, "all"));
    // FOR UPDATE serializes against a concurrent cancellation/edit of the same event (updateEvent locks the row too).
    const event = (await tx.select().from(intranetEvent).where(and(...conds)).for("update").limit(1))[0];
    if (!event) return null;
    if (event.status === "cancelled" || event.endsAt <= now) throw new EventLockedError();
    const [row] = await tx
      .insert(intranetEventRsvp)
      .values({ copropertyId: ctx.copropertyId, eventId, userId: ctx.userId, response, updatedAt: now })
      .onConflictDoUpdate({
        target: [intranetEventRsvp.eventId, intranetEventRsvp.userId],
        set: { response, updatedAt: now },
      })
      .returning();
    if (!row) throw new Error("upsert returned no row");
    return { event_id: eventId, response: row.response as RsvpResponse, updated_at: row.updatedAt.toISOString() };
  });
}

