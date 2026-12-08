import { env } from "../../env.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import {
  authorizationServerMetadata,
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

export function handleProtectedResourceMetadata(request: Request): Response {
  const origin = resolveApiOrigin(request);
  return Response.json(protectedResourceMetadata(origin));
}

export function handleAuthorizationServerMetadata(request: Request): Response {
  const origin = resolveApiOrigin(request);
  return Response.json(authorizationServerMetadata(origin));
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

function isAuthorizedMcp(request: Request): boolean {
  const auth = request.headers.get("authorization");
  return Boolean(auth?.startsWith("Bearer ") && auth.length > 10);
}

export async function handleMcpPost(request: Request): Promise<Response> {
  const origin = resolveApiOrigin(request);
  const originErr = validateMcpOrigin(request, origin);
  if (originErr) return originErr;

  const authorized = isAuthorizedMcp(request);
  if (!authorized) return mcpUnauthorizedResponse(origin);

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rpc = parseMcpPostBody(body);
  if (!rpc) {
    return new Response(JSON.stringify({ error: "invalid_jsonrpc" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  return handleMcpJsonRpc(request, rpc, true, origin);
}

export async function handleMcpGet(request: Request): Promise<Response> {
  const origin = resolveApiOrigin(request);
  const originErr = validateMcpOrigin(request, origin);
  if (originErr) return originErr;

  if (!isAuthorizedMcp(request)) return mcpUnauthorizedResponse(origin);

  if (prefersEventStream(request)) {
    return mcpGetEventStreamResponse();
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

export async function handleToolInvoke(
  request: Request,
  toolId: string,
): Promise<Response> {
  const toolAllowlist = OPENBOT_TOOL_IDS as readonly string[];
  if (!toolAllowlist.includes(toolId)) {
    return Response.json(
      { code: "unknown_tool", message_es_co: "Herramienta desconocida." },
      { status: 404 },
    );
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
    return Response.json(
      {
        code: result.code,
        message_es_co: result.message_es_co,
        request_id: crypto.randomUUID(),
      },
      { status: 422 },
    );
  }
  return Response.json(result.data);
}

export function handleOAuthNotReady(): Response {
  return Response.json(
    {
      error: "oauth_not_configured",
      message_es_co:
        "OAuth MCP en construcción (E5). Use autenticación de desarrollo y PAT.",
      dev_auth: env.GESTIAPH_E0_DEV_AUTH,
    },
    { status: 501 },
  );
}