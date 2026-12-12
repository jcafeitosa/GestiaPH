import { describe, expect, test } from "bun:test";
import { TokenVerifier } from "livekit-server-sdk";
import { loadLiveKitConfig } from "./config.ts";
import { mintJoinToken, MAX_TOKEN_TTL_SECONDS } from "./tokens.ts";

const config = { url: "wss://lk.test.invalid", serverUrl: "wss://lk.test.invalid", apiKey: "APItestkey", apiSecret: "test-secret-0123456789abcdefghijklmnop" };
const room = "gp:3f9c2a1e-6b7d-4e2a-9c1f-0a1b2c3d4e5f:intercom:9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const grant = { canPublish: true, canSubscribe: true, canPublishData: false, roomAdmin: false };

function decodePayload(jwt: string): Record<string, unknown> {
  const part = jwt.split(".")[1] ?? "";
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
}

describe("mintJoinToken", () => {
  test("a token is signed with the server secret and grants exactly the requested room", async () => {
    const jwt = await mintJoinToken(config, { identity: "user-1", room, grant });
    const claims = await new TokenVerifier(config.apiKey, config.apiSecret).verify(jwt);
    expect(claims.sub).toBe("user-1");
    expect(claims.video?.room).toBe(room);
    expect(claims.video?.roomJoin).toBe(true);
    expect(claims.video?.canPublish).toBe(true);
    expect(claims.video?.roomAdmin).toBeFalsy();
    expect(claims.video?.roomList).toBeFalsy();
    expect(claims.video?.roomRecord).toBeFalsy();
  });

  test("the token lives at most MAX_TOKEN_TTL_SECONDS", async () => {
    const jwt = await mintJoinToken(config, { identity: "user-1", room, grant });
    const payload = decodePayload(jwt);
    const start = (payload.nbf ?? payload.iat) as number;
    expect((payload.exp as number) - start).toBeLessThanOrEqual(MAX_TOKEN_TTL_SECONDS);
  });

  test("refuses a TTL above the limit or a non-integer TTL", async () => {
    await expect(mintJoinToken(config, { identity: "u", room, grant, ttlSeconds: 601 })).rejects.toThrow(RangeError);
    await expect(mintJoinToken(config, { identity: "u", room, grant, ttlSeconds: 1.5 })).rejects.toThrow(RangeError);
  });

  test("the raw secret never appears in the token", async () => {
    const jwt = await mintJoinToken(config, { identity: "user-1", room, grant });
    expect(jwt.includes(config.apiSecret)).toBe(false);
  });
});

describe("loadLiveKitConfig", () => {
  test("returns null when nothing is configured", () => {
    expect(loadLiveKitConfig({})).toBeNull();
  });

  test("refuses a partial configuration", () => {
    expect(() => loadLiveKitConfig({ LIVEKIT_URL: "wss://x.invalid" })).toThrow(/set together/);
  });

  test("refuses a non-websocket URL", () => {
    expect(() =>
      loadLiveKitConfig({ LIVEKIT_URL: "https://x.invalid", LIVEKIT_API_KEY: "k", LIVEKIT_API_SECRET: "s" }),
    ).toThrow(/wss/);
  });
});
