---
title: OpenBot (nightly) — síntese documentação oficial p/ plugin GestiaPH
status: accepted
last_read_upstream: 2026-12-08
upstream_repo: https://github.com/nightly-labs/openbot
locale: pt-BR
---

# Síntese — docs oficiais nightly-labs/openbot

Fontes lidas no upstream `main` (2026-12-08): `docs/plugin-distribution.md`, `docs/architecture/integrations.md` (§ Add an application), `docs/architecture/skills-and-plugins.md`, `docs/architecture/providers.md` (MCP/tools).

## 1. O que é um «plugin» no OpenBot

| Peça | Onde vive | Escopo |
| --- | --- | --- |
| **App** | MCP server (`projection_mcp_servers`) | **Host-global** (uma instalação por máquina/host) |
| **Skills** | Pastas Agent Skills + `SKILL.md` | **Por agente** (instaladas no agent do chat aberto, senão no primeiro) |
| **Listing** | `plugin.json` no catálogo | Nome, ícone, políticas, prompts exemplo |

Instalar ≠ deep link: `openbot://plugins/<slug>` e `https://openbot.run/plugins/<slug>` **só abrem** a página; o utilizador confirma **Install** e escolhe agent (quando aplicável).

## 2. Como entrar no Marketplace

Upstream espera PR no repo OpenBot:

```
marketplace/plugin-catalog/plugins/<slug>/plugin.json
catalog.json   # order + featured
```

Build upstream: `bun run marketplace:build:plugins -- --check`  
Smoke HTTP: `bun run test:mcp-catalog` (rede, manual).

**GestiaPH:** manter cópia canónica em [`packages/openbot-plugin/catalog/plugin.json`](../../packages/openbot-plugin/catalog/plugin.json) e abrir PR upstream quando G-OPENBOT-PLUGIN fechar Legal.

## 3. `plugin.json` — servidor MCP

Cada app em `apps[]`:

| `server.transport` | Uso GestiaPH |
| --- | --- |
| `http` | **Produção** — `https://api.<tenant>/v1/agents/mcp` (alias `/v1/integrations/openbot/mcp`) · ADR-016 |
| `stdio` | **Dev** — `bun run @gestiaph/openbot-plugin` |

| `auth.kind` | GestiaPH |
| --- | --- |
| `link` | **OAuth MCP** (OpenBot `McpOAuth`, PKCE, loopback `127.0.0.1:28417/mcp-auth`) |
| `key` | PAT em header (labs / CI apenas) |
| `local` | Não usar GA |

Requisitos smoke `link` (oficial):

- `initialize` sem credencial → **401** + challenge `Bearer`
- Protected-resource metadata → authorization server
- Authorization server: `registration_endpoint` **ou** `client_id_metadata_document_supported` + PKCE **S256**

OpenBot CIMD: `https://openbot.run/oauth/mcp-client.json` — GestiaPH deve aceitar cliente dinâmico ou publicar metadata document (decisão Legal/CTO em E5).

## 4. Skills (Agent Skills)

Spec: [agentskills.io](https://agentskills.io/specification) — `SKILL.md` com frontmatter `name`, `description`.

OpenBot instala skills no workspace do agent (`.agents/skills/<slug>` + espelho `.claude/skills`).  
GestiaPH fornece skill **`gestiaph-ph`** no bundle do plugin (texto es-CO no corpo).

MCP **não** usa pastas — SQLite `projection_mcp_servers` é truth no host; OpenBot não escreve `.mcp.json` nos providers CLI.

## 5. Fluxo Install (oficial)

1. Validar `plugin.json` / hash  
2. `mcpConfigErrors` — nome reservado  
3. `installVersion` skills no agent  
4. `saveMcpServer` (disabled se faltar credencial)  
5. Receipt `plugin-installs.json`  
6. Utilizador completa OAuth/connect no formulário MCP  

**Installed** = registo MCP **e** skills no lock do agent.

## 6. Implicações GestiaPH (decisões)

| Tema | Decisión |
| --- | --- |
| Dados PH | Só via `apps/api` + RLS; MCP não acede disco do host |
| OAuth | Better Auth + rotas MCP discovery ([integracion-openbot-plugin.md](integracion-openbot-plugin.md)) |
| Tools | Mesmo registry que GAOS M42 (`gestiaph_*`) |
| LLM | Escolha do utilizador no OpenBot; GestiaPH não impõe provider |
| Catálogo | Slug proposto: `gestiaph` |

## 7. CopilotKit/OpenBot (P2)

Secundário: mesmo MCP HTTP + doc `plugins/mcp-by-url.md` — uma implementação, dois hosts.

## Referencias oficiais (paths no upstream)

- `docs/plugin-distribution.md`
- `docs/architecture/integrations.md` — «Add an application»
- `docs/architecture/skills-and-plugins.md`
- `marketplace/plugin-catalog/README.md`
- `scripts/build-plugin-catalog.ts`