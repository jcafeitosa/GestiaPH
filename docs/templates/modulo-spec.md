---
id: "{{M<n>}}"
type: module-spec
title: "{{nome de domínio es-CO}}"
status: draft
version: 0.1.0
lang: pt-BR
audience: agent
human_use: none
owner_role: "{{time}}-C"
wave: "{{0|1|2|3}}"
depends_on: []
blocks: []
decisions: []
gates: []
pbr: "{{M<n>-<slug>.pbr.md}}"
requirements: "{{M<n>}}-R"
evidence_commit: "{{sha}}"
verified_at: "{{YYYY-MM-DD}}"
supersedes: []
---

# {{M<n>}} {{title}}

> AGENT: template conforme DOC-STD-001 (`docs/engineering/docs-agentes-padrao.md`). Copiar para `docs/specs/modulos/M<n>-<slug>.md`. Substituir todo `{{...}}`; apagar linhas `AGENT:` e linhas `EXAMPLE`. Headings: não renomear, não reordenar, não omitir. Seção sem conteúdo: manter só a linha `none` com motivo-código. Prosa narrativa proibida (DOC-P-01..16); regra só em linha de tabela com ID.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| EXAMPLE: cargos por unidad (cuota) | in | — | M8-S01 |
| EXAMPLE: cobranza judicial | out | M22 | D20 |
| {{item}} | {{in\|out}} | {{M<n>\|never\|—}} | {{SIT/DEC/lei}} |

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| EXAMPLE: G-TENANT | open | nenhuma tabela de produção sem RLS por tenant | docs/programa/critico-consolidado.md |
| {{G-...}} | {{open\|closed}} | {{o que exatamente não pode acontecer}} | {{path}} |
| none | not-applicable | — | — |

## 3. Partes, atores e permissões

> AGENT: matriz de partes nasce no PBR §3; aqui é a cópia normativa citada por ID. Nenhuma parte externa ao desenho. Incluir quem paga, quem é prejudicável, quem responde legalmente, regulador/auditor, agente IA (mandato/principal/orçamento) quando aplicável.

| parte | interesses | direitos | deveres | vê | decide | paga | contesta |
|---|---|---|---|---|---|---|---|
| EXAMPLE: residente propietario | estado de cuenta correto | ver e contestar cargo próprio | pagar cuota | own | acuerdo propio | cuota | cargo, com prova |
| {{parte}} | {{...}} | {{...}} | {{...}} | {{own\|tenant\|portfolio\|none}} | {{...}} | {{...\|none}} | {{o quê, canal}} |

| action | {{papel_1}} | {{papel_2}} | {{papel_3}} | agente_ia |
|---|---|---|---|---|
| EXAMPLE: ver estado de cuenta propio | own | deny | deny | deny |
| {{action}} | {{allow\|deny\|own\|approve}} | {{allow\|deny\|own\|approve}} | {{allow\|deny\|own\|approve}} | {{allow\|deny\|own\|approve}} |

## 4. Requisitos e regras

> AGENT: 1 comportamento observável por linha. `actor` nunca "sistema"/"usuário". Sem `source` = órfão. Sem `verify` = não fecha `ready`. Modal só `DEVE`/`NÃO DEVE`/`PODE`.

| id | modal | actor | trigger | behavior | effect | error | source | verify | state |
|---|---|---|---|---|---|---|---|---|---|
| EXAMPLE: M8-R001 | DEVE | api | POST /v1/cargos com unidad de outro tenant | rejeitar sem revelar existência | nenhum cargo criado; audit `cargo.create.denied` | 404 `cartera.unidad_no_encontrada` | M8-S03 | M8-AC001 | pending |
| {{M<n>-R<nnn>}} | {{DEVE\|NÃO DEVE\|PODE}} | {{papel/componente}} | {{evento/condição}} | {{comportamento}} | {{tabela/campo/evento}} | {{código+HTTP\|none}} | {{SIT/DEC/lei}} | {{AC-id ou comando}} | pending |

