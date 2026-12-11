import { z } from "zod";

/** The LiveKit room ids are UUIDs; the handler accepts the v4 form only (isUuidV4). */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Any UUID form, for the coproperty part of a room name (parseRoomName). */
const UUID_ANY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Room name `gp:<coproperty_id>:assembly:<assembly_id>`, the only kind that can be recorded. */
const ASSEMBLY_ROOM = new RegExp(`^gp:${UUID_ANY.source.slice(1, -1)}:assembly:${UUID_V4.source.slice(1, -1)}$`, "i");

/**
 * POST /v1/calls/token. Only intercom, walkie and assembly are minted in this slice; other kinds answer 422
 * room_kind_not_enabled. resourceId is the unit id (intercom), the channel id (walkie) or the assembly id (assembly).
 */
export const callTokenBodySchema = z.object({
  kind: z.enum(["intercom", "walkie", "assembly"]),
  resourceId: z.string().regex(UUID_V4),
});

export const callTokenSchema = z.object({
  url: z.string(),
  room: z.string(),
  token: z.string(),
  expiresInSeconds: z.number().int().positive(),
});

export const walkieChannelsSchema = z.object({
  channels: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      displayName: z.string(),
    }),
  ),
});

/** POST /v1/calls/walkie/channels body: lowercase slug (2 to 40 chars, starts with a letter) and a free display name. */
export const walkieChannelCreateBodySchema = z.object({
  slug: z.string().regex(/^[a-z][a-z0-9-]{1,39}$/),
  displayName: z.string().trim().min(1).max(60),
});
export const walkieChannelCreatedSchema = z.object({
  channel: z.object({ id: z.string(), slug: z.string(), displayName: z.string() }),
});

/** Walkie membership (slice 10): admin_ph adds a user id to a channel. */
export const walkieMemberBodySchema = z.object({ userId: z.string().trim().min(1).max(128) });
export const walkieMemberAddedSchema = z.object({
  member: z.object({ channelId: z.string(), userId: z.string() }),
});

/** Body of the recording routes: the assembly room name. Other kinds answer 422 kind_not_recordable. */
export const recordingRoomBodySchema = z.object({
  room: z.string().regex(ASSEMBLY_ROOM),
});

export const recordingConsentSchema = z.object({
  room: z.string(),
  consented: z.literal(true),
});

export const recordingStartSchema = z.object({
  room: z.string(),
  egressId: z.string(),
});

/** LiveKit server webhook: the signed raw JSON body (Authorization carries the JWT); only `event` is read by the handler. */
export const livekitWebhookBodySchema = z.object({ event: z.string() }).passthrough();
export const livekitWebhookAcceptedSchema = z.object({
  accepted: z.literal(true),
  event: z.string(),
  result: z.string(),
});
