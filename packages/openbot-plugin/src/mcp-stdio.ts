#!/usr/bin/env bun
/**
 * Stdio MCP server for local OpenBot plugin (dev / sideload).
 * Env: GESTIAPH_API_URL, GESTIAPH_PAT, optional GESTIAPH_COPROPERTY_ID
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { GESTIAPH_TOOL_IDS } from "./tools.ts";

const baseUrl = process.env.GESTIAPH_API_URL ?? "http://127.0.0.1:3000";
const pat = process.env.GESTIAPH_PAT;
const copropertyId = process.env.GESTIAPH_COPROPERTY_ID;

const server = new McpServer({ name: "gestiaph", version: "0.1.0" });

function requirePat(): string {
  if (!pat?.trim()) throw new Error("Set GESTIAPH_PAT for MCP stdio server");
  return pat.trim();
}

async function callApiTool(toolId: string, args: Record<string, unknown>) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${requirePat()}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (copropertyId) headers["X-Coproperty-Id"] = copropertyId;
  const res = await fetch(
    `${baseUrl.replace(/\/$/, "")}/v1/integrations/openbot/tool/${toolId}`,
    { method: "POST", headers, body: JSON.stringify(args) },
  );
  const text = await res.text();
  return res.ok ? text : `Tool error ${res.status}: ${text.slice(0, 500)}`;
}

server.tool(
  "gestiaph_list_coproperties",
  "List copropiedades the authenticated user can access.",
  {},
  async () => ({
    content: [{ type: "text" as const, text: await callApiTool("gestiaph_list_coproperties", {}) }],
  }),
);

server.tool(
  "gestiaph_list_pqrs_open",
  "List open PQRS for active copropiedad.",
  { limit: z.number().int().min(1).max(50).optional() },
  async ({ limit }) => ({
    content: [
      {
        type: "text" as const,
        text: await callApiTool("gestiaph_list_pqrs_open", { limit }),
      },
    ],
  }),
);

server.tool(
  "gestiaph_portfolio_summary",
  "Portfolio delinquency summary.",
  {},
  async () => ({
    content: [
      { type: "text" as const, text: await callApiTool("gestiaph_portfolio_summary", {}) },
    ],
  }),
);

server.tool(
  "gestiaph_draft_pqrs_reply",
  "Draft PQRS reply (confirm in portal).",
  { pqrs_id: z.string().uuid(), intent: z.string().min(1).max(2000) },
  async (args) => ({
    content: [{ type: "text" as const, text: await callApiTool("gestiaph_draft_pqrs_reply", args) }],
  }),
);

server.tool(
  "gestiaph_open_portal_pin",
  "Allowlisted portal URL for browser panel.",
  { module: z.enum(["pqrs", "cartera", "dashboard", "settings"]) },
  async ({ module }) => ({
    content: [
      {
        type: "text" as const,
        text: await callApiTool("gestiaph_open_portal_pin", { module }),
      },
    ],
  }),
);

// Silence unused import warning for const array used in docs parity
void GESTIAPH_TOOL_IDS;

const transport = new StdioServerTransport();
await server.connect(transport);