import { env } from "../../env.ts";
import { MCP_PROTOCOL_VERSION } from "./constants.ts";

/** DNS rebinding guard for browser-originated MCP requests (2025-06-18). */
export function validateMcpOrigin(
  request: Request,
  apiOrigin: string,
): Response | null {
  const origin = request.headers.get("origin")?.trim();
  if (!origin) return null;

  const allowed = new Set<string>([apiOrigin]);
  const devAuth = env.BETTER_AUTH_URL.replace(/\/$/, "");
  allowed.add(devAuth);

  if (origin === "null" && env.GESTIAPH_E0_DEV_AUTH) {
    return null;
  }

  if (!allowed.has(origin)) {
    return new Response(
      JSON.stringify({ error: "invalid_origin", origin }),
      {
        status: 403,
        headers: {
          "Content-Type": "application/json",
          "MCP-Protocol-Version": MCP_PROTOCOL_VERSION,
        },
      },
    );
  }
  return null;
}

export function prefersEventStream(request: Request): boolean {
  const accept = request.headers.get("accept")?.toLowerCase() ?? "";
  return accept.includes("text/event-stream");
}

/** Minimal SSE session for Streamable HTTP GET (server push placeholder). */
export function mcpGetEventStreamResponse(): Response {
  let interval: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      controller.enqueue(encoder.encode(": gestiaph mcp stream ready\n\n"));
      interval = setInterval(() => {
        controller.enqueue(encoder.encode(": keepalive\n\n"));
      }, 30_000);
    },
    cancel() {
      clearInterval(interval);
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