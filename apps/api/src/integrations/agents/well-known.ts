import { env } from "../../env.ts";
import { AGENTS_MCP_PATH, AGENTS_OAUTH_BASE } from "./constants.ts";

/** RFC 9728 protected resource metadata for MCP authorization. */
export function protectedResourceMetadata(apiOrigin: string) {
  return {
    resource: `${apiOrigin}${AGENTS_MCP_PATH}`,
    authorization_servers: [`${apiOrigin}`],
    bearer_methods_supported: ["header"],
    resource_signing_alg_values_supported: [],
    scopes_supported: ["mcp:tools"],
  };
}

/** RFC 8414 authorization server metadata (OAuth 2.1-ready). */
export function authorizationServerMetadata(apiOrigin: string) {
  return {
    issuer: apiOrigin,
    authorization_endpoint: `${apiOrigin}${AGENTS_OAUTH_BASE}/authorize`,
    token_endpoint: `${apiOrigin}${AGENTS_OAUTH_BASE}/token`,
    registration_endpoint: `${apiOrigin}${AGENTS_OAUTH_BASE}/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    client_id_metadata_document_supported: true,
    token_endpoint_auth_methods_supported: ["none"],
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
  const fromEnv = env.API_PUBLIC_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}