---
id: DOC-ENF-001
type: standard
title: "Enforcement do padrão agente→agente (docs:check)"
status: ready
version: 1.0.0
lang: pt-BR
owner_role: system-designer-C
audience: agent
human_use: none
applies_to: [module-spec, pbr, adr, runbook, standard, backlog]
decisions: []
gates: []
depends_on: [DOC-STD-001]
supersedes: []
verified_at: 2026-12-16
verified_against: "jcafeitosa/GestiaPH main 8d9d2e46 (package.json, scripts/docs-check.mjs, .github/workflows/ci.yml, docs/specs/modulos/README.md, M2-acceso-roles.md) via conector, leitura; docs-agentes-padrao.md DOC-STD-001 §10"
---

# DOC-ENF-001 — Enforcement: check automatizável do padrão agente→agente

## 0. Contrato

| Campo | Valor |
|---|---|
| Implementa | `DOC-R005` + `LINT-DOC-01..12` de `docs-agentes-padrao.md` (DOC-STD-001 §10). Este arquivo detalha método, severidade, pseudocódigo, migração e aplicação na fila. |
| Não faz | Não escreve no GitHub; não cria script novo paralelo; não bloqueia PR aberto retroativamente (§9). |
| Unidade de falha | 1 linha de saída por violação: `<path>:<line>: <LINT-ID> <mensagem> \| fix: <ação>`; exit `1` se ≥1 erro, `0` se só warnings. |

## 1. Estado verificado (2026-12-16, leitura via conector)

| Fato | Evidência |
|---|---|
| `docs:check` existe | `package.json`: `"docs:check": "bun scripts/docs-check.mjs"`; incluído em `verify`. |
| Script atual valida | Links relativos quebrados; docs órfãos em `docs/` (exceto `docs/templates/`); IDs de módulo duplicados em `docs/archive/2026-12/programa/catalogo-modulos.md`; refs `path:linha` obsoletas em `docs/specs/` (warning; erro só com `DOCS_CHECK_STRICT_REFS=1`); índice `docs/modulos/README.md` × frontmatter legado (`modulo, estado, completude, dono, prioridade`), `M41` ausente, linhas `M1..M75`. |
| Script atual NÃO valida | Frontmatter novo (DOC-STD-001 §2), headings, gramática de IDs novos, `source/verify` de requisito, critério com comando, prosa proibida (DOC-P-01..16), PBR, idioma. |
| CI não roda `docs:check` | `.github/workflows/ci.yml` (1199 linhas na main conferida) não contém `docs:check` nem `docs-check`. Gate hoje é só local (`verify`). |
| Frontmatter legado real | Ex.: `M2-acceso-roles.md`: `modulo/estado/completude/dono/prioridade`, 15 headings próximos do canônico com variantes (`## 4. Historias y reglas de negocio`, `## 10. Testes`, `## Critérios de aceite` fora da numeração). Migração é normalização, não reescrita (§8). |
| Template vigente no repo | `docs/specs/modulos/README.md`: 15 seções, `US-/RN-/T-`, proibidos `TBD/a definir/MVP` sem `D-<n>`. IDs legados coexistem com a gramática nova (§5.3). |
| Fila conferida | 18 PRs abertos (5 ready, 13 draft) em 2026-12-16 ~08:10 America/Bogota (§9). Journal de migrations 0152; 0153 reservado #969, 0154 #963 (via #999). |
| Lacuna de inventário | `docs/specs/modulos/` lista 68 entradas no conector; catálogo/padrão falam 78 módulos (M1–M79 sem M41). Fase 0 (§8) reconcilia o denominador antes de qualquer percentual. |

## 2. Arquitetura do check

