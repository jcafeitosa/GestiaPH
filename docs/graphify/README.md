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

## Regras

- Não commitar `.graphify/out/` nem `vendor/graphify/`.
- Após mudanças em código: `bun run graphify:index`.
- Ver também [SOP OpenKnowledge + Graphify](../sop/openknowledge-graphify.md).

## Limitações conhecidas

### `.astro`: sem avisos de sintaxe na versão pinada (0.9.130)

A `0.9.130` (pin `pypi=` de `.graphify/VERSION`) reconhece `.astro`
(`CODE_EXTENSIONS` em `graphify/detect.py` e `_DISPATCH[".astro"]` em
`graphify/extract.py`) e mascara o template HTML antes do parse
(`_astro_mask_non_script` + frontmatter/`<script>`). As 19 páginas e
componentes `apps/marketing/src/**/*.astro` continuam indexados, sem exclusão
nem supressão de aviso (#656).

Histórico: na `0.9.56` o extrator entregava o arquivo inteiro à gramática
JavaScript e 17 arquivos geravam `warning: N file(s) had syntax errors` (#2551).
Com a `0.9.130` o aviso caiu para 1 arquivo (`src/pages/index.astro`, bloco de
expressão com `<script>` condicional) e, com o conteúdo atual de
`index.astro` em `main`, passou a zero. Verificado extraindo os 19 arquivos
`.astro` com `graphify.extract.extract`: nenhum aviso de erro de sintaxe (restam
apenas os avisos "sem símbolos" de `terminos.astro` e `privacidad.astro`, páginas
que só importam o layout e renderizam `<Content />`; não são erro de parsing).

- Os avisos de sintaxe que `bun run graphify:check` ainda imprime vêm de
  `apps/agent-runtime/upstream/**` (`.gradle`/`.kt`), não de Astro. O aviso lista
  só os 5 primeiros arquivos: ao revisar, confirme `.astro` extraindo-os
  diretamente, como acima.
- Se uma página Astro voltar a avisar, trate no upstream (atualizar o pin
  `pypi=` ou cobrir o caso na gramática) ou ajustando o markup; não excluir o
  arquivo do índice nem suprimir o aviso.
