# Graphify no GestiaPH

[Indexação AST](https://github.com/Graphify-Labs/graphify) do monorepo em `.graphify/out/graph.json`.

## Setup

```bash
bun install    # postinstall → scripts/ensure-graphify.mjs
bun run graphify:doctor
bun run graphify:index
bun run graphify:check
```

## Consultas (CLI)

```bash
.graphify/.venv/bin/graphify query "onde está o health check da API?"
.graphify/.venv/bin/graphify path "apps/api/src/health.ts" "compose.yaml"
```

## Astro (`.astro`)

- Pin `pypi=0.9.73` em `.graphify/VERSION`: desde essa versão o Graphify mascara o template e parseia só o frontmatter (`---`) e os corpos de script do cliente, com a gramática TS — imports e símbolos do frontmatter são preservados. Em `0.9.56`, o arquivo inteiro ia ao parser JS e cada `.astro` virava erro de sintaxe na linha 2 (17 avisos). O `ensure-graphify.mjs` instala os extras `sql,terraform` do pin para que um venv novo não volte a avisar sobre `.sql`/`.tf`.
- Patch local `scripts/graphify-astro-patch.py`, aplicado por `ensure-graphify.mjs` logo após o `pip install`: quando um script externo é self-closing (`src=...` terminando em `/>`), o regex upstream casa até o próximo fechamento de script e trata o markup entre eles como JS — caso de `apps/marketing/src/pages/index.astro`. O patch faz o mascaramento pular essas tags e reescanear a partir delas. É idempotente (sai sem alterar se já aplicado ou corrigido upstream) e falha se a âncora upstream mudar; remover quando o upstream corrigir. Após aplicar, ele limpa o cache AST, que é versionado só pelo pacote e reusaria resultados pré-patch.
- `bun run graphify:astro-check` (também roda dentro de `graphify:check`): extrai amostras embutidas — frontmatter, expressões de template, script do cliente e script externo self-closing — e todos os `.astro` de `apps/marketing/src`, falhando se houver `parse_errors`, perda de símbolos/imports do frontmatter ou de imports de script.

## Regras

- Não commitar `.graphify/out/` nem `vendor/graphify/`.
- Após mudanças em código: `bun run graphify:index`.
- Ver também [SOP OpenKnowledge + Graphify](../sop/openknowledge-graphify.md).