| Decisão | Regra |
|---|---|
| Estender, não substituir | Mesmo arquivo `scripts/docs-check.mjs`, mesmo comando `bun run docs:check`. Checks legados (§1) permanecem com a mesma severidade. |
| Zero dependência nova | Só `node:fs`, `node:path`, `node:child_process` (git diff/cat-file). Parser YAML = subconjunto §4.1; parser Markdown = linhas/headings/tabelas (§6). Sem rede. |
| Configuração como dado | Constantes no topo do script: `TYPES`, `HEADINGS`, `FRONTMATTER_SCHEMA`, `ID_GRAMMAR`, `BANNED_WORDS`, `SCOPE`, `MIGRATED` (§8.3). Mudar regra = PR que edita config + este arquivo + `docs-agentes-padrao.md` no mesmo diff. |
| Modos | `--all` (default local): repo inteiro. `--changed[=<base>]`: só arquivos do diff `git diff --name-only <base>...HEAD` + índice global de IDs (sempre completo, p/ LINT-DOC-03/04). `--report`: nunca falha; imprime contagem por LINT-ID × arquivo (JSON com `--json`). |
| Baseline (ratchet) | `docs/.docs-check-baseline.json`: lista de violações legadas `{path, lint, hash_da_linha}` gerada por `--report --write-baseline` (só em PR de migração). Violação presente na baseline = warning contado; violação fora da baseline = erro (conforme fase, §8). Baseline só encolhe: entrada cuja violação sumiu = erro `baseline-stale` (força remoção no mesmo PR). |
| Escape hatch | `<!-- docs-check: disable LINT-DOC-06 reason=<id-ou-D-n> expires=YYYY-MM-DD -->` na linha anterior; vale 1 linha; expirado = erro; total de disables impresso no resumo; proibido para LINT-DOC-01/02/03/05/08 em `ready+`. |
| Saída | Ordenada por path/linha; resumo final: `docs:check FAIL|ok (N files, E errors, W warnings, B baseline, D disables, migrated X/Y)`. |

### 2.1 Escopo (globs exatos)

| Classe | Glob | Regras |
|---|---|---|
| Normativo | `docs/specs/modulos/M*.md`, `docs/specs/modulos/*.pbr.md`, `docs/architecture/adr/ADR-*.md`, `docs/ops/*.md` (runbook), `docs/engineering/*.md` com `type: standard` | LINT-DOC-01..12 conforme `type` |
| Índice/catálogo | `docs/modulos/README.md`, `docs/index.md` | Checks legados + LINT-DOC-03/04 |
| Templates | `docs/templates/**` | Só LINT-DOC-02 (headings); placeholders permitidos |
| Fora de escopo | `docs/archive/**`, `docs/cliente/**`, `docs/marketing/**`, `docs/brand/**`, `README.md`, `CONTRIBUTING.md`, `apps/**` (exceto grep de teste, §5.4) | Só checks legados de link/órfão onde já aplicam |
| Sem `type` em glob normativo | — | Erro LINT-DOC-01 (DOC-T-01), salvo baseline/fase |

## 3. Severidade por status do documento

| Regra | `draft` | `spec-only`/`fixture`/`parcial`/`blocked` | `ready`/`implementing`/`real` |
|---|---|---|---|
| Frontmatter/headings/IDs (01/02/03/04/11) | erro | erro | erro |
| Requisito sem `source/verify/actor` (05) | warning | warning | erro |
| Prosa proibida (06/07) | warning | erro em linha nova/alterada; warning no resto | erro |
| Critério sem `command/expect` (08) | warning | warning; erro se `state: done` | erro |
| PBR ausente/não rastreado (09) | warning | warning | erro |
| Idioma/enum (10) | warning | warning | erro (enum) / warning (idioma) |
| Evidência (12) | warning | erro se `path` inexistente | erro |

Fase de migração (§8) pode rebaixar erro→warning por arquivo não migrado; nunca o contrário.

## 4. LINT-DOC-01 — Frontmatter

### 4.1 Parser (subconjunto YAML aceito)

| Aceito | Rejeitado (erro com linha) |
|---|---|
| `chave: valor`, `chave: "string"`, inteiro, `null`, lista inline `[a, b]`, data `YYYY-MM-DD`, semver `x.y.z` | Âncora/alias, bloco `\|`/`>`, lista multilinha, tab, chave duplicada, chave desconhecida |

### 4.2 Schema (todos os tipos; `R`=obrigatório, `C`=condicional, `O`=opcional)

