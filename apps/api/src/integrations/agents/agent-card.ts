import {
  AGENTS_MCP_PATH,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_VERSION,
} from "./constants.ts";
import {
  OPENBOT_NOT_IMPLEMENTED_TOOL_IDS,
  OPENBOT_TOOL_IDS,
} from "../openbot/tools.ts";
import { env } from "../../env.ts";

/** Google A2A Agent Card (discovery); MCP remains the tool transport. */
export function buildAgentCard(apiOrigin: string) {
  const mcpUrl = `${apiOrigin}${AGENTS_MCP_PATH}`;
  const protectedResource = `${apiOrigin}/.well-known/oauth-protected-resource/mcp`;

  return {
    name: "GestiaPH Agent",
    description:
      "Agente de copropiedades en Colombia: PQRS y portal. Herramientas vía MCP (OAuth Bearer + X-Coproperty-Id); tools/call requiere credencial.",
    supported_interfaces: [
      {
        url: mcpUrl,
        protocol_binding: "MCP_STREAMABLE_HTTP",
        protocol_version: MCP_PROTOCOL_VERSION,
      },
    ],
    provider: {
      organization: "GestiaPH",
      url: env.PUBLIC_SITE_URL,
    },
    version: MCP_SERVER_VERSION,
    documentation_url: `${env.PUBLIC_SITE_URL}/docs/agentes`,
    capabilities: {
      streaming: false,
      push_notifications: false,
      extended_agent_card: false,
      extensions: [
        {
          name: "modelcontextprotocol",
          uri: protectedResource,
        },
      ],
    },
    default_input_modes: ["text/plain", "application/json"],
    default_output_modes: ["text/plain", "application/json"],
    security_schemes: {
      oauth2: {
        type: "oauth2",
        flows: {
          authorizationCode: {
            authorizationUrl: `${apiOrigin}/v1/agents/oauth/authorize`,
            tokenUrl: `${apiOrigin}/v1/agents/oauth/token`,
            scopes: {},
          },
        },
      },
    },
    security_requirements: [{ oauth2: [] }],
    skills: OPENBOT_TOOL_IDS.map((id) => ({
      id,
      name: id.replace(/^gestiaph_/, ""),
      description: `GestiaPH MCP tool ${id}`,
      status: OPENBOT_NOT_IMPLEMENTED_TOOL_IDS.includes(id)
        ? "not_implemented"
        : "available",
      tags: ["copropiedad", "colombia", "ph"],
      input_modes: ["application/json"],
      output_modes: ["application/json"],
    })),
  };
}
