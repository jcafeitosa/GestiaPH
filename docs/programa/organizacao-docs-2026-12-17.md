# Organização de docs/ — análise e ações (2026-12-17)

Escrito para: CTO e donos de área que mantêm `docs/`.
Origem: pedido do CTO de analisar e organizar `docs/`, que estaria desorganizado.

## Linha de base

`bun run docs:check` (scripts/docs-check.mjs), início desta rodada:

- 1192 arquivos, 74 módulos no catálogo, 78 linhas no índice, próximo M livre M80.
- 59 órfãos (arquivo sem link de nenhum índice).
- 492 links internos quebrados.
- 9 referências de código obsoletas em `docs/specs`.
- Divergências de frontmatter entre specs e `docs/modulos/README.md` (estado e completude).
- Resultado: FAIL.

## Causas raiz

1. **Naming PT/ES de ADR-020.** O arquivo existe como `docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md` e `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md` (espanhol). As specs linkam o nome em português (`...comunicacoes-notificacoes...`). Isso gera 166 dos 492 links quebrados, todos em `docs/specs/modulos/*` e em arquivos de archive. Fora de specs e archive, há zero links quebrados desse nome.
2. **Dois índices de módulos.** `docs/modulos/` (README e `auditoria-2026-12/`) e `docs/specs/modulos/` (specs) coexistem. `docs/specs/README.md` e `docs/modulos/README.md` linkam M51, M65 e M78, que estão deletados na árvore de trabalho.
3. **Órfãos fora de índice.** Quatro arquivos existiam sem entrada no índice.
4. **Arquivos soltos na raiz de docs/.** `312-kpis-operativos.md` e `github-url-resources.md`. O índice já os agrupa na seção "Raiz do repositório", então o local foi mantido.

## Ações desta rodada (sem mover nenhum arquivo rastreado)

- Criado `docs/engineering/ciclo-modulo.md`: padrão de ciclo de módulo em 7 estágios, com gates e mapeamento para as skills (`~/.agents/skills`). Estado: proposto.
- `docs/index.md`: adicionadas entradas para o padrão, `engineering/rotas-sem-tela-2026-12-12.md`, `revisao/2026-12-16-ciso-imagens-ci.md`, `programa/limpeza-backlog-2026-12-16.md` e `github-url-resources.md`.
- `docs/github-url-resources.md`: 4 links relativos corrigidos (apontavam para `docs/docs/...`).
- Este arquivo, indexado em "Programa e revisões".

Resultado fora de specs e archive: zero links quebrados e um órfão (`docs/desenhos/2026-12/blueprint/anexos/M65-versao-substituida-2026-12-17.md`, que é uma versão substituída e fica para decisão do dono do desenho).

## Não tocado (fora do escopo de quem executou)

- `docs/specs/modulos/*`: dono anterior: sessão 1ccfb2; transferido à sessão b853fc71 pelo CTO em 2026-12-17. Há alterações e deleções em andamento na árvore de trabalho; nenhuma foi feita por esta rodada.
- `docs/archive/2026-12-17/`: pastas `specs-duplicadas-catalogo-paralelo` (rastreada) e `specs-boilerplate-b5230976d` (26 arquivos não rastreados, surgidos durante esta rodada). Não movidas nem apagadas.
- Os números de `docs:check` dentro de specs e archive mudam enquanto a sessão 1ccfb2 trabalhava. Medir de novo depois da reescrita em branch e do merge dos PRs de spec.

## Decisões pendentes do CTO

1. Nome canônico de ADR-020 e do documento de plataforma: português (`comunicacoes`) ou espanhol (`comunicaciones`). A decisão define se o arquivo é renomeado ou se os 166 links são corrigidos.
2. Índice único de módulos: `docs/modulos/` ou `docs/specs/modulos/README.md`. Hoje cada um se diz o "índice único".
3. Os arquivos na raiz de `docs/` ficam ou vão para subpastas.
4. Confirmar o local do padrão de ciclo (`docs/engineering/ciclo-modulo.md`).

## Estado do critério

`docs:check` continua FAIL. Os motivos são os itens 1 e 2 e as divergências de frontmatter nas specs, que dependem do dono delas. Esta rodada não o levou a verde.
