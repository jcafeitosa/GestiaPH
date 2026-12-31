---
title: ADR-035 — Analytics Visión 360: fatos agregados com RLS, projetores sobre M73 e predição determinística
status: accepted
decision_date: 2026-12-10
decided_by: CEO (coordenador), por instrução de Julio Cezar (decisão executada por System Designer GestiaPH per regra Julio 16/12; Crítico reavalia em PR). Revogável por Julio.
locale: pt-BR
---

# ADR-035: Analytics Visión 360 (M75)

## Contexto

- Julio pediu que administradora e condomínio tenham o máximo de métricas possível, para entender, prever e antecipar problemas (olhar 360).
- Isolamento entre tenants é inegociável (ADR-001). Materialized views do Postgres não aplicam RLS.
- `event_store` (ADR-024) existe; o relay do outbox é do F4 (#197); catálogo de eventos e notificações é o ADR-034 (M73/M74, em redação pelo CTO). Hoje nenhum módulo de domínio emite evento de negócio.
- Ecossistemas distintos: administradora (carteira), copropiedad, plataforma, residente.
- Predição tem de ser explicável, auditável e barata; LLM é M42 `AiRun` sobre M19 `LlmProvider`.

## Decisão

1. **Fatos pré-agregados em tabelas comuns** `analytics_fact_daily` (+ cobertura e idempotência) com `ENABLE` e `FORCE ROW LEVEL SECURITY` por `coproperty_id`. Proibido usar materialized view para dado de tenant.
2. **Entrada híbrida:** projetores registrados no relay do outbox (por prefixo de tipo, at-least-once, idempotentes por `event_id`) para fatos de fluxo; coletores de foto diária para estado; reconciliador noturno que recomputa a janela recente da fonte e corrige divergência.
3. **Carteira da administradora por política RLS** sobre `coproperty_management` ativo (`app.management_company_id`), não por filtro de aplicação. Só leitura. Depende de #241.
4. **Sem PII** em fato, evento analítico e evidência de alerta. Dimensões só enumerações e `space_node_id`. Supressão de célula com n < 5.
5. **Predição em duas camadas:** (a) modelos estatísticos determinísticos versionados com backtesting e histórico mínimo; (b) LLM apenas para narrativa e perguntas via ferramenta `get_metric` sob RLS, com checagem numérica das afirmações. LLM nunca calcula nem decide.
6. **Alertas** por regras (limiar, anomalia, previsão) com dedupe e cooldown, emitindo `analytics.insight.alert.raised.v1` para M74.
7. **Benchmark entre organizações só opt-in**, coorte k ≥ 5 copropiedades e ≥ 3 administradoras, sem min/max. Sem opt-in, só histórico próprio e carteira própria.
8. **Proibido** predição ou score individual de pessoa (trabalhadores, residentes). Score por unidad é M58 e fica fora; M75 só consome seu agregado.
9. **Cada módulo é dono de seu emissor**; "emite os eventos do catálogo M75 + teste de contrato sem PII" entra na DoD de módulo.
10. Dinheiro `bigint` `amount_minor`; razões em bps inteiros; dia lógico no fuso da copropiedad (pacote de país).

## Alternativas consideradas

- **Materialized views / views com `security_invoker`:** rejeitado como padrão. Refresh bypassa RLS ou é lento; fatos incrementais são mais baratos e auditáveis.
- **Warehouse separado (ClickHouse, BigQuery) com CDC:** rejeitado nesta fase. Nova superfície de isolamento, custo operacional, sem necessidade na escala atual. Reavaliar quando fatos passarem de ~50 M linhas ou p95 de leitura estourar; a camada de leitura atrás de `/v1/analytics/*` permite trocar o armazenamento.
- **TimescaleDB:** extensão não validada no stack e sem RLS nativa melhor que Postgres puro. Reavaliar com particionamento por mês.
- **Consulta direta às tabelas de domínio em tempo real:** acopla M75 aos esquemas de todos os módulos e degrada o OLTP. Rejeitado.
- **Predição só por LLM:** não reproduzível, caro, risco de alucinação numérica. Rejeitado.
- **Benchmark global por padrão:** viola "nunca cruzar organizações" sem consentimento. Rejeitado.

## Consequências

- Positivas: isolamento por construção, números reproduzíveis, custo baixo, painel útil já com tabelas existentes (PQRS, OT, reservas, paquetes, visitantes, segurança).
- Negativas: depende de os módulos emitirem eventos (maior risco); tabela de fatos cresce (retenção de 5 anos, D-2); reconciliação exige manter fórmulas em dois lugares (evento e fonte), mitigado por testes de paridade.
- Custos de IA limitados pelo orçamento por tenant do M19.

## Emenda pós-debate (2026-12-10)

Critic, system-designer e solutions-architect revisaram. Mudanças: fatos combináveis por `agg` (soma, último, razão, histograma), tabela particionada por mês desde o PR1 e `analytics_metric_latest`; projetores comutativos com DLQ e replay por janela (o `seq` não é ordem de commit); carteira por contexto próprio `app.portfolio_scope` com `coproperty_id` zerado e vínculo `ACTIVE`; motor de regras em código com tabela só de parâmetros; erro de backtest sMAPE/MASE com bloqueio de alerta; Visión 360 como shell do M14; benchmark com limite de 40 % por administradora; rotação de equipe atrás de flag. Detalhe em §11 da spec. Removido o gatilho de 50 M linhas e a opção de foto sem prioridade de fonte. M73, M74 e ADR-034 ainda não existem no repo; este ADR depende deles.

## Não decidido

- Particionamento e retenção definitiva dos fatos (D-2 provisório).
- Se coletores de foto leem vistas `analytics_source_*` do módulo dono ou tabelas diretas com GRANT mínimo (decide-se por módulo no PR de domínio, com revisão de segurança).