| Campo | Tipo/enum | module-spec | pbr | adr | runbook | standard |
|---|---|---|---|---|---|---|
| `id` | gramática §5.1; = prefixo do nome do arquivo | R | R (`M<n>-PBR`) | R (`ADR-<nnn>`) | R (`RB-<slug>`) | R (`DOC-<AREA>-<nnn>`) |
| `type` | enum §2.1 de `docs-agentes-padrao.md` | R | R | R | R | R |
| `title` | string sem verbo inicial proibido: só não-vazia, ≤80 chars | R | R | R | R | R |
| `status` | `draft\|ready\|implementing\|spec-only\|fixture\|parcial\|real\|deprecated\|blocked` | R | R | R | R | R |
| `version` | semver | R | R | R | R | R |
| `lang` | `pt-BR` (normativo) | R | R | R | R | R |
| `audience`/`human_use` | `agent`/`none` (normativo); exceção cliente fora do escopo §2.1 | R | R | R | R | R |
| `module`,`spec`,`champion`,`adversaria` | só `pbr`: módulo dono, spec irmã, champion ≠ autor, adversária ou `none`+motivo | — | R | — | — | — |
| `owner_role` | `^[a-z-]+-(C\|B\|A\|Worker)$`; nunca nome de pessoa (lista de papéis do time) | R | R | R | R | R |
| `wave` | `0\|1\|2\|3\|null` | R | O | O | O | O |
| `depends_on`,`blocks`,`decisions`,`gates`,`supersedes` | lista de IDs resolvíveis (LINT-DOC-04) | R (pode `[]`) | R | R | O | R |
| `pbr` | arquivo irmão existente ou `null`+exceção §6.3 do padrão | R | — | — | — | — |
| `requirements` | `M<n>-R`, = `id`+`-R` | R | — | — | — | O |
| `evidence_commit` | hex 7–40, existe no repo (LINT-DOC-12) | C: R se `status≠draft/spec-only` | O | O | O | O |
| `verified_at` | ISO 8601, ≤ hoje, ≥ data do `evidence_commit` | R | R | R | R | R |
| `completude` | proibido no schema novo (derivado: requisitos `done`/total, DOC-E-03) | — | — | — | — | — |

Transição de status verificável (amostra automatizável): `ready` ⇒ 0 placeholder, 0 pergunta bloqueante (§12 sem linha `blocks` não-vazia), `pbr` resolve, todo requisito com `verify`; `blocked` ⇒ `gates` não-vazio; `deprecated` ⇒ algum documento tem este `id` em `supersedes`; `real` ⇒ 100% requisitos `done` e §10 com aceite por persona datado. Violação = erro LINT-DOC-01 com o critério nomeado.

### 4.3 Legado (durante migração)

| Chave legada | Mapeia para | Tratamento |
|---|---|---|
| `modulo: M<n>` | `id` | Aceito com warning `legacy-frontmatter` até arquivo entrar em `MIGRATED`; depois erro. |
| `estado` | `status` (`parcial/spec-only/fixture/real` já são enum novo) | Idem; cross-check com `docs/modulos/README.md` legado permanece até o índice migrar (§8, fase 3). |
| `dono: SD` | `owner_role` | Warning; tabela de conversão sigla→papel na config (`SD→system-designer-C` etc., definida no PR de implementação a partir de `docs/time/README.md`). |
| `completude`, `prioridade` | — / backlog | Warning; removidos na migração do arquivo; índice passa a derivar completude. |

## 5. LINT-DOC-02/03/04/05/08/09/11/12 — Estrutura, IDs, verificação

### 5.1 Gramática de IDs (regex exatas)

```text
module      ^M[1-9][0-9]{0,2}$                      (M41 proibido)
requirement ^M[1-9][0-9]{0,2}-R[0-9]{3}$
criterion   ^M[1-9][0-9]{0,2}-AC[0-9]{3}$
situation   ^M[1-9][0-9]{0,2}-S[0-9]{2}$
backlog     ^M[1-9][0-9]{0,2}-B[0-9]{3}$
decision    ^D[0-9]+$        gate  ^G-[A-Z0-9]+(-[A-Z0-9]+)*$
error       ^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$
event       ^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*\.v[0-9]+$
operationId ^[a-z][a-zA-Z0-9]*$
doc-rule    ^DOC-[A-Z]+-[0-9]{2,3}$   adr ^ADR-[0-9]{3}$
```

