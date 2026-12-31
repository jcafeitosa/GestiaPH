import { requireTenantContext } from "../../tenant/guard.ts";
import {
  mcpClientMetadataDocument,
  protectedResourceMetadata,
  resolveApiOrigin,
} from "./well-known.ts";
import {
  handleMcpJsonRpc,
  mcpUnauthorizedResponse,
  parseMcpPostBody,
} from "./mcp-http.ts";
import { buildAgentCard } from "./agent-card.ts";
import {
  mcpGetEventStreamResponse,
  prefersEventStream,
  validateMcpOrigin,
} from "./mcp-transport.ts";
import { invokeOpenBotTool, OPENBOT_TOOL_IDS } from "../openbot/tools.ts";
import { MCP_PROTOCOL_VERSION } from "./constants.ts";

export function handleProtectedResourceMetadata(request: Request): Response {
  const origin = resolveApiOrigin(request);
  return Response.json(protectedResourceMetadata(origin));
}

/** No authorization server is configured; the metadata route answers like the OAuth routes. */
export function handleAuthorizationServerMetadata(_request: Request): Response {
  return handleOAuthNotReady();
}

export function handleMcpClientMetadata(request: Request): Response {
  const origin = resolveApiOrigin(request);
  return Response.json(mcpClientMetadataDocument(origin));
}

export function handleAgentCard(request: Request): Response {
  const origin = resolveApiOrigin(request);
  return Response.json(buildAgentCard(origin), {
    headers: {
      "Cache-Control": "public, max-age=300",
    },
  });
}

export async function handleMcpPost(request: Request): Promise<Response> {
  const origin = resolveApiOrigin(request);
  const originErr = validateMcpOrigin(request, origin);
  if (originErr) return originErr;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json", message: "El cuerpo de la solicitud no es JSON válido." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rpc = parseMcpPostBody(body);
  if (!rpc) {
    return new Response(JSON.stringify({ error: "invalid_jsonrpc", message: "La solicitud no es un mensaje JSON-RPC válido." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  return handleMcpJsonRpc(request, rpc, origin);
}

/** GET (SSE or discovery hint) requires a valid tenant session; no session means 401 with challenge. */
/** The slice of the Bun server the SSE branch needs. Elysia passes the live server in the route context. */
export type IdleTimeoutServer = { timeout(request: Request, seconds: number): void };

export async function handleMcpGet(request: Request, server?: IdleTimeoutServer | null): Promise<Response> {
  const origin = resolveApiOrigin(request);
  const originErr = validateMcpOrigin(request, origin);
  if (originErr) return originErr;

  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) {
    if (ctxOrErr.status === 401) return mcpUnauthorizedResponse(origin);
    return ctxOrErr;
  }

  if (prefersEventStream(request)) {
    // RF-177: per-user SSE ceiling. Overflow answers 429 in the JSON-RPC error shape.
    const sse = mcpGetEventStreamResponse(request.signal, { userId: ctxOrErr.userId });
    if (sse === null) {
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32003, message: "Too many MCP streams for this user" },
          id: null,
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "MCP-Protocol-Version": MCP_PROTOCOL_VERSION,
            "Retry-After": "30",
          },
        },
      );
    }
    // B-33: the stream is idle between events by design, so Bun's idle timer must not close it. timeout(request, 0)
    // turns the timer off for this request only; the stream's own cap (MCP_SSE_MAX_DURATION_MS) still bounds it.
    server?.timeout(request, 0);
    return sse;
  }

  return new Response(
    JSON.stringify({
      transport: "streamable-http",
      hint: "POST JSON-RPC; GET with Accept: text/event-stream for SSE",
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    },
  );
}

/** Tool-route error body: the common `{ error, message }` format plus a request id for support. */
function toolError(error: string, message: string, status: number): Response {
  return Response.json({ error, message, request_id: crypto.randomUUID() }, { status });
}
/** Map an error name to the appropriate HTTP status code.
 *  not_implemented → 501
 *  forbidden_role → 403
 *  not_found → 404
 *  everything else → 422
 */
export function toolErrorStatus(error: string, message: string): Response {
  let status: number;
  switch (error) {
    case "not_implemented":
      status = 501;
      break;
    case "forbidden_role":
      status = 403;
      break;
    case "not_found":
      status = 404;
      break;
    default:
      status = 422;
  }
  return Response.json({ error, message, request_id: crypto.randomUUID() }, { status });
}

export async function handleToolInvoke(
  request: Request,
  toolId: string,
): Promise<Response> {
  const originErr = validateMcpOrigin(request, resolveApiOrigin(request));
  if (originErr) return originErr;
  const toolAllowlist = OPENBOT_TOOL_IDS as readonly string[];
  if (!toolAllowlist.includes(toolId)) {
    return toolError("unknown_tool", "Herramienta desconocida.", 404);
  }

  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const result = await invokeOpenBotTool(toolId, body, ctxOrErr);
  if (!result.ok) {
    return toolErrorStatus(result.error, result.message);
  }
  return Response.json(result.data);
}

export function handleOAuthNotReady(): Response {
  return Response.json(
    {
      error: "oauth_not_configured",
      message: "Autenticación OAuth no disponible.",
    },
    { status: 501 },
  );
}
