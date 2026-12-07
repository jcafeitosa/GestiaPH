# AGENTS.md — MyCondo

## Gate obrigatório (início de sessão)

1. **OpenKnowledge:** se existir `brain/index.md`, leia antes de trabalho técnico. Se não existir: `npm run brain:bootstrap`.
2. **Graphify:** antes de exploração em massa no código, `npm run graphify:check` (ou `graphify:index` se o índice estiver desatualizado).
3. **Documentação versionada:** [docs/index.md](docs/index.md).

Não commitar `brain/`, `.graphify/out/`, `.env` nem segredos.

## Produto (resumo)

SaaS multi-tenant para condomínios inteligentes: API em `apps/api`, portal em `apps/web`, dados em PostgreSQL, cache/filas em Redis, telemetria IoT via MQTT (`compose.yaml`).

## Ferramentas

| Ferramenta | Uso |
| --- | --- |
| **OpenKnowledge** | Specs, ADRs, pesquisa em `brain/` (MCP `open-knowledge`, `.mcp.json`) |
| **Graphify** | Grafo AST do repositório; ver [docs/graphify/README.md](docs/graphify/README.md) |
| **Docker Compose** | Stack local e base para deploy conteinerizado |

Prioridade de exploração: Graphify → `docs/` + `brain/` → busca direta em arquivos.

## Comandos úteis

```bash
npm run graphify:check
npm run brain:bootstrap
npm run verify
docker compose up -d --build
```

## Referências

- [docs/sop/openknowledge-graphify.md](docs/sop/openknowledge-graphify.md)
- [docs/ops/versioning-and-updates.md](docs/ops/versioning-and-updates.md)