| entity | from_state | event | to_state | guard | actor |
|---|---|---|---|---|---|
| EXAMPLE: cargo | emitido | pago aplicado total | pagado | soma alocações = valor | api |
| {{entity}} | {{state}} | {{event}} | {{state}} | {{condição}} | {{actor}} |
| none | not-applicable | — | — | — | — |

## 5. Modelo de dados

> AGENT: schema normativo vive em migration + `packages/contracts`; aqui só contrato de dados. Toda tabela nova: `tenant_key` + policy RLS `TO gestiaph_app` (regra C). Migration: 1 turno por vez, slot do journal conferido ao vivo, nunca reservar número neste documento.

| table | pk | tenant_key | rls_policy | pii_class | retention | audit |
|---|---|---|---|---|---|---|
| EXAMPLE: cargo | id uuid | coproperty_id | TO gestiaph_app, tenant GUC | financial | 10 anos | audit_log M34 |
| {{table}} | {{pk}} | {{coluna\|none+motivo}} | {{policy}} | {{none\|contact\|financial\|sensitive}} | {{prazo+base}} | {{evento}} |
| none | not-applicable | — | — | — | — | — |

| column | type | null | default | constraint | source_req |
|---|---|---|---|---|---|
| {{table.column}} | {{type}} | {{yes\|no}} | {{default\|none}} | {{unique/check/fk}} | {{M<n>-R<nnn>}} |

## 6. API e contratos

| operationId | method_path | auth_role | request_schema | response | errors |
|---|---|---|---|---|---|
| EXAMPLE: aplicarPago | POST /v1/cartera/pagos/:id/aplicar | contador | contracts: AplicarPagoInput | 200 AplicarPagoOutput | 404 cartera.pago_no_encontrado; 409 cartera.saldo_insuficiente |
| {{operationId}} | {{METHOD /v1/...}} | {{papel}} | {{contracts: Schema}} | {{status Schema}} | {{status domínio.erro}} |
| none | not-applicable | — | — | — | — |

| ui_key | es-CO | contexto |
|---|---|---|
| {{modulo.tela.campo}} | {{texto visível es-CO}} | {{tela/estado}} |
| none | not-applicable | — |

## 7. Integrações, eventos e notificações

> AGENT: evento sem consumidor declarado = defeito. Notificação: canal único SAC (D21), WhatsApp Baileys (D6) com opt-in/opt-out por tipo e teto; declarar os dois. Pagamento de terceiro nunca pelo app (só campo de dados de pagamento + comprovante + confirmação).

| event | direction | producer_consumer | idempotency_key | channel | opt_in |
|---|---|---|---|---|---|
| EXAMPLE: cartera.cargo.creado.v1 | emits | M8 → M74 | cargo_id | sac+push | por tipo |
| {{dominio.entidade.verbo.v1}} | {{emits\|consumes}} | {{M<n> → M<n>}} | {{chave}} | {{sac\|push\|email\|none}} | {{regra}} |
| none | not-applicable | — | — | — | — |

## 8. Requisitos não funcionais e jurisdição

| metric | limit | unit | measurement |
|---|---|---|---|
| EXAMPLE: p95 POST /v1/cartera/pagos | ≤400 | ms | teste de carga nomeado |
| {{metric}} | {{número}} | {{unit}} | {{comando/método}} |

| jurisdição | regra | fonte legal | req |
|---|---|---|---|
| CO | {{regra}} | {{ley/artículo}} | {{M<n>-R<nnn>}} |
| {{país\|multi-país}} | {{variação ou not-applicable}} | {{fonte}} | {{req}} |

## 9. Estado real no repo

> AGENT: evidência = `path:símbolo` + `evidence_commit` do frontmatter. Fixture/mock/stub marca `fixture`, nunca conta como implementação. Divergência spec×código = linha `drift` + backlog, nunca correção silenciosa.