Prefixo do ID de requisito/critério/situação/backlog DEVE = `id` do documento dono. ID definido = primeira célula de linha de tabela ou campo `id:` do frontmatter. ID citado = qualquer ocorrência fora de bloco de código. LINT-DOC-03: definição duplicada no repo = erro; `retired` reusado (linha `state: retired` + outra definição ativa do mesmo ID) = erro. LINT-DOC-04: citação sem definição = erro, exceto `D<n>`/`G-*` definidos no registro canônico (`docs/programa/gates/decisoes-autonomas.md` e ADRs) e IDs legados registrados (§5.3).

### 5.2 Headings (LINT-DOC-02/11)

Listas exatas por `type` = tabelas §5 (15), §6.1 (8) e §7 (6) de `docs-agentes-padrao.md`, copiadas para a config `HEADINGS` no PR de implementação (única cópia permitida: é config executável, não regra em prosa). Comparação: sequência de headings `##` do arquivo (fora de código) == lista, ordem e texto exatos. Heading extra numerado = erro; heading extra não numerado (ex.: `## Critérios de aceite`, `## Atualização <data>`) = erro em arquivo migrado, warning antes — conteúdo migra para a seção dona, histórico vai para git (DOC-P-01). Seção cujo corpo é só heading = erro LINT-DOC-11; corpo válido mínimo = tabela com ≥1 linha de dados ou linha `| none | <motivo-código> |` com motivo em `not-applicable|covered-by:<ID>|blocked-by:<gate>` (ID/gate resolvem).

### 5.3 IDs legados

| Legado | Exemplo | Regra |
|---|---|---|
| `US-<n>`, `RN-<n>`, `T-<n>` por spec | `US-3` em M2 | Congelados: aceitos se já existiam na baseline; proibidos em linha nova. Na migração do módulo viram `M<n>-S<nn>` (situação), `M<n>-R<nnn>` (regra) e `M<n>-AC<nnn>` (teste), com linha `retired` apontando ao sucessor. |
| `RF-<n>` global | `RF-117` | Citação aceita (registro externo à spec); requisito novo não nasce como `RF-`. |
| `C-<n>` (Crítico), debate 15 papéis | §11 legado | Sai na migração (§11 vira só decisões); sem check novo. |

### 5.4 Requisito e critério com verificação (LINT-DOC-05/08)

Parse de tabela: localizar seção (§4/§10), primeira tabela cujo header contém `id`; colunas exatas de `docs-agentes-padrao.md` §5.1/§5.2 (ordem fixa; coluna extra = erro). Por linha:

| Check | Regra exata |
|---|---|
| `modal` | ∈ {`DEVE`,`NÃO DEVE`,`PODE`}; `deveria/idealmente/recomenda-se` em qualquer célula = erro DOC-P modal |
| `actor` | não-vazio; ∉ {`sistema`,`o sistema`,`usuário`,`cliente`,`alguém`} (DOC-P-07, DOC-L-08) |
| `trigger`,`behavior`,`effect` | não-vazios; `behavior` com ` e ` ligando 2 verbos de efeito = warning (dividir) |
| `error` | `none` ou `<dominio>.<erro>` (+HTTP `4xx/5xx` quando aplicável) |
| `source` | resolve: `M<n>-S<nn>` do PBR irmão, `D<n>`, `lei:<fonte>+art.<n>`, `parity:<nome>`; vazio/`-` = órfão |
| `verify` (req) | ID de critério existente OU comando §5.5; vazio bloqueia `ready` |
| `state` | ∈ {`pending`,`done`,`retired`}; `retired` exige `retired_reason` na linha ou seção |
| Critério `req` | ≥1 ID de requisito existente; `persona` ∈ personas da §3/PBR; `given` cita seed nomeado (`seed:<nome>`), nunca `um usuário` |
| Critério `command`+`expect` | §5.5; `expect` contém exit code (`exit 0`) + asserção |
| Cobertura mínima | Contável só com marcador: critério cuja célula `then/given` contém `tenant-b` (cross-tenant), `deny:<papel>` (cross-persona), `contestacao:<parte>`, `offline`/`sem-smartphone`. Ausência em módulo com `tenant_key` na §5 = warning na fase 2, erro em `ready+`. Marcadores entram no template no mesmo PR do check (amendment registrado em `docs-agentes-padrao.md`). |
| Teste nomeado (DOC-ID-05) | Requisito `done` ⇒ `grep -r "<ID>" apps packages --include=*.test.ts` encontra ≥1; senão erro LINT-DOC-08. `pending` ⇒ comando pode apontar teste inexistente só se marcado `pending` (DOC-V-04). |

