import { env } from "../../env.ts";
import { AGENTS_MCP_PATH } from "./constants.ts";

// Metadata must not be derived from the request Host header in production (spoofable).
if (env.NODE_ENV === "production" && !env.API_PUBLIC_URL.trim()) {
  throw new Error("API_PUBLIC_URL is required when NODE_ENV=production");
}

/**
 * RFC 9728 protected resource metadata. No authorization server is advertised:
 * OAuth is not configured yet (see handleOAuthNotReady).
 */
export function protectedResourceMetadata(apiOrigin: string) {
  return {
    resource: `${apiOrigin}${AGENTS_MCP_PATH}`,
    bearer_methods_supported: ["header"],
    scopes_supported: ["mcp:tools"],
  };
}

/** CIMD / dynamic client metadata document (OpenBot loopback). */
export function mcpClientMetadataDocument(apiOrigin: string) {
  return {
    client_id: `${apiOrigin}/.well-known/gestiaph-mcp-client.json`,
    client_name: "GestiaPH MCP (OpenBot / Claude / OpenAI)",
    redirect_uris: ["http://127.0.0.1:28417/mcp-auth"],
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
  };
}

export function resolveApiOrigin(request: Request): string {
  const fromEnv = env.API_PUBLIC_URL.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}