| req_id | state | evidence_path_symbol | test_id |
|---|---|---|---|
| EXAMPLE: M8-R001 | spec-only | none | none |
| {{M<n>-R<nnn>}} | {{spec-only\|fixture\|parcial\|real\|drift}} | {{path:símbolo\|none}} | {{nome do teste com ID\|none}} |

| completude | valor |
|---|---|
| requisitos done/total | {{n/N (x%)}} em {{YYYY-MM-DD}} |

## 10. Critérios de aceite e testes

> AGENT: cobertura mínima: 1 cross-tenant, 1 cross-persona por papel `deny` da §3, 1 por situação PBR, 1 contestação por parte prejudicável, 1 offline/sem-smartphone se o fluxo afeta essa parte. `given` = seed nomeado, nunca "dado um usuário". Nome do teste contém o ID do requisito (DOC-ID-05).

| id | req | persona | given_seed | when | then_assert | command | expect |
|---|---|---|---|---|---|---|---|
| EXAMPLE: M8-AC001 | M8-R001 | residente propietario (tenant B) | seed-cartera-v1 | POST /v1/cargos com unidad do tenant A | 404; 0 cargos criados; audit presente | `bun test apps/api/src/modules/cartera -t "M8-R001"` | exit 0 |
| {{M<n>-AC<nnn>}} | {{req}} | {{persona}} | {{seed}} | {{1 ação}} | {{asserção observável}} | {{comando §5.3 do padrão}} | {{exit+saída}} |

| seed | conteúdo | idempotente | idioma |
|---|---|---|---|
| {{seed-<modulo>-v1}} | {{personas e estados cobertos, incl. prejudicada}} | yes | es-CO |

| persona | aceite_executado | data | executor | resultado |
|---|---|---|---|---|
| {{persona da §3}} | {{yes\|no}} | {{YYYY-MM-DD\|—}} | {{champion}} | {{pass\|fail+AC-id}} |

## 11. Decisões

| id | decision | applies_to | state |
|---|---|---|---|
| EXAMPLE: D22 | comissão só como fatura declarada, nunca retenção | M8-R0xx | applied |
| {{D<n>}} | {{1 linha}} | {{reqs}} | {{applied\|pending-julio}} |
| none | not-applicable | — | — |

## 12. Perguntas abertas

> AGENT: só pergunta que bloqueia ou muda comportamento. Toda pergunta tem dono, o que bloqueia e comportamento padrão até responder. Pergunta bloqueante aberta impede `ready`. Decisão só de Julio: pick único + recomendação.

| id | question | owner | blocks | default_until_answered | recommendation |
|---|---|---|---|---|---|
| {{M<n>-Q<nn>}} | {{pergunta fechada}} | {{papel\|julio}} | {{reqs/backlog}} | {{comportamento seguro}} | {{pick recomendado}} |
| none | not-applicable | — | — | — | — |

## 13. Riscos e dependências

| risk | trigger | impact | mitigation_req |
|---|---|---|---|
| {{risco}} | {{condição observável}} | {{dano mensurável}} | {{M<n>-R<nnn>\|gate}} |
| none | not-applicable | — | — |

## 14. Fora de escopo

| item | owner | reason |
|---|---|---|
| EXAMPLE: reporte a centrales de riesgo | never | sem base legal aprovada |
| {{item}} | {{M<n>\|never}} | {{motivo-código ou DEC}} |

## 15. Backlog executável

> AGENT: 1 linha = 1 PR mergeável. `migration_slot`: `next-journal` (conferir ao vivo na execução), nunca número fixo. Ordem = dependências primeiro. PR cita IDs; merge squash; branch apagada.

| id | reqs | deps | migration_slot | size | verify |
|---|---|---|---|---|---|
| EXAMPLE: M8-B001 | M8-R001..R004 | M2, G-TENANT | next-journal | M | `bun test apps/api/src/modules/cartera -t "M8-R"` |
| {{M<n>-B<nnn>}} | {{reqs}} | {{IDs/gates}} | {{next-journal\|none}} | {{S\|M\|L}} | {{comando}} |
