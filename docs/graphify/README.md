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