### 5.5 Comando de verificação (forma)

```text
aceito := ^bun test \S+ -t ".+"$
        | ^bun run [a-z0-9:_-]+( .*)?$
        | ^psql .* -c ".+"$
        | ^grep -q ".+" \S+$
        | ^manual:(persona|fde) executor=\S+ data=\d{4}-\d{2}-\d{2} resultado=(pass|fail)$
rejeitado: contém | ; && $( ` ou redireção (comando único, auditável);
           path de teste inexistente com state=done; "olhar/verificar na tela" sem E2E nomeado
```

O check NÃO executa o comando (isso é CI de testes); valida forma, existência do path e que `-t "<ID>"` cita ID definido.

### 5.6 PBR (LINT-DOC-09) e evidência (LINT-DOC-12)

| Check | Regra |
|---|---|
| `pbr:` resolve para arquivo com `type: pbr`, 8 headings, ≥8 situações `M<n>-S<nn>` cobrindo as 8 classes obrigatórias (marcador `classe:` por situação: `erro-proprio|abuso|offline|conflito|regulador|sem-smartphone|madrugada|saida`) | erro em `ready+`, warning antes |
| Rastreio | Toda situação aparece em §5 do PBR com requisito+critério+seed ou `recusa:<motivo>+reabre:<gatilho>`; todo `source: M<n>-S<nn>` resolve |
| Adversária | Se algum requisito toca dinheiro/acesso/sanção/score/IA/PII (palavras-chave na config: `pago,cuota,saldo,acceso,permiso,sancion,score,pii,documento` em `behavior/effect`), PBR §1 exige linha `adversaria:` não-vazia |
| Evidência | `evidence_commit` existe (`git cat-file -e`); cada `path:símbolo`/`path:linha` da §9 existe nesse commit; `verified_at` anterior ao último commit que tocou o módulo = warning `evidence-stale` (DOC-E-04) |

## 6. LINT-DOC-06/07/10 — Prosa proibida

Pré-processamento por arquivo: remover frontmatter, blocos de código cercados, código inline, blockquote com citação legal (`>` + fonte), URLs. Tabelas permanecem (regra mora em tabela, mas adjetivo/ambiguidade em célula também viola).

### 6.1 Listas fechadas (case-insensitive, fronteira de palavra, pt-BR + es-CO)

```text
ADJETIVO (DOC-P-03): robusto|robusta|intuitivo|intuitiva|simples|rápido|rápida|seguro|segura|
  escalável|adequado|adequada|eficiente|moderno|moderna|completo|completa|fácil|amigável|
  rápido|seguro|escalable|adecuado|eficiente|moderno|completo|fácil   (es)
  exceção: "completo" seguido de n/N na mesma célula; "seguro" em nome próprio/glossário
AMBÍGUO (DOC-P-04): geralmente|normalmente|em geral|conforme necessário|quando aplicável|
  se possível|em breve|logo|depois|vários|alguns|etc\.|entre outros|apropriado|necessário(?!:)
  generalment|normalmente|cuando aplique|si es posible|pronto|varios|algunos   (es)
PLACEHOLDER (DOC-P-08/14): TBD|TODO|FIXME|a definir|por definir|{{.+}}|<[a-z][a-z0-9_-]*>
  exceção: template; draft (warning); <ID> em gramática citada entre crases (removido no pré-processo)
