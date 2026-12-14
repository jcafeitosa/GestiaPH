import { z } from "zod";

// Agents, OpenBot, Wompi payments, well-known metadata, and the public vendor bid. Shapes mirror the handlers
// under apps/api/src. RADIUS authorize lives in directorio.ts (wifi).

/** Tool ids from apps/api/src/integrations/openbot/tools.ts (OPENBOT_TOOL_IDS). */
export const OPENBOT_TOOL_IDS = [
  "gestiaph_list_coproperties",
  "gestiaph_list_pqrs_open",
  "gestiaph_portfolio_summary",
  "gestiaph_draft_pqrs_reply",
  "gestiaph_open_portal_pin",
] as const;

/** Portal modules accepted by gestiaph_open_portal_pin. */
export const PORTAL_MODULES = ["pqrs", "cartera", "dashboard", "settings"] as const;

export const oauthNotConfiguredSchema = z.object({
  error: z.literal("oauth_not_configured"),
  message: z.string(),
});

/** Agents and OpenBot OAuth stubs (POST .../oauth/*) and GET /.well-known/oauth-authorization-server. Always 501. */
export const oauthNotReadySchema = oauthNotConfiguredSchema;

// ---------------------------------------------------------------------------------------------
// Well-known metadata and agent card (public)
// ---------------------------------------------------------------------------------------------

/** RFC 9728 protected resource metadata for /v1/agents/mcp. No authorization server is advertised. */
export const protectedResourceMetadataSchema = z.object({
  resource: z.string(),
  bearer_methods_supported: z.array(z.literal("header")),
  scopes_supported: z.array(z.literal("mcp:tools")),
});

/** MCP client metadata document (OpenBot loopback redirect). */
export const mcpClientMetadataSchema = z.object({
  client_id: z.string(),
  client_name: z.string(),
  redirect_uris: z.array(z.string()),
  grant_types: z.array(z.enum(["authorization_code", "refresh_token"])),
  response_types: z.array(z.literal("code")),
  token_endpoint_auth_method: z.literal("none"),
});

/** Google A2A agent card (GET /.well-known/agent-card.json). MCP is the tool transport. */
export const agentCardSchema = z.object({
  name: z.string(),
  description: z.string(),
  supported_interfaces: z.array(
    z.object({
      url: z.string(),
      protocol_binding: z.literal("MCP_STREAMABLE_HTTP"),
      protocol_version: z.string(),
    }),
  ),
  provider: z.object({ organization: z.string(), url: z.string() }),
  version: z.string(),
  documentation_url: z.string(),
  capabilities: z.object({
    streaming: z.boolean(),
    push_notifications: z.boolean(),
    extended_agent_card: z.boolean(),
    extensions: z.array(z.object({ name: z.literal("modelcontextprotocol"), uri: z.string() })),
  }),
  default_input_modes: z.array(z.string()),
  default_output_modes: z.array(z.string()),
  skills: z.array(
    z.object({
      id: z.enum(OPENBOT_TOOL_IDS),
      name: z.string(),
      description: z.string(),
      status: z.enum(["available", "not_implemented"]),
      tags: z.array(z.string()),
      input_modes: z.array(z.string()),
      output_modes: z.array(z.string()),
    }),
  ),
});

// ---------------------------------------------------------------------------------------------
// MCP streamable HTTP (POST and GET, /v1/agents/mcp and /v1/integrations/openbot/mcp)
// ---------------------------------------------------------------------------------------------

/**
 * JSON-RPC 2.0 request body. The handler requires a string `method`; `id` is read as string, number or null
 * (any other id becomes null). A notification (notifications/initialized) answers 202 with an empty body.
 */
export const mcpJsonRpcBodySchema = z.looseObject({
  jsonrpc: z.string().optional(),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string(),
  params: z.unknown().optional(),
});

const jsonRpcId = z.union([z.string(), z.number(), z.null()]);

