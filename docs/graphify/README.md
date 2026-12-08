# Graphify no GestiaPH

[Indexação AST](https://github.com/Graphify-Labs/graphify) do monorepo em `.graphify/out/graph.json`.

## Setup

```bash
npm install    # postinstall → scripts/ensure-graphify.mjs
npm run graphify:doctor
npm run graphify:index
npm run graphify:check
```

## Consultas (CLI)

```bash
.graphify/.venv/bin/graphify query "onde está o health check da API?"
.graphify/.venv/bin/graphify path "apps/api/src/health.ts" "compose.yaml"
```

## Regras

- Não commitar `.graphify/out/` nem `vendor/graphify/`.
- Após mudanças em código: `npm run graphify:index`.
- Ver também [SOP OpenKnowledge + Graphify](../sop/openknowledge-graphify.md).