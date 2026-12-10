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
