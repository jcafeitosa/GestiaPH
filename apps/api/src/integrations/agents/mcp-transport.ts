import { env } from "../../env.ts";
import { MCP_PROTOCOL_VERSION } from "./constants.ts";

/** DNS rebinding guard for browser-originated MCP requests (2025-06-18). `Origin: null` is never allowed. */
export function validateMcpOrigin(
  request: Request,
  apiOrigin: string,
): Response | null {
  const origin = request.headers.get("origin")?.trim();
  if (!origin) return null;

  const allowed = new Set<string>([apiOrigin, env.BETTER_AUTH_URL.replace(/\/$/, "")]);
  if (allowed.has(origin)) return null;

  // RF-177: never reflect the caller's Origin in the error body.
  return new Response(
    JSON.stringify({ error: "invalid_origin", message: "Origen no permitido para este endpoint MCP." }),
    {
      status: 403,
      headers: {
        "Content-Type": "application/json",
        "MCP-Protocol-Version": MCP_PROTOCOL_VERSION,
      },
    },
  );
}

export function prefersEventStream(request: Request): boolean {
  const accept = request.headers.get("accept")?.toLowerCase() ?? "";
  return accept.includes("text/event-stream");
}

/**
 * RF-177: SSE ceiling. At most this many concurrent MCP/event streams per user per API
 * instance, and every stream closes itself after the maximum lifetime. The registry is
 * in-process (one API instance); the edge adds the global connection budget.
 */
export const MCP_SSE_MAX_CONCURRENT_PER_USER = 3;
export const MCP_SSE_MAX_DURATION_MS = 30 * 60_000;
const SSE_KEEPALIVE_MS = 30_000;

const activeSseByUser = new Map<string, number>();

/** Concurrent MCP SSE streams currently held by the user on this instance (ops visibility + tests). */
export function activeMcpSseStreams(userId: string): number {
  return activeSseByUser.get(userId) ?? 0;
}

function acquireSseSlot(userId: string): boolean {
  const current = activeMcpSseStreams(userId);
  if (current >= MCP_SSE_MAX_CONCURRENT_PER_USER) return false;
  activeSseByUser.set(userId, current + 1);
  return true;
}

function releaseSseSlot(userId: string): void {
  const current = activeMcpSseStreams(userId);
  if (current <= 1) activeSseByUser.delete(userId);
  else activeSseByUser.set(userId, current - 1);
}

export type McpSseOptions = {
  /** When set, the stream counts against the user's ceiling. Null on overflow. */
  userId?: string;
  maxDurationMs?: number;
  keepaliveMs?: number;
};

/**
 * Streamable HTTP GET: keepalive SSE until the client cancels, the request aborts, or the
 * maximum lifetime expires. Returns null when the user already holds the stream ceiling.
 */
export function mcpGetEventStreamResponse(
  signal: AbortSignal,
  opts: McpSseOptions = {},
): Response | null {
  const userId = opts.userId;
  if (userId !== undefined && !acquireSseSlot(userId)) return null;

  const encoder = new TextEncoder();
  const keepaliveMs = opts.keepaliveMs ?? SSE_KEEPALIVE_MS;
  const maxDurationMs = opts.maxDurationMs ?? MCP_SSE_MAX_DURATION_MS;
  let interval: Timer | undefined;
  let deadline: Timer | undefined;
  let released = false;
  const stop = () => {
    if (interval !== undefined) clearInterval(interval);
    interval = undefined;
    if (deadline !== undefined) clearTimeout(deadline);
    deadline = undefined;
    signal.removeEventListener("abort", stop);
    if (userId !== undefined && !released) {
      released = true;
      releaseSseSlot(userId);
    }
  };
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const close = () => {
        stop();
        try {
          controller.close();
        } catch {
          // Already closed by the consumer; the slot is released either way.
        }
      };
      // A signal that already aborted never fires its listener: close now so the slot is freed.
      if (signal.aborted) {
        close();
        return;
      }
      controller.enqueue(encoder.encode(": gestiaph mcp stream ready\n\n"));
      interval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          close();
        }
      }, keepaliveMs);
      deadline = setTimeout(close, maxDurationMs);
      signal.addEventListener("abort", close, { once: true });
    },
    cancel() {
      stop();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "MCP-Protocol-Version": MCP_PROTOCOL_VERSION,
    },
  });
}
