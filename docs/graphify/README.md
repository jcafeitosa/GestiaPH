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

### `.astro` na versão pinada (0.9.56) gera aviso de sintaxe

A `0.9.56` **reconhece** `.astro` (`CODE_EXTENSIONS` em `graphify/detect.py` e
`_DISPATCH[".astro"]` em `graphify/extract.py`): as 17 páginas de
`apps/marketing/src/**/*.astro` entram no grafo. O extrator, porém, entrega o
arquivo inteiro à gramática JavaScript; o template HTML vira nó `ERROR` e o
`graphify update` imprime `warning: N file(s) had syntax errors and may be
partially extracted` (#2551). Os imports do frontmatter são recuperados por
regex, mas símbolos do frontmatter podem se perder.

- Não há mecanismo local de extensão/override de extrator na `0.9.56` (sem
  entry points nem configuração; `_DISPATCH` é interno). Monkeypatch da venv,
  supressão do aviso ou exclusão dos arquivos seriam contornos frágeis, e a
  issue #656 não aceita suprimir o aviso nem excluir as páginas do índice.
- O upstream avançou mascarando o template antes do parse
  (`_astro_mask_non_script` + frontmatter/`<script>`). Na `0.9.130` o aviso cai
  de 17 arquivos para 1 (`src/pages/index.astro`, região de erro no bloco de
  expressão com `<script>` condicional), então ainda não zera. A correção
  definitiva é atualizar o pin `pypi=` de `.graphify/VERSION` quando o dono de
  Plataforma aprovar (issue #656), reindexar e cobrir o caso restante no
  upstream. Enquanto isso as páginas continuam indexadas e o aviso permanece
  visível de propósito.
