import { requireTenantContext } from "../../tenant/guard.ts";
import {
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
} from "./constants.ts";
import { OPENBOT_TOOL_IDS, invokeOpenBotTool } from "../openbot/tools.ts";
import { toolScope } from "../openbot/tool-scopes.ts";
import {
  parseJsonRpcBody,
  parseToolsCallParams,
  type JsonRpcRequest,
} from "./json-rpc.ts";

const MCP_RESPONSE_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
  "MCP-Protocol-Version": MCP_PROTOCOL_VERSION,
};

export function buildWwwAuthenticate(apiOrigin: string): string {
  const resourceMetadata = `${apiOrigin}/.well-known/oauth-protected-resource/mcp`;
  return `Bearer realm="gestiaph-mcp", resource_metadata="${resourceMetadata}"`;
}

export function mcpUnauthorizedResponse(apiOrigin: string): Response {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      error: { code: -32001, message: "Unauthorized" },
      id: null,
    }),
    {
      status: 401,
      headers: {
        ...MCP_RESPONSE_HEADERS,
        "WWW-Authenticate": buildWwwAuthenticate(apiOrigin),
      },
    },
  );
}

function jsonRpcResult(id: JsonRpcRequest["id"], result: unknown): Response {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id, result }),
    { status: 200, headers: MCP_RESPONSE_HEADERS },
  );
}

function jsonRpcError(
  id: JsonRpcRequest["id"],
  code: number,
  message: string,
): Response {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }),
    { status: 200, headers: MCP_RESPONSE_HEADERS },
  );
}

/**
 * Discovery methods (initialize, tools/list, notifications/initialized) are public.
 * tools/call authenticates through requireTenantContext: no session means HTTP 401 with a challenge.
 */
export async function handleMcpJsonRpc(
  request: Request,
  body: JsonRpcRequest,
  apiOrigin: string,
): Promise<Response> {
  const id = body.id;
  const method = body.method;

  if (method === "initialize") {
    return jsonRpcResult(id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: { tools: {} },
      serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
    });
  }

  if (method === "notifications/initialized") {
    return new Response(null, { status: 202, headers: MCP_RESPONSE_HEADERS });
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, {
      tools: OPENBOT_TOOL_IDS.map((name) => ({
        name,
        description: `GestiaPH tool ${name}`,
        inputSchema: { type: "object", additionalProperties: true },
        // RF-177: advertise the declared scope so clients cannot mistake the draft tool
        // for a send, nor a read for a write. Enforcement stays at call time.
        annotations: {
          readOnlyHint: !(toolScope(name)?.write ?? true),
          destructiveHint: false,
          openWorldHint: false,
        },
      })),
    });
  }

  if (method === "tools/call") {
    const call = parseToolsCallParams(body.params);
    if (!call) {
      return jsonRpcError(id, -32602, "Invalid params for tools/call");
    }
    const allowed = OPENBOT_TOOL_IDS as readonly string[];
    if (!allowed.includes(call.name)) {
      return jsonRpcError(id, -32602, `Unknown tool: ${call.name}`);
    }

    const ctxOrErr = await requireTenantContext(request);
    if (ctxOrErr instanceof Response) {
      if (ctxOrErr.status === 401) return mcpUnauthorizedResponse(apiOrigin);
      const errBody: unknown = await ctxOrErr.clone().json().catch(() => ({}));
      const record: { error?: unknown; code?: unknown } =
        typeof errBody === "object" && errBody !== null
          ? (errBody as { error?: unknown; code?: unknown })
          : {};
      const message =
        typeof record.error === "string"
          ? record.error
          : typeof record.code === "string"
            ? record.code
            : "tenant_context_required";
      return jsonRpcError(
        id,
        -32002,
        `${message}; send Authorization, X-Coproperty-Id`,
      );
    }
    const result = await invokeOpenBotTool(call.name, call.arguments, ctxOrErr);
    if (!result.ok) {
      // Tool failures use the same `{ error, message }` body as the REST tool route, inside the MCP tool result.
      // JSON-RPC error objects (jsonRpcError below) keep the JSON-RPC shape: that is the protocol, not this format.
      return jsonRpcResult(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify({ error: result.error, message: result.message }),
          },
        ],
        isError: true,
      });
    }
    return jsonRpcResult(id, {
      content: [{ type: "text", text: JSON.stringify(result.data) }],
    });
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}

export function parseMcpPostBody(raw: unknown): JsonRpcRequest | null {
  return parseJsonRpcBody(raw);
}
