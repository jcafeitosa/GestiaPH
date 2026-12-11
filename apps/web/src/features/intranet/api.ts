import {
  intranetEventEnvelopeSchema,
  intranetEventPageSchema,
  intranetPostEnvelopeSchema,
  intranetPostPageSchema,
  type IntranetEvent,
  type IntranetEventPage,
  type IntranetPost,
  type IntranetPostPage,
} from "@gestiaph/contracts/intranet";
import { apiGet, apiGetRaw, apiPatch, apiPost, apiPut } from "@/api/client.ts";

export type { IntranetPost, IntranetPostPage };
export type PostKind = IntranetPost["kind"];
export type PostStatus = IntranetPost["status"];

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) search.set(k, v);
  const s = search.toString();
  return s ? `?${s}` : "";
}

/** Resident feed: published posts for the active copropiedad. */
export async function fetchPostsPage(args: { kind?: PostKind; cursor?: string }): Promise<IntranetPostPage> {
  const raw = await apiGet(`/v1/intranet/posts${query({ kind: args.kind, cursor: args.cursor, limit: "20" })}`);
  return intranetPostPageSchema.parse(raw);
}

/** Administration list: every status. */
export async function fetchManagePostsPage(args: { status?: PostStatus; cursor?: string }): Promise<IntranetPostPage> {
  const raw = await apiGet(`/v1/intranet/posts/manage${query({ status: args.status, cursor: args.cursor, limit: "20" })}`);
  return intranetPostPageSchema.parse(raw);
}

export type CreatePostInput = {
  kind: PostKind;
  title: string;
  body: string;
  audience: IntranetPost["audience"];
  pinned: boolean;
  publish: boolean;
};

export async function createPost(input: CreatePostInput): Promise<IntranetPost> {
  return intranetPostEnvelopeSchema.parse(await apiPost("/v1/intranet/posts", input)).post;
}

export async function updatePost(
  id: string,
  patch: { status?: PostStatus; pinned?: boolean },
): Promise<IntranetPost> {
  return intranetPostEnvelopeSchema.parse(await apiPatch(`/v1/intranet/posts/${id}`, patch)).post;
}

// M69 agenda (slice 2).
export type { IntranetEvent, IntranetEventPage };

export async function fetchEventsPage(args: { cursor?: string }): Promise<IntranetEventPage> {
  const raw = await apiGet(`/v1/intranet/events${query({ cursor: args.cursor, limit: "20" })}`);
  return intranetEventPageSchema.parse(raw);
}

export async function rsvpEvent(id: string, response: "going" | "not_going"): Promise<{ event_id: string; response: string; updated_at: string }> {
  const raw = (await apiPut(`/v1/intranet/events/${encodeURIComponent(id)}/rsvp`, { response })) as {
    rsvp: { event_id: string; response: string; updated_at: string };
  };
  return raw.rsvp;
}

export type CreateEventInput = {
  title: string;
  description?: string;
  location?: string | null;
  audience?: IntranetEvent["audience"];
  starts_at: string;
  ends_at: string;
};

export async function createEvent(input: CreateEventInput): Promise<IntranetEvent> {
  return intranetEventEnvelopeSchema.parse(await apiPost("/v1/intranet/events", input)).event;
}

export async function cancelEvent(id: string): Promise<IntranetEvent> {
  return intranetEventEnvelopeSchema.parse(await apiPatch(`/v1/intranet/events/${encodeURIComponent(id)}`, { status: "cancelled" })).event;
}

/** Downloads the .ics file through the authenticated client, so the coproperty header is sent. */
export async function downloadEventIcs(id: string): Promise<void> {
  const res = await apiGetRaw(`/v1/intranet/events/${encodeURIComponent(id)}/ics`, { headers: { Accept: "text/calendar" } });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `evento-${id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