DATA RELATIVA (DOC-P-12): atualmente|hoje|novo|nova|recente|recentemente|actualmente|hoy|nuevo
  exceção: "novo" em nome de estado/enum entre crases; título de arquivo legado na baseline
MOTIVAÇÃO (DOC-P-02): para facilitar|pensando no usuário|para melhorar a experiência|
  com o objetivo de|visando|a fim de|para garantir que o usuário
MODAL PROIBIDO: deveria|deveriam|idealmente|recomenda-se|é recomendado|seria bom
```

### 6.2 Regras estruturais

| Check | Algoritmo exato | Severidade |
|---|---|---|
| Parágrafo (DOC-P-01) | Bloco de linhas não-vazias fora de tabela/lista/heading/código/blockquote; permitido: linha `Ver: <IDs>.`, H1, citação legal. Bloco ≥2 linhas ou ≥1 linha com ≥2 frases (`. `) = violação por bloco | erro em `ready+`/linha nova; warning no legado |
| Frase longa (DOC-L-01) | Célula de tabela com >25 palavras | warning |
| Percentual sem denominador (DOC-P-16) | `\d+(\.\d+)?%` sem `\d+/\d+` na mesma célula/linha | erro em linha nova |
| Número sem unidade | Só em §8: célula `limit` sem `unit` preenchida | erro |
| Emoji-significado (DOC-P-15) | `[✔✖✓✗⚠]` fora de legenda; matriz §3 deve usar `allow/deny/own/none` | erro em arquivo migrado |
| Voz passiva sem ator (DOC-P-06) | `(será|deve ser|é) (validado|feito|criado|enviado|processado)` sem `actor` na linha | warning (heurística, falso positivo conhecido) |
| Pronome solto (DOC-P-05) | Célula iniciando com `ele|isso|esse|essa|esto|eso` | warning |
| Idioma (DOC-L-06/10) | Célula com ≥2 stopwords pt (`de,para,com,não,usuário`) E ≥2 stopwords es (`de,para,con,no,usuario`) fora de termo canônico | warning |
| Enum livre (DOC-L-05) | Célula de coluna `state/modal` fora do enum da coluna | erro |
| Tutorial (DOC-P-13) | `passo \d|abra o terminal|clique em` fora de `type: runbook` | erro |

Falso positivo não se resolve afrouxando a lista: resolve-se reescrevendo a linha ou com disable datado (§2). Lista nova de palavra proibida entra por PR com exemplo real encontrado.

## 7. Pseudocódigo

```text
main(argv):
  mode = parse(--all | --changed[=base] | --report [--json] [--write-baseline])
  files_all   = walk(docs) + [AGENTS.md, README.md, CONTRIBUTING.md]   # legado
  scope       = classify(files_all)                                    # §2.1
  targets     = mode==changed ? scope ∩ git_diff(base) : scope
  index       = build_id_index(scope)        # definições, citações, retired, D/G canônicos
  baseline    = load(docs/.docs-check-baseline.json) or []
  violations  = []
  violations += legacy_checks(files_all)     # links, órfãos, catálogo, índice×frontmatter, stale refs
  for f in targets where f.classe == normativo:
     fm, body = split_frontmatter(f)
     violations += lint01_schema(f, fm)                       # §4, incl. transição de status
     violations += lint02_headings(f, fm.type) + lint11_empty_sections(f)
     tables = parse_tables(body)                              # header -> linhas com nº de linha
     violations += lint05_requirements(tables.§4, index)      # §5.4
     violations += lint08_criteria(tables.§10, index) + coverage(tables)
     violations += lint09_pbr(f, fm)                          # §5.6
     violations += lint06_07_10_prose(f, strip(body))         # §6
     violations += lint12_evidence(f, fm)                     # git cat-file, paths §9
  violations += lint03_duplicates(index) + lint04_unresolved(index, targets)
  for v in violations:
     v.severity = severity(v, status_do_arquivo, fase, f in MIGRATED, linha_nova_no_diff)
     if v in baseline: v.severity = warning; v.baseline = true
  stale = baseline - violations  -> erro baseline-stale (só --all/--changed sem --report)
  print ordenado + resumo; exit(algum erro ? 1 : 0)   # --report: exit 0 sempre
