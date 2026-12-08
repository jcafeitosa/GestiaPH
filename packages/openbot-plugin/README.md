# @gestiaph/openbot-plugin

Official OpenBot extension for GestiaPH (Colombia PH SaaS).

**Status:** E5 alpha — catalog + stdio MCP + API tool proxy.

## Artifacts

| Path | Purpose |
| --- | --- |
| `catalog/plugin.json` | Upstream marketplace PR template (`slug: gestiaph`) |
| `skills/gestiaph-ph/SKILL.md` | Agent Skills bundle (es-CO) |
| `src/mcp-stdio.ts` | Dev: `GESTIAPH_PAT=… GESTIAPH_API_URL=… bun run mcp` |

Docs: [integracion-openbot-plugin.md](../../docs/engineering/integracion-openbot-plugin.md) · [resumo doc oficial](../../docs/engineering/openbot-doc-oficial-resumo.md)

## Not in scope

- OpenBot fork or embedded runtime
- Business data store (PostgreSQL remains in API)