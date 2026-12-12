import { describe, expect, test } from "bun:test";
import { loadLiveKitConfig } from "./config.ts";

const BASE = { LIVEKIT_URL: "wss://live.example.test", LIVEKIT_API_KEY: "key", LIVEKIT_API_SECRET: "secret" };

describe("loadLiveKitConfig", () => {
  test("returns null when LiveKit is not configured", () => {
    expect(loadLiveKitConfig({})).toBeNull();
  });

  test("server URL defaults to the public URL", () => {
    const cfg = loadLiveKitConfig(BASE);
    expect(cfg?.url).toBe("wss://live.example.test");
    expect(cfg?.serverUrl).toBe("wss://live.example.test");
  });

  test("LIVEKIT_SERVER_URL is used for server-side calls and the public URL is kept for clients", () => {
    const cfg = loadLiveKitConfig({ ...BASE, LIVEKIT_URL: "ws://localhost:7880", LIVEKIT_SERVER_URL: "http://livekit:7880" });
    expect(cfg?.url).toBe("ws://localhost:7880");
    expect(cfg?.serverUrl).toBe("http://livekit:7880");
  });

  test("blank LIVEKIT_SERVER_URL falls back to the public URL", () => {
    expect(loadLiveKitConfig({ ...BASE, LIVEKIT_SERVER_URL: "  " })?.serverUrl).toBe("wss://live.example.test");
  });

  test("rejects a server URL without a known scheme", () => {
    expect(() => loadLiveKitConfig({ ...BASE, LIVEKIT_SERVER_URL: "livekit:7880" })).toThrow(/LIVEKIT_SERVER_URL/);
  });
});
