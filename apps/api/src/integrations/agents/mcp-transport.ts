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

  return new Response(
    JSON.stringify({ error: "invalid_origin", message: "Origen no permitido para este endpoint MCP.", origin }),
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

/** Streamable HTTP GET: keepalive SSE until the client cancels or the request aborts. */
export function mcpGetEventStreamResponse(signal: AbortSignal): Response {
  const encoder = new TextEncoder();
  let interval: Timer | undefined;
  const stop = () => {
    clearInterval(interval);
    interval = undefined;
    signal.removeEventListener("abort", stop);
  };
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(": gestiaph mcp stream ready\n\n"));
      interval = setInterval(() => {
        controller.enqueue(encoder.encode(": keepalive\n\n"));
      }, 30_000);
      signal.addEventListener("abort", stop, { once: true });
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
