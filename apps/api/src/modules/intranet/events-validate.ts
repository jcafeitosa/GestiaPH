// Pure validation for M69 events (agenda). No database: tested alone.
export const EVENT_AUDIENCES = ["all", "owners"] as const;
export const EVENT_STATUSES = ["scheduled", "cancelled"] as const;
export const RSVP_RESPONSES = ["going", "not_going"] as const;
export type EventAudience = (typeof EVENT_AUDIENCES)[number];
export type EventStatus = (typeof EVENT_STATUSES)[number];
export type RsvpResponse = (typeof RSVP_RESPONSES)[number];

const TITLE_MAX = 200;
const DESCRIPTION_MAX = 5000;
const LOCATION_MAX = 200;
/** Events longer than this are refused: agenda entries are meetings or visits, not multi-week blocks. */
const MAX_DURATION_MS = 14 * 24 * 60 * 60 * 1000;

export type EventInput = {
  title: string;
  description: string;
  location: string | null;
  audience: EventAudience;
  startsAt: Date;
  endsAt: Date;
};
export type EventPatch = Partial<Omit<EventInput, "audience">> & { audience?: EventAudience; status?: "cancelled" };

function text(v: unknown, max: number, allowEmpty = false): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (t.length === 0) return allowEmpty ? "" : null;
  return t.length <= max ? t : null;
}
function oneOf<T extends string>(v: unknown, set: readonly T[]): T | null {
  return typeof v === "string" && (set as readonly string[]).includes(v) ? (v as T) : null;
}
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
function instant(v: unknown): Date | null {
  if (typeof v !== "string") return null;
  const m = ISO_RE.exec(v);
  if (!m) return null;
  // Date normalizes impossible components (2027-02-31 becomes 2027-03-03, 24:00 rolls
  // to the next day) instead of rejecting them, so validate the components first:
  // an event must never be created on a different day than the one that was sent.
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0] = m.slice(1, 7).map((x) => Number(x ?? 0));
  if (hour > 23 || minute > 59 || second > 59) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function validTimes(starts: Date, ends: Date): boolean {
  const span = ends.getTime() - starts.getTime();
  return span > 0 && span <= MAX_DURATION_MS;
}

export function parseEventInput(body: Record<string, unknown>, now: Date = new Date()): EventInput | null {
  const title = text(body.title, TITLE_MAX);
  const description = body.description === undefined ? "" : text(body.description, DESCRIPTION_MAX, true);
  const rawLocation = body.location;
  const location = rawLocation === undefined || rawLocation === null ? null : text(rawLocation, LOCATION_MAX);
  const audience = oneOf(body.audience ?? "all", EVENT_AUDIENCES);
  const startsAt = instant(body.starts_at);
  const endsAt = instant(body.ends_at);
  if (rawLocation !== undefined && rawLocation !== null && location === null) return null;
  if (!title || description === null || !audience || !startsAt || !endsAt) return null;
  if (!validTimes(startsAt, endsAt)) return null;
  if (startsAt <= now) return null;
  return { title, description, location, audience, startsAt, endsAt };
}

export function parseEventPatch(body: Record<string, unknown>): EventPatch | null {
  const out: EventPatch = {};
  if (body.title !== undefined) {
    const t = text(body.title, TITLE_MAX);
    if (!t) return null;
    out.title = t;
  }
  if (body.description !== undefined) {
    const d = text(body.description, DESCRIPTION_MAX, true);
    if (d === null) return null;
    out.description = d;
  }
  if (body.location !== undefined) {
    if (body.location === null) out.location = null;
    else {
      const l = text(body.location, LOCATION_MAX);
      if (!l) return null;
      out.location = l;
    }
  }
  if (body.audience !== undefined) {
    const a = oneOf(body.audience, EVENT_AUDIENCES);
    if (!a) return null;
    out.audience = a;
  }
  if (body.starts_at !== undefined) {
    const s = instant(body.starts_at);
    if (!s) return null;
    out.startsAt = s;
  }
  if (body.ends_at !== undefined) {
    const e = instant(body.ends_at);
    if (!e) return null;
    out.endsAt = e;
  }
  if (body.status !== undefined) {
    if (body.status !== "cancelled") return null;
    out.status = "cancelled";
  }
  if (Object.keys(out).length === 0) return null;
  return out;
}

/** Time checks that depend on the stored event, applied after merging a patch. */
export function mergedTimesValid(starts: Date, ends: Date): boolean {
  return validTimes(starts, ends);
}

export function parseRsvpBody(body: Record<string, unknown>): RsvpResponse | null {
  return oneOf(body.response, RSVP_RESPONSES);
}
