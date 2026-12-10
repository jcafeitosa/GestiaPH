// LiveKit webhook verification (ADR-028 §7, M65 §5). A webhook is trusted only when its JWT signature and body hash
// match our API secret. Persistence into event_store comes after a decision on the webhook actor (see M65 §8).
import { WebhookReceiver, type WebhookEvent } from "livekit-server-sdk";
import type { LiveKitConfig } from "./config.ts";
import { parseRoomName } from "./rooms.ts";

export type VerifiedWebhook = {
  event: string;
  copropertyId: string;
  kind: string;
  resourceId: string;
  raw: WebhookEvent;
};

/**
 * Throws when the signature, the body hash or the expiry does not match. Returns null when the event is not about a
 * room of ours (a signed event with a foreign room name is accepted by LiveKit but is not ours to store).
 */
export async function verifyWebhook(
  config: LiveKitConfig,
  body: string,
  authHeader: string | undefined,
): Promise<VerifiedWebhook | null> {
  if (!authHeader) throw new Error("missing Authorization header");
  const receiver = new WebhookReceiver(config.apiKey, config.apiSecret);
  const event = await receiver.receive(body, authHeader);
  const roomName = event.room?.name;
  if (!roomName) return null;
  const parsed = parseRoomName(roomName);
  if (!parsed) return null;
  return { event: event.event, ...parsed, raw: event };
}

/**
 * POST /v1/livekit/webhook. LiveKit signs the raw body, so it is read as text and never parsed before verification.
 * Bad or missing signature: 401. A signed event for a room that is not ours: 204. A verified event of ours: 202.
 * Persistence into event_store waits on the webhook-actor decision (M65 §8); until then a verified event is acknowledged
 * only, so LiveKit does not retry. No tenant data is read or written here, and no pool connection is held.
 */
export async function handleLiveKitWebhook(request: Request, config: LiveKitConfig | null): Promise<Response> {
  if (!config) return Response.json({ error: "livekitNotConfigured" }, { status: 503 });
  const body = await request.text();
  let verified: VerifiedWebhook | null;
  try {
    verified = await verifyWebhook(config, body, request.headers.get("authorization") ?? undefined);
  } catch {
    return Response.json({ error: "invalidSignature" }, { status: 401 });
  }
  if (!verified) return new Response(null, { status: 204 });
  return Response.json({ accepted: true, event: verified.event }, { status: 202 });
}
