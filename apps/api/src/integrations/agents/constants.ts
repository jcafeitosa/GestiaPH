/** MCP protocol version (Streamable HTTP transport, 2025-06-18). */
export const MCP_PROTOCOL_VERSION = "2025-06-18";

/** Canonical Streamable HTTP MCP endpoint (OpenAI, Claude, OpenBot, others). */
export const AGENTS_MCP_PATH = "/v1/agents/mcp";

/** Legacy alias — ADR-015 OpenBot marketplace URL. */
export const OPENBOT_MCP_PATH = "/v1/integrations/openbot/mcp";

export const AGENTS_OAUTH_BASE = "/v1/agents/oauth";

export const OPENBOT_OAUTH_BASE = "/v1/integrations/openbot/oauth";

export const MCP_SERVER_NAME = "gestiaph-mcp";

export const MCP_SERVER_VERSION = "0.2.0";