```

`linha_nova_no_diff`: em `--changed`, linhas adicionadas do diff unificado; em `--all`, nenhuma (tudo é legado até migrar). É o que permite erro só no que o PR tocou.

### 7.1 Testes do próprio check (aceite do DOC-R005)

| Fixture | Esperado |
|---|---|
| `scripts/docs-check.fixtures/valid/M0-exemplo.md` (+PBR) | 0 erros |
| 1 fixture inválida por LINT-DOC-01..12 (12 arquivos, 1 violação cada) | exit 1, LINT-ID exato na saída |
| Fixture legada (frontmatter `modulo/estado`, headings variantes) | warnings `legacy-*`, exit 0 fora de `MIGRATED` |
| Baseline: violação listada / entrada obsoleta | warning / erro `baseline-stale` |
| Comando: `bun test scripts/docs-check.test.mjs` (novo, roda o script via subprocesso nas fixtures) | exit 0 |

Sem fixture por LINT, o check não entra em CI: regra sem teste do lint é prosa sobre prosa.

## 8. Migração retroativa por risco (sem travar a fila)

### 8.1 Fases

| Fase | O que liga | Bloqueia merge? | Saída verificável |
|---|---|---|---|
| 0 Inventário | `--report` na main; reconciliar denominador (68 entradas × 78 módulos); gerar baseline | Não | Baseline commitada em PR docs-only; contagem por LINT-ID publicada no PR |
| 1 Warn em PR | CI/local roda `--changed` em modo warning (resumo no log) | Não | ≥1 rodada de PRs com warnings visíveis; falsos positivos viram ajuste de lista/config |
| 2 Erro no novo | Erro só em: arquivo novo, linha nova/alterada, arquivo em `MIGRATED` | Sim, só nesses casos | PR que piora doc falha; PR que não toca doc nunca falha por dívida alheia |
| 3 Erro no migrado | Módulo migrado entra em `MIGRATED` (config) e sai da baseline; índice `docs/modulos/README.md` migra p/ schema novo quando ≥50% dos módulos migrados | Sim, no arquivo migrado | `migrated X/Y` no resumo sobe monotonicamente |
| 4 Pleno | Baseline vazia; `--all` erro em tudo; `DOCS_CHECK_STRICT_REFS` vira default | Sim | Baseline deletada; fase registrada em `docs-agentes-padrao.md` |

### 8.2 Ordem por risco (dentro das fases 2–3)

| Tier | Critério | Módulos (exemplos do catálogo) | Por quê |
|---|---|---|---|
| R1 | Dinheiro, acesso, sanção, PII, auditoria | M2 acesso/roles, M8 cartera, M9 pagamentos, M13 fiscal, M34 audit_log, M74 notificações (gargalo), M3/M4 portería/paquetería | Requisito ambíguo aqui vira débito, vazamento cross-tenant ou sanção indevida |
| R2 | Tocado por PR aberto ou frente ativa | Módulos dos PRs §9 e das ondas A/B/C em execução | Migração oportunista no mesmo PR (DOC-R006), custo marginal mínimo |
| R3 | Operação diária | M5 PQRS, M6 comunicações, M11 manutenção, M17 enquetes, M33 SAC | Alto uso, risco médio |
| R4 | Restante do catálogo | Demais, por `wave` (0→3) | Completude do catálogo |

Regras da migração: 1 módulo por PR de migração pura (docs-only, sem migration SQL, sem slot da fila); normalização mecânica (frontmatter/headings/IDs) separada de mudança de comportamento (bump major, `docs-agentes-padrao.md` §2.2); nenhum PR de código espera migração de módulo que ele não toca; meta é ratchet (baseline só encolhe), não data de big-bang.

### 8.3 Registro `MIGRATED`

Lista na config do script + espelho gerado no resumo do check. Entrar na lista exige: `--all` daquele arquivo com 0 erros e 0 warnings `legacy-*`, PBR presente ou exceção registrada, baseline sem entradas do arquivo. Sair da lista é proibido (só com `D-<n>`).

## 9. Aplicação nas frentes em andamento (PRs abertos, 2026-12-16)

Conferidos 18 abertos (5 ready, 13 draft). Regra de transição: PR aberto antes do PR de enforcement (fase 2) mergear = warning apenas, sem rebase exigido só pelo lint; a partir do merge da fase 2, vale §3/§8 para linhas que o PR tocar. Nenhum PR abaixo é bloqueado retroativamente por dívida de doc que ele não criou.

| Grupo | PRs | Aplicação |
|---|---|---|
| Docs (tocam `docs/`) | #999 (fila migrations), #998 (índice módulos), #994 (decisões), #1005 draft (graphify) | Rodar `--changed` manual já na fase 1; corrigir só violação em linha do próprio PR; #998 é o PR natural para reconciliar denominador 68×78 (fase 0) |
| Ready código | #980, #979 (M11/PQRS), #977, #974 (MQTT/mTLS), #855 release 0.10.0 | Não travar: merge pela regra atual (checks verdes). Se tocarem spec, spec entra em R2 e migra no mesmo PR ou no seguinte do mesmo módulo. #855 isento (release-please) |
| Draft código/segurança | #1003, #1002 (M34), #1001, #1000, #970 (CI security), #969 (migration 0153), #963 (0154), #959, #958 | Ao sair de draft, já sob fase vigente: corpo do PR cita IDs (DOC-L-10) e PBR do módulo ou exceção §6.3; #969/#963 seguem fila de migrations (um turno por vez), lint não altera slot |
| #124 (fora da fila, risco jurídico) | — | Fora do enforcement até decisão; lint não é caminho para mergeá-lo |

CI: adicionar passo `bun run docs:check -- --changed=origin/main` ao job `Repo + Graphify` de `ci.yml`. Limite conhecido: o GitHub App não escreve em `.github/workflows/` (bloqueio já registrado no #124/#970); esse passo exige commit do dono ou mecanismo equivalente. Enquanto isso, enforcement vale local (`verify` já inclui `docs:check`) + checklist de revisão citando a saída do comando no corpo do PR. Não afirmar CI verde de docs antes do passo existir.

## 10. Critérios de aceite deste desenho

| id | req | persona | given | when | then | command | expect |
|---|---|---|---|---|---|---|---|
| DOC-AC001 | DOC-R005 | builder | fixture válida §7.1 | roda check | exit 0 | `bun test scripts/docs-check.test.mjs` | exit 0 |
| DOC-AC002 | DOC-R005 | revisor | PR toca spec migrada e introduz `TBD` | roda `--changed` | erro LINT-DOC-06 com path:linha | `bun run docs:check -- --changed=origin/main` | exit 1 |
| DOC-AC003 | DOC-R006 | coordenação | módulo legado fora de `MIGRATED` | roda `--all` | só warnings legados, baseline contada | `bun run docs:check -- --report` | exit 0 + contagem por LINT-ID |
| DOC-AC004 | DOC-R005 | builder | PR só de código, sem `docs/` | roda `--changed` | nenhum erro novo de doc | `bun run docs:check -- --changed=origin/main` | exit 0 |

## 11. Barra de progresso

```text
Enforcement (este desenho)  ████████████████████ 1/1 (100%)
docs:check legado           ████████████████████ existe (links/órfãos/índice) · fora da CI
LINT-DOC-01..12             ░░░░░░░░░░░░░░░░░░░░ 0/12 implementados (DOC-R005 pendente)
Fixtures do lint            ░░░░░░░░░░░░░░░░░░░░ 0/13 (1 válida + 12 inválidas)
Specs migradas              ░░░░░░░░░░░░░░░░░░░░ 0/78 (0%) · denominador a reconciliar (68 entradas em docs/specs/modulos)
Fila de PRs                 18 abertos (5 ready · 13 draft) · 0 bloqueados retroativamente por este desenho
Migrations                  journal 0152 · 0153 #969 · 0154 #963 · lint não consome slot
```
