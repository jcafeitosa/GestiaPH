// LiveKit server connection (ADR-028). Keys come from the environment only; never from a file in the repo.
import { env as runtimeEnv } from "../env.ts";

export type LiveKitConfig = {
  /** Public URL the browser connects to (ws/wss). Returned to clients with the token. */
  url: string;
  /**
   * URL the API uses for server-side calls (RoomService, Egress). Inside a container, the public URL can point at the
   * container itself (localhost), so local stacks set LIVEKIT_SERVER_URL to the in-network host. Defaults to `url`.
   */
  serverUrl: string;
  apiKey: string;
  apiSecret: string;
};

export type LiveKitEnvSource = Partial<
  Record<"LIVEKIT_URL" | "LIVEKIT_SERVER_URL" | "LIVEKIT_API_KEY" | "LIVEKIT_API_SECRET", string | undefined>
>;

/**
 * Returns null when LiveKit is not configured (the token endpoint then answers 503).
 * With any of the three set, all three are mandatory and the URL must be wss:// or ws:// (ws only in development).
 */
export function loadLiveKitConfig(source: LiveKitEnvSource = runtimeEnv.LIVEKIT): LiveKitConfig | null {
  const url = source.LIVEKIT_URL?.trim();
  const apiKey = source.LIVEKIT_API_KEY?.trim();
  const apiSecret = source.LIVEKIT_API_SECRET?.trim();
  if (!url && !apiKey && !apiSecret) return null;
  if (!url || !apiKey || !apiSecret) {
    throw new Error("LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET must be set together");
  }
  if (!/^(wss|ws):\/\//.test(url)) throw new Error("LIVEKIT_URL must start with wss:// (or ws:// in development)");
  if (url.startsWith("ws://") && runtimeEnv.NODE_ENV === "production") {
    throw new Error("LIVEKIT_URL must use wss:// in production");
  }
  const serverUrl = source.LIVEKIT_SERVER_URL?.trim() || url;
  if (!/^(wss|ws|https|http):\/\//.test(serverUrl)) {
    throw new Error("LIVEKIT_SERVER_URL must start with ws://, wss://, http:// or https://");
  }
  return { url, serverUrl, apiKey, apiSecret };
}

/**
 * Every call from the API to the LiveKit server runs inside a request transaction (runInRequestTx), so a hung call would
 * hold a pool connection. Keep it short: the SDK takes seconds. Never raise it without moving the call out of the tx.
 */
export const LIVEKIT_REQUEST_TIMEOUT_SECONDS = 5;
export const LIVEKIT_CLIENT_OPTIONS = { requestTimeout: LIVEKIT_REQUEST_TIMEOUT_SECONDS } as const;
