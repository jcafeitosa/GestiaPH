import { requireTenantContext } from "../../tenant/guard.ts";
import {
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
} from "./constants.ts";
import { OPENBOT_TOOL_IDS, invokeOpenBotTool } from "../openbot/tools.ts";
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

export async function handleMcpJsonRpc(
  request: Request,
  body: JsonRpcRequest,
  authorized: boolean,
  apiOrigin: string,
): Promise<Response> {
  if (!authorized) return mcpUnauthorizedResponse(apiOrigin);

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
      const errBody = await ctxOrErr.clone().json().catch(() => ({}));
      const message =
        typeof errBody === "object" &&
        errBody !== null &&
        "code" in errBody &&
        typeof errBody.code === "string"
          ? errBody.code
          : "tenant_context_required";
      return jsonRpcError(
        id,
        -32002,
        `${message}; send Authorization, X-Coproperty-Id`,
      );
    }

    const result = await invokeOpenBotTool(call.name, call.arguments, ctxOrErr);
    if (!result.ok) {
      return jsonRpcResult(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              error: result.code,
              message_es_co: result.message_es_co,
            }),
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

/** @deprecated Use handleMcpJsonRpc with Request — kept for narrow unit tests. */
export async function handleMcpJsonRpcSimple(
  body: Pick<JsonRpcRequest, "method" | "id">,
  authorized: boolean,
  apiOrigin: string,
): Promise<Response> {
  return handleMcpJsonRpc(
    new Request("http://local.test/mcp"),
    {
      jsonrpc: "2.0",
      id: body.id ?? null,
      method: body.method,
      params: {},
    },
    authorized,
    apiOrigin,
  );
}

export function parseMcpPostBody(raw: unknown): JsonRpcRequest | null {
  return parseJsonRpcBody(raw);
}