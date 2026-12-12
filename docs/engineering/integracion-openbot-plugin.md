---
title: Integración OpenBot — plugin oficial GestiaPH
status: accepted
locale_engineering: en
locale_producto: es-CO
adr: ADR-015, ADR-016
package: packages/openbot-plugin
---

# OpenBot plugin — engineering guide

GestiaPH **does not ship OpenBot**. We ship a **plugin** that OpenBot (primary: [nightly-labs/openbot](https://github.com/nightly-labs/openbot)) loads from Marketplace or sideload.

**Official upstream synthesis:** [openbot-doc-oficial-resumo.md](openbot-doc-oficial-resumo.md)  
**E5 plan:** [plano-integracao-openbot-plugin-e5.md](../archive/2026-12/programa/plano-integracao-openbot-plugin-e5.md)

## Monorepo layout (E5 in progress)

```
packages/openbot-plugin/
  package.json          # @gestiaph/openbot-plugin
  openbot.manifest.json # host metadata (see below)
  src/
    auth.ts             # OAuth + token refresh
    tools/              # Zod schemas + HTTP client → apps/api
    mcp.ts              # MCP server entry (stdio or HTTP per host)
  README.md
apps/api/src/routes/integrations/openbot/
  oauth.ts
  pat.ts
  audit.ts
```

## Marketplace catalog (upstream shape)

Canonical copy for PR to nightly: [`packages/openbot-plugin/catalog/plugin.json`](../../packages/openbot-plugin/catalog/plugin.json)  
Skill bundle: [`packages/openbot-plugin/skills/gestiaph-ph/SKILL.md`](../../packages/openbot-plugin/skills/gestiaph-ph/SKILL.md)

Upstream build: `bun run marketplace:build:plugins -- --check` (in OpenBot repo).  
Slug: **`gestiaph`** · Deep link: `openbot://plugins/gestiaph` · Share: `https://openbot.run/plugins/gestiaph`

Listing copy and disclaimers: Legal gate **G-OPENBOT-PLUGIN**.

## API preparation (`apps/api`) — canonical agent connectivity (ADR-016)

| Endpoint | Purpose |
| --- | --- |
| `POST\|GET /v1/agents/mcp` | **MCP Streamable HTTP** (`2025-06-18`): `initialize`, `tools/list`, `tools/call` |
| `GET /.well-known/oauth-protected-resource/mcp` | RFC 9728 resource metadata |
| `GET /.well-known/oauth-authorization-server` | RFC 8414 (issuer = API origin) |
| `GET /.well-known/gestiaph-mcp-client.json` | CIMD / dynamic client (OpenBot loopback) |
| `GET /.well-known/agent-card.json` | Google **A2A** Agent Card (discovery; tools via MCP) |
| `POST /v1/agents/oauth/*` | OAuth code/PKCE (501 until Better Auth) |
| `POST /v1/agents/tool/:toolId` | REST tool invoke (dev auth + `X-Coproperty-Id`) |

**Legacy alias (marketplace):** `/v1/integrations/openbot/mcp`, `/v1/integrations/openbot/tool/:toolId` — same handlers.

| Planned (E5) | Purpose |
| --- | --- |
| `POST /v1/agents/pat` | Issue/revoke PAT (`integration:agents`) |
| `GET /v1/agents/scopes` | Coproperties user may bind |

All tool traffic must pass **same RLS middleware** as web (ADR-001).

## Tool contract

- Input/output: JSON Schema generated from `packages/contracts` Zod.
- Errors: `{ "error", "message", "request_id" }` (`error` is a snake_case code, `message` is es-CO; `request_id` is added by the tool route). MCP JSON-RPC errors keep the JSON-RPC shape.
- Rate limits: per `tenant_id` + plan (CFO).

## User journey (es-CO)

1. Admin installs **GestiaPH** from OpenBot Marketplace (or `openbot://` install link).
2. OAuth «Conectar cuenta GestiaPH» → select active copropiedad.
3. Agent template «Asistente PH» gains tools `gestiaph_*`.
4. Portal heavy flows: tool `gestiaph_open_portal_pin` opens allowlisted URL in OpenBot browser panel.

## Security checklist (G-OPENBOT-PLUGIN)

- [ ] PAT never logged; store in host secret store only
- [ ] Revoke on password reset / tenant offboard
- [ ] No shell/filesystem tools in plugin package
- [ ] Pen test: cross-`coproperty_id` denied
- [ ] Legal: not affiliated with OpenBot trademark; «integración oficial»

## Implementation status (2026-12-08)

| Piece | Status |
| --- | --- |
| `plugin.json` + SKILL.md in repo | Done |
| MCP `2025-06-18` + RFC 9728 `WWW-Authenticate` + `tools/call` | Done (`integrations/agents/`) |
| A2A `/.well-known/agent-card.json` | Done |
| `POST /v1/agents/tool/:toolId` (+ OpenBot alias) | Done (dev auth + stubs) |
| OAuth authorize/token | 501 until Better Auth extension |
| stdio `@gestiaph/openbot-plugin` | Done (`bun run mcp` in package) |

## Spike S-OPENBOT-1 (before GA plugin)

| Step | Done when |
| --- | --- |
| Hello-world tool `list_coproperties` against staging API | 200 + RLS (dev fixtures) |
| nightly sideload stdio + `plugin.json` | Manual OpenBot install |
| `bun run test:mcp-catalog` against staging HTTPS | After OAuth live |

## CopilotKit/OpenBot (secondary)

If host is CopilotKit OpenBot: point **MCP by URL** to `https://api.gestiaph.co/v1/agents/mcp` ([upstream doc pattern](https://github.com/CopilotKit/OpenBot/blob/main/docs/plugins/mcp-by-url.md)) — one server, OpenBot + Claude + OpenAI manifests.

**Modern web / security:** validate `Origin` on browser MCP calls; never expose PAT in URLs; follow [MCP Authorization](https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization) + OAuth protected resource discovery.

## References

- [ADR-015](../architecture/adr/ADR-015-integracao-openbot-plugin.md)
- [modulo-agent-os-plataforma.md](../product/modulo-agent-os-plataforma.md)
- [modulo-cliente-escritorio.md](../product/modulo-cliente-escritorio.md)