/** JSON-RPC 2.0 response envelope; always HTTP 200 for a parsed request. */
export const mcpJsonRpcResponseSchema = z.union([
  z.object({
    jsonrpc: z.literal("2.0"),
    id: jsonRpcId,
    result: z.record(z.string(), z.unknown()),
  }),
  z.object({
    jsonrpc: z.literal("2.0"),
    id: jsonRpcId,
    error: z.object({ code: z.number().int(), message: z.string() }),
  }),
]);

/** GET /v1/agents/mcp without Accept: text/event-stream returns this discovery hint. */
export const mcpGetHintSchema = z.object({
  transport: z.literal("streamable-http"),
  hint: z.string(),
});

// ---------------------------------------------------------------------------------------------
// Tool invocation (POST /v1/agents/tool/:toolId and /v1/integrations/openbot/tool/:toolId)
// ---------------------------------------------------------------------------------------------

/**
 * Request body. Only gestiaph_open_portal_pin reads `module` (other tools ignore the body; an invalid module
 * there answers 422 invalid_module). The enum is applied to every tool id in this schema.
 */
export const toolInvokeBodySchema = z.looseObject({
  module: z.enum(PORTAL_MODULES).optional(),
});

/** gestiaph_list_coproperties returns the caller's memberships; gestiaph_open_portal_pin returns the portal URL. */
export const toolInvokeResponseSchema = z.union([
  z.array(
    z.object({
      coproperty_id: z.uuid(),
      management_company_id: z.uuid(),
      roles: z.array(z.string()),
    }),
  ),
  z.object({
    url: z.string(),
    module: z.enum(PORTAL_MODULES),
  }),
]);

// ---------------------------------------------------------------------------------------------
// Wompi payments
// ---------------------------------------------------------------------------------------------

/** GET /v1/payments/wompi/merchant-config (public). 503 when Wompi is not configured, 502 when Wompi is unreachable. */
export const wompiMerchantConfigSchema = z.object({
  environment: z.enum(["sandbox", "production"]),
  publicKey: z.string(),
  acceptance: z.object({
    acceptanceToken: z.string(),
    personalAuthToken: z.string(),
  }),
});

/**
 * POST /v1/payments/wompi/checkout-signature (tenant). The amount and currency are read from the stored payment intent,
 * never from the body: amountInCents is an optional hint, and a value that differs from the intent answers 422.
 * Invalid input answers 400 invalid_input; an intent of another coproperty answers 404 (RLS hides it).
 */
export const wompiCheckoutSignatureBodySchema = z
  .looseObject({
    reference: z.string().trim().min(1).max(120),
    currency: z.literal("COP"),
    amountInCents: z.number().int().positive().optional(),
    amount_in_cents: z.number().int().positive().optional(),
  });

export const wompiCheckoutSignatureSchema = z.object({
  reference: z.string(),
  amountInCents: z.number().int().positive(),
  currency: z.literal("COP"),
  environment: z.enum(["sandbox", "production"]),
  publicKey: z.string(),
  signature: z.string().regex(/^[0-9a-f]{64}$/),
});

/** Wompi event envelope (POST /v1/webhooks/wompi). The X-Event-Checksum header may carry the checksum instead. */
export const wompiWebhookBodySchema = z.looseObject({
  event: z.string(),
  data: z.record(z.string(), z.unknown()),
  timestamp: z.number(),
  signature: z.looseObject({
    properties: z.array(z.string()),
    checksum: z.string().optional(),
  }),
  environment: z.string().optional(),
});

/** 200 after the event is stored. duplicate is true when the D-5 dedupe key was already stored. */
export const wompiWebhookResponseSchema = z.object({
  received: z.literal(true),
  duplicate: z.boolean(),
  event: z.string(),
  status: z.string().nullable(),
  dedupeKey: z.string().optional(),
});

// ---------------------------------------------------------------------------------------------
// Remaining inventory-gap routes
// ---------------------------------------------------------------------------------------------

/**
 * GET /v1/public/vendor-bids/:token. No open bid is served yet: the only reachable answers are 404 bid_not_found,
 * 410 bid_closed (dev fixture closed in 2026-01) and 501 not_implemented.
 */
export const vendorBidResponseSchema = z.object({
  error: z.enum(["bid_not_found", "bid_closed", "not_implemented"]),
  message: z.string(),
});
