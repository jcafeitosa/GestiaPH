---
title: ADR-016 — Agent Connectivity (MCP 2025-06-18 + A2A)
status: accepted
supersedes_portions: ADR-015 § endpoints
locale: pt-BR
---

# ADR-016: Camada de conectividade para agentes externos

## Contexto

Clientes e hosts (OpenBot, Claude Desktop, OpenAI Agents, Cursor, CopilotKit) convergem para **Model Context Protocol (MCP)** com **Streamable HTTP** (`2025-06-18`), autorização **OAuth 2.1** e metadados **RFC 9728 / RFC 8414**. O **Google A2A** (Agent2Agent) complementa com **Agent Card** para descoberta de capacidades — sem substituir MCP como transporte de tools.

GestiaPH **não** embute hosts; expõe **API canónica** em `apps/api` alinhada a padrões web modernos (segurança de origem, `WWW-Authenticate`, versão de protocolo explícita).

## Decisión

| Superfície | URL | Consumidores |
| --- | --- | --- |
| **MCP Streamable HTTP** | `POST|GET /v1/agents/mcp` | Qualquer cliente MCP |
| **Alias OpenBot** | `/v1/integrations/openbot/mcp` | Marketplace nightly (ADR-015) |
| **Protected resource** | `GET /.well-known/oauth-protected-resource/mcp` | RFC 9728 |
| **Authorization server** | `GET /.well-known/oauth-authorization-server` | RFC 8414 |
| **CIMD client** | `GET /.well-known/gestiaph-mcp-client.json` | OpenBot `auth kind: link` |
| **A2A Agent Card** | `GET /.well-known/agent-card.json` | Orquestradores A2A |
| **REST tools** | `POST /v1/agents/tool/:toolId` | Debug / legado plugin |

### Protocolo MCP

- Versão anunciada: **`2025-06-18`** (`MCP-Protocol-Version` em respostas).
- JSON-RPC: `initialize`, `notifications/initialized`, `tools/list`, `tools/call`.
- **401** em qualquer pedido sem `Authorization: Bearer` válido, com `WWW-Authenticate` incluindo `resource_metadata`.
- Validação **`Origin`** quando presente (mitigação DNS rebinding).
- `GET` com `Accept: text/event-stream`: SSE keepalive (push futuro GAOS).

### Negócio inalterado

- Tools GA `gestiaph_*`, RLS ADR-001, header **`X-Coproperty-Id`**, writes só com confirmação ADR-008.
- OAuth real (PKCE, dynamic registration): fase E5 / Better Auth — rotas já reservadas; hoje **501**.

### Implementação

- Código: `apps/api/src/integrations/agents/*`
- Plugin catálogo: URL MCP canónica em `packages/openbot-plugin/catalog/plugin.json`.
- Documentação: `docs/engineering/integracion-openbot-plugin.md`, `stack-catalog.md`.

## Consequências

- Novos clientes devem usar **`/v1/agents/mcp`**; alias OpenBot mantido até depreciação anunciada.
- Agent Card é **descritivo**; execução de tools continua MCP + tenant scope.
- Próximo: OAuth production, `tools/call` com PAT scoped, auditoria M42.