// Join token minting (ADR-028 §4, M65 §2). Only the API calls this; the secret never leaves the server.
import { AccessToken } from "livekit-server-sdk";
import type { LiveKitConfig } from "./config.ts";
import type { RoomGrant } from "./rooms.ts";

/** M65 §2: tokens live at most 10 minutes. Joining is immediate, so a short life limits replay. */
export const MAX_TOKEN_TTL_SECONDS = 600;

export async function mintJoinToken(
  config: LiveKitConfig,
  input: { identity: string; room: string; grant: RoomGrant; ttlSeconds?: number },
): Promise<string> {
  const ttl = input.ttlSeconds ?? MAX_TOKEN_TTL_SECONDS;
  if (!Number.isInteger(ttl) || ttl <= 0 || ttl > MAX_TOKEN_TTL_SECONDS) {
    throw new RangeError(`ttlSeconds must be an integer between 1 and ${MAX_TOKEN_TTL_SECONDS}`);
  }
  if (!input.identity || input.identity.length > 128) throw new RangeError("identity must be 1-128 chars");

  const token = new AccessToken(config.apiKey, config.apiSecret, { identity: input.identity, ttl });
  token.addGrant({
    roomJoin: true,
    room: input.room,
    canPublish: input.grant.canPublish,
    canSubscribe: input.grant.canSubscribe,
    canPublishData: input.grant.canPublishData,
    roomAdmin: input.grant.roomAdmin,
    roomList: false,
    roomRecord: false,
  });
  return token.toJwt();
}
