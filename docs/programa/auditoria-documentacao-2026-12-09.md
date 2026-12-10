---
title: Auditoria de documentação 2026-12-09
status: active
locale: pt-BR
last_updated: 2026-12-09
owner: CTO
---

# Auditoria de documentação — 2026-12-09

Base: branch `docs/module-readiness` (HEAD `9950a95`). 395 arquivos `.md`, 52 módulos (M1–M53 sem M41).

## Verificação feita

- `bun run docs:check`: links relativos, órfãos e linhas duplicadas do catálogo. Resultado: ok.
- Suíte da API em Postgres limpo (`gestiaph_verify`, todas as migrations `0000`–`0015` aplicadas): **286 pass, 0 fail**.
- No banco de dev compartilhado (só migrations até `0011`) a mesma suíte dá 34 falhas por `relation "reservation" does not exist` e `relation "approval_vote" does not exist`. Não é defeito de código: o banco está atrás das migrations da branch. Rodar `bun run db:migrate` no banco de cada worktree antes de testar.

## Defeitos corrigidos

| # | Defeito | Correção |
| --- | --- | --- |
| 1 | Links relativos quebrados (`../../` a mais, caminhos trocados) em 12 arquivos | corrigidos |
| 2 | `docs/index.md` com ~130 linhas duplicadas e seções repetidas | deduplicado; títulos únicos |
| 3 | Matriz de completude com M11 duplicado, IDs pré-G0-1 (M15–M17) e "Gate código: Bloqueado" | corrigido; gate 4 liberado conforme `acta-gate-4-e0-codigo.md` |
| 4 | Documentos novos da branch sem link de entrada (16 órfãos) | ligados em `docs/index.md` |
| 5 | **Drift spec × código**: M3, M5, M7, M11, M21, M33 e M44 constavam `fixture` ("nenhuma tabela existe"), mas têm tabela com RLS (migration `0013`), acesso via `operations/store.ts` e teste de isolamento | status passou a `parcial`, com evidência; contagem do `specs/README.md` refeita: **0 real, 10 parcial, 5 fixture, 37 spec-only** (inclui M36) |

## Gate novo: `docs:check`

`scripts/docs-check.mjs`, ligado em `bun run verify`. Falha em link quebrado, órfão ou ID duplicado no catálogo. Ignora código inline e `docs/templates/`.

## Lacunas abertas

1. **Nenhum módulo está `pronto`** (52 `bloqueado`). Pela regra de `docs/specs/modulos/README.md`, só `pronto` entra em desenvolvimento por agentes. Destravar exige decisões `D-<n>` do CEO e do asesor.
2. **M4 (paquetería)** tem tabela `parcel` e `store.ts`, mas a spec não tem linha de evidência; corrigir junto da revisão da spec.
3. **M36 persistido (migration `0017`)**: `approval` + `approval_vote` com FK composta e fechamento sob lock. Ainda falta a criação de aprovações via API e o envelope de firma. `approval_vote_discard` (SECURITY DEFINER) foi removida por obsoletar.
4. **Gates textuais divergentes**: a spec M5 ainda lista G-TENANT como `abierto` mesmo com RLS em `pqrs`; confirmar com o registro canônico de gates.
5. **159 arquivos sem front matter / `status:`** na base anterior; não recontados nesta branch.
6. Bloqueios externos (dictámenes Legal e CFO, laboratório de hardware) fora do alcance de agentes.
7. **Referências `arquivo:linha` obsoletas em specs: 35.** Código move mais rápido que spec (por exemplo, `dev-fixtures.ts` foi de 532 para 76 linhas quando as aprovações e as operações foram para o banco). `bun run docs:check` agora avisa, sem falhar; `DOCS_CHECK_STRICT_REFS=1` faz falhar. Corrigidas as das 8 specs com persistência (M3, M4, M5, M7, M11, M21, M33, M44); o restante (M9, M13, M32, M35 e outras) exige o contexto de cada módulo.

## Atualização 2026-12-10 — sincronização de evidência

M3, M4, M5, M7, M11, M21, M33 e M44 passaram a descrever o que existe: tabela com RLS (`schema.ts`), acesso por `operations/store.ts` e prova de isolamento em `operations/tenant-isolation.test.ts`. Estado dos gates e decisões D-n não foram alterados. M4 passou de `fixture` a `parcial` (tabela `parcel`, só leitura), o que muda a contagem de `specs/README.md`.
