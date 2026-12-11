# Graphify no GestiaPH

[Indexação AST](https://github.com/Graphify-Labs/graphify) do monorepo em `.graphify/out/graph.json`.

## Setup

```bash
bun install    # postinstall → scripts/ensure-graphify.mjs
bun run graphify:doctor
bun run graphify:index
bun run graphify:check
```

O setup instala também os extras de parser SQL e Terraform do Graphify, pois ambos os tipos de arquivo existem neste monorepo.

## Consultas (CLI)

```bash
.graphify/.venv/bin/graphify query "onde está o health check da API?"
.graphify/.venv/bin/graphify path "apps/api/src/health.ts" "compose.yaml"
```

## Regras

- Não commitar `.graphify/out/` nem `vendor/graphify/`.
- Após mudanças em código: `bun run graphify:index`.
- Ver também [SOP OpenKnowledge + Graphify](../sop/openknowledge-graphify.md).