---
modulo: M75
estado: parcial
completude: 30
dono: ARQ
prioridade: P1
---

# M75 Visión 360: analytics, benchmarks y predicción (spec técnica, rascunho)

> **Estado auditado (2026-12-12):** `parcial` · 30% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). Core FORCE RLS mergeado (0103); sem projectors/telas/benchmark/predição; alertas dependem M74. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.
> **Estado honesto:** núcleo mergeado (0103) sem debate/`pronto`; continua proposta até o debate. Fronteira M14×M75 pendente de decisão. Projectors dependem da adesão ao M73; alertas, do M74.

Estado de preparação: `documentado` (rascunho para debate). Estado de evidência: `spec-only`.
Origem: pedido do Julio em 2026-12-10: "tanto a administradora quanto o condomínio devem contar com o máximo de métricas e informações possíveis, para entender como o condomínio funciona, prever situações, antecipar problemas e gerenciar melhor; o sistema deve ter um olhar 360". Módulo proposto pelo CEO delegado (revogável por Julio).
Estende: M14 (shells e widgets), M37 (uso e observabilidade técnica), M58 (score de mora por unidad), M42/M19 (agentes e LLM). Consome: M73 (eventos), publica em M74 (notificações). M73, M74 e ADR-034 estão em redação pelo CTO e ainda não existem no repo; M73/M74/M75 ainda não estão no catálogo de módulos (o CEO registra).
Catálogo de métricas: [M75-catalogo-metricas.md](M75-catalogo-metricas.md). ADR: [ADR-035](../../architecture/adr/ADR-035-analytics-vision-360.md).

Gates: G-TENANT (FORCE RLS em todas as tabelas `analytics_*`), G-OBS-DASHBOARD (auditoria de leitura, herdado de M14 RN-8), G-IA (predições via AiRun), G-DPA-ANALYTICS (novo, proposto: finalidade e minimização de dados agregados, Ley 1581) `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.

## 1. Escopo

Entra:
- Camada analítica única por copropiedad (`coproperty_id`) alimentada por eventos de domínio (M73) e por fotos diárias de estado, com visão agregada para a administradora (carteira) e visão isolada para cada copropiedad.
- Catálogo versionado de métricas (≈110) cobrindo: cartera e finanças, acesso e portería, reservas, manutenção, PQRS e convivência, segurança e Frigate, Wi-Fi, pessoal, governança, fornecedores, comunicações e engajamento, documentos e compliance, ocupação e unidades.
- Tendências (7/30/90 dias, ano contra ano), comparação com o próprio histórico, comparação entre copropiedades da mesma carteira (administradora) e benchmark anônimo opt-in.
- Predição: mora (nível agregado), custo e execução de orçamento, falhas de manutenção por classe de ativo, incidentes de segurança, volume de PQRS, rotação de equipe (só agregado), risco de perder o contrato de uma copropiedad (administradora) e churn SaaS (plataforma).
- Alertas precoces (regras de limiar, anomalia e previsão) entregues via M74.
- Narrativa e pergunta em linguagem natural ("¿por qué subió la mora?") via M42 AiRun sobre M19 LlmProvider, só sobre agregados.
- Telas shadcn dashboard-01 (estilo livekit.com), tema dark/light/system, español Colombia.

Não entra:
- Score de mora por unidad (M58) nem qualquer perfil de pessoa. M75 só lê o agregado que M58 publica.
- Predição individual de rotação de trabalhadores (proibida, ver RN-6).
- Telemetria técnica da plataforma (M37). M75 não é APM.
- BI livre (SQL ad hoc) para o cliente. Só métricas do catálogo.
- Exportação de dado nominal. Exportação só de agregados, auditada.

## 2. Ecossistemas e visibilidade (inegociável)

| Superfície | Rota | Quem | O que vê | Chave de escopo |
| --- | --- | --- | --- | --- |
| Copropiedad | `/admin/vision-360` | admin_ph, coordinador | todas as métricas da própria copropiedad | `coproperty_id` |
| Consejo | `/consejo/vision-360` | consejo, revisor fiscal (leitura) | subconjunto: finanzas, mora agregada, PQRS, mantenimiento, seguridad (sem detalhe de pessoa) | `coproperty_id` |
| Administradora | `/director/vision-360` | director | carteira: ranking, comparativo, mapa de calor, alertas por copropiedad, previsões; drill-down abre a vista da copropiedad (mesmo RLS) | `management_company_id` via `coproperty_management` ativo |
| Plataforma | `/plataforma/analitica` | platform_operator, finance | métricas do próprio negócio SaaS (M59–M63) e saúde agregada de tenants sem dado de conjunto (M14 RN-4) | L0, tabelas `platform_*` |
| Residente | (fora) | residente | só o próprio saldo e unidade (M14 W-E1). Nada de Visión 360 | — |

Regras:
- RN-0 (relação com M14): Visión 360 é um **shell registrado no M14**; cada cartão é um widget M14 (`W-V*`) lendo `analytics_*`. Permissão por `dashboard_widget_grant` e limiares verde/amarelo/rojo por `dashboard_sla_target` (sem tabela paralela). Widgets operativos DB-A/B continuam lendo a fonte; W-D1 passa a ler `cartera.*` quando existir. Evento de uso é o `dashboard_event` (`widget_viewed`) do M37. KPIs técnicos (dispositivo offline, NAS offline, uptime de câmera) ficam no M14 DB-B operacional, não no catálogo M75 (M37 RN-9).
- RN-1: nunca cruzar organizações. Uma administradora nunca lê copropiedad que não tenha vínculo ativo; uma copropiedad nunca lê outra; a plataforma nunca lê métricas de conjunto (só contagens e saúde agregada de tenants, via tabelas `platform_*`).
- RN-2: benchmark entre organizações só com opt-in explícito, coorte com no mínimo 5 copropiedades de no mínimo 3 administradoras distintas (ou 5 independentes), faixa de tipologia (M67) e tamanho, sem identificação e sem exposição de mínimos e máximos. Sem opt-in não há benchmark externo, só o histórico próprio e a carteira própria. `[D-1, DECIDIDO-CEO provisório]`.
- RN-3: célula pequena. Qualquer métrica derivada de pessoas em segmento com menos de 5 unidades ou 5 pessoas retorna `suprimido` (evita reidentificação em copropiedades de 8 casas).
- RN-4: sem PII. Nada de nome, documento, placa, MAC, IP, `person_id` ou `unit_id` em `analytics_*` nem no payload dos eventos analíticos. Dimensões permitidas: enumerações (categoria, prioridade, estado, canal), `space_node_id` de área comum (M67), torre/bloco, faixa de tempo, `vendor_class`.
- RN-5: dinheiro em `bigint` `amount_minor` (centavos COP) com `currency`. Razões em basis points inteiros (`bps`). Tempos em segundos inteiros. Nada de `float` em fato.
- RN-6: pessoas. Métricas de trabalhadores (M52, M39, M72) só em agregado de equipe com n ≥ 5 e nunca por indivíduo; a previsão de rotação é de equipe/função, não de pessoa. Nenhum score individual. Fonte: perfilagem laboral é risco alto de Ley 1581 e de dignidade do trabalho `[RESOLVIDO-PROVISÓRIO]`.
- RN-7: toda leitura de métrica sensível (cartera, pessoal, segurança) gera `DashboardWidgetViewed` (M14 RN-8) para M37.
- RN-8: análise nunca decide. Alerta e predição informam; não bloqueiam acesso, serviço ou cobro (alinhado a M58). Qualquer ação derivada exige humano.
- RN-9: dia lógico em fuso da copropiedad (pacote de país), não em UTC nem `America/Bogota` fixo no código.
- RN-10: cada número tem proveniência: versão da definição, janela, `computed_at`, cobertura de dados ("cobertura 92%: Wi-Fi sin datos 8 días"). Dado ausente nunca vira zero; vira `sin_datos`.

## 3. Arquitetura

```
 módulos (M1..M72)              M73 event_store + relay            M75 analytics
 ───────────────               ───────────────────────            ────────────────────────────────
 emitem eventos 4 segmentos ─▶  event_store (RLS, imutável)  ─▶    projectors (idempotentes)  ─┐
 + tabelas de estado ─────────────────────────────────────────▶    snapshot collectors (diário)├▶ analytics_fact_daily
                                                                    reconciler (noturno, recomputa)┘     │
                                                                                                          ▼
                                       forecast engine (estatístico, determinístico) ─▶ analytics_forecast
                                       rule engine (limiar/anomalia/previsão)        ─▶ analytics_insight ─▶ evento ─▶ M74
                                       narrativa/NL (M42 AiRun ▸ M19 LlmProvider; ferramenta get_metric com RLS)
                                       API /v1/analytics/* ─▶ web (dashboard-01)
```

Decisões-chave (detalhe e alternativas no ADR-035):
0. **Entrada pelo relay do outbox (#197).** Projetores registram handler por prefixo de tipo no registro do relay (entrega at-least-once, ordem por stream), nunca por polling de `published_at` (o relay é o dono do campo). Idempotência por `event_id`. Quando o NATS por organização entrar (ADR-032 S4) o contrato do handler não muda. Envelope e nomes seguem ADR-020 e o ADR-034 (M73/M74).
1. **Tabelas comuns com FORCE RLS, não materialized views.** Materialized view não aplica RLS; seria vazamento entre tenants. Fatos pré-agregados em `analytics_fact_daily`.
2. **Dois caminhos de entrada, uma verdade.** Eventos (M73) para fatos transacionais; fotos diárias para estados (saldo, ocupação, ativos). O reconciliador recomputa a janela dos últimos N dias da fonte e compara; divergência abre alerta interno e corrige. Evento perdido não corrompe o número por mais de 24 h.
3. **Idempotência** por `(projector, event_id)` em `analytics_applied_event`. Reprocessamento seguro; replay para backfill.
4. **Carteira por política RLS e contexto próprio.** Novo `withPortfolioContext` seta `app.portfolio_scope` (derivado do token, papel `director`, nunca do corpo da requisição) e **zera `app.coproperty_id`**. Rotas `/admin` e `/consejo` nunca recebem `portfolio_scope`, então um admin de copropiedad gerida não lê as irmãs. Política: `coproperty_id = nullif(current_setting('app.coproperty_id',true),'')::uuid OR coproperty_id = ANY ((select analytics_portfolio_ids()))`, com `analytics_portfolio_ids()` `STABLE` devolvendo os vínculos `status='ACTIVE' and ended_at is null` (índice parcial `(management_company_id, coproperty_id) WHERE status='ACTIVE'`). `SUSPENDED` e `TRANSFERRING` cortam a leitura; ver §11 (M31). Depende da correção de RLS do `coproperty_management` (PR #241, migração 0074, vai à frente da fila). M75 só lê `coproperty_management`, nunca cria vínculo e do teste cross-tenant (PR #229).
5. **Predição em duas camadas.** (a) Estatística determinística, explicável, versionada e com backtesting (EWMA, Holt-Winters/ETS, sazonal ingênuo, Poisson/binomial negativa, CUSUM, Weibull para falhas). (b) LLM só para texto e perguntas, nunca calcula; afirmações numéricas são conferidas contra o retorno da ferramenta antes de exibir. Toda execução é `AiRun` com orçamento por tenant (M19).
6. **Mínimo de histórico.** Predição só com histórico mínimo por modelo (ex.: 6 meses mora, 12 meses sazonalidade); abaixo disso, `sin_historial` e só tendência descritiva.
7. **Cada módulo é dono do seu emissor.** DoD de módulo passa a exigir: eventos do catálogo M75 emitidos na mesma transação (`appendEvents`) e teste de contrato do payload. M75 não lê tabela de outro módulo por SQL direto; usa eventos ou a vista `analytics_source_*` mantida pelo módulo dono (segurança: `SECURITY INVOKER`, sujeita a RLS).

### Eventos analíticos próprios (4 segmentos + .vN)

- `analytics.metric.window.recomputed.v1` (reconciliação corrigiu janela)
- `analytics.forecast.run.completed.v1`
- `analytics.insight.alert.raised.v1`, `analytics.insight.alert.resolved.v1`
- `analytics.benchmark.cohort.published.v1` (plataforma)

Payload só com chaves de métrica, janela, valores agregados e ids de insight. Nunca PII.

## 4. Modelo de dados (nomes planejados; migrações itens 41 (núcleo) e 42 (forecast/alertas) da fila do CTO em #226, alvos 0123 e 0124; número e `when` definidos pela ordem de merge)

Todas as tabelas tenant: `coproperty_id uuid not null`, RLS `ENABLE` e `FORCE`, grant mínimo a `gestiaph_app`, `current_setting('app.coproperty_id')` com `nullif` (padrão 0006/0016).

- `analytics_metric_def` (catálogo global, sem tenant; carregado por seed versionado): `key`, `version`, `domain`, `unit` (`count|minor|bps|seconds|ratio_bps`), `kind` (`flow|gauge|rate`), `audience_min_role`, `sensitivity` (`normal|sensitive`), `min_cell`, `formula_ref`, `owner_module`.
- `analytics_fact_daily`: `(coproperty_id, metric_key, day, dim_key)` PK; `value bigint`, `denominator bigint null`, `n bigint`, `source` (`event|snapshot|reconcile`), `def_version`, `computed_at`. Índice `(coproperty_id, metric_key, day desc)`. Sem partição inicial; particionar por mês quando passar de ~50 M linhas.
- `analytics_applied_event`: `(coproperty_id, projector, event_id)` PK.
- `analytics_coverage`: `(coproperty_id, metric_key, day, state)`, estado `ok|partial|sin_datos|suprimido`.
- `analytics_forecast` (migração 2): `coproperty_id`, `metric_key`, `model`, `model_version`, `horizon_days`, `points jsonb` (valor e intervalo 80%), `backtest_error_bps`, `history_days`, `ai_run_id null`, `generated_at`.
- `analytics_insight_rule` (migração 2): regra global versionada + sobrescrita por copropiedad (`threshold`, `cooldown`, `channels`, `audience`).
- `analytics_insight` (migração 2): `rule_key`, `severity`, `state` (`open|ack|snoozed|resolved`), `dedupe_key`, `evidence jsonb` (só agregados), `first_seen`, `last_seen`, `ack_by`.
- `analytics_benchmark_cohort` (plataforma, sem tenant, `SECURITY DEFINER` write-only para o job): percentis por coorte, `k` mínimo imposto por `CHECK`.
- Consentimento: `analytics_benchmark_optin (coproperty_id, management_company_id null, granted_at, granted_by)`.

Eventos de uso (M37) reutilizam `DashboardWidgetViewed`.

## 5. API (planejada; contrato OpenAPI versionado)

- `GET /v1/analytics/metrics?keys=&from=&to=&grain=day|week|month&dim=` (copropiedad ativa).
- `GET /v1/analytics/overview` (cartão por domínio: valor, variação, estado, cobertura).
- `GET /v1/analytics/portfolio/metrics?...&coproperty_ids=` (administradora; só vínculos ativos; lista nominal de copropiedades é dado dela).
- `GET /v1/analytics/forecasts?metric=`; `GET/PATCH /v1/analytics/insights` (listar, reconhecer, adiar).
- `POST /v1/analytics/ask` (NL via M42; devolve texto, métricas citadas e `ai_run_id`).
- `GET /v1/analytics/benchmark?metric=` (só com opt-in).
Erros: 403 `forbidden_coproperty`, 409 `insufficient_history`, 422 `suppressed_small_cell`.

## 6. Índice de salud 360 (explicável)

Por domínio, estado `verde|amarillo|rojo|sin_datos` por limiares do catálogo (padrão da COO: SLA walk-in ≤ 3 min, paquete ≤ 48 h, OT emergencia ≤ 2 h etc., M14 RN-6) e sobrescrevíveis por copropiedad. Índice composto 0–100 é opcional, sempre exibido com fatores e pesos editáveis pela administração; não existe ranking público de copropiedades.

## 7. Entrega em PRs (nada de MVP: módulo completo)

1. PR0 docs: spec, ADR-035, catálogo, matriz de gaps (este PR).
2. PR1 migração core `analytics_*` + RLS FORCE + política de carteira + testes cross-tenant e de carteira.
3. PR2 framework de projetores sobre M73 (idempotência, replay) + domínios com tabelas já existentes (PQRS, OT, reservas, paquetes, visitantes, seguridad, Frigate).
4. PR3 coletores de snapshot e reconciliador noturno + cobertura.
5. PR4 API de leitura + OpenAPI + RBAC por métrica + `DashboardWidgetViewed`.
6. PR5 UI `/admin/vision-360` (dashboard-01).
7. PR6 UI `/director/vision-360` (carteira, comparativo, mapa de calor) e `/consejo/vision-360`.
8. PR7 motor de predição + backtesting + migração 2.
9. PR8 regras de alerta e integração M74.
10. PR9 narrativa e pergunta natural (M42/M19), verificação numérica.
11. PR10+ projetores por módulo à medida que cada módulo emite (finanzas/cartera, Wi-Fi, pessoal, governança, fornecedores, comunicações, documentos).
12. PR11 benchmark opt-in. PR12 analítica da plataforma (L0). PR13 carga, performance e hardening.

## 8. Critérios de aceite (por PR de domínio)

- Teste cross-tenant: A→B retorna zero linhas em cada tabela; carteira só enxerga vínculos ativos; vínculo revogado corta o acesso no mesmo dia.
- Teste de contrato: payload do evento sem PII (lint de schema) e nome com 4 segmentos + `.vN`.
- Reprocessar o mesmo evento 2× não altera o fato.
- Reconciliador detecta e corrige divergência semeada.
- Backtesting publicado por modelo; modelo abaixo do limiar de erro não gera alerta.
- p95 de leitura de `overview` < 300 ms com 10 000 copropiedades sintéticas e 2 anos de dados.

## 9. Decisões

- D-1 (benchmark opt-in, k ≥ 5 e ≥ 3 administradoras): `[DECIDIDO-CEO 2026-12-10, revogável]` proposta; confirmar com CEO.
- D-2 (retenção de fatos agregados: 5 anos; eventos seguem a retenção de M73): proposta `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- D-3 (sem predição individual de pessoas): proposta firme.
- D-4 (LLM só narra, nunca calcula): proposta firme.
- D-5 (limiar mínimo de histórico por modelo): proposta com valores no catálogo.
- D-6 (ADR-035; migrações itens 41 e 42, número e `when` no turno de merge): CTO, confirmado.

## 10. Riscos

- Maior risco é de dados, não de código: quase nenhum módulo emite evento hoje (ver matriz de gaps no catálogo). Sem emissor, a métrica fica `sin_datos`.
- Dependência do M73 e de #197 (relay), #241 e #229 (RLS de carteira), #244 (LlmProvider), M74.
- Reidentificação em copropiedades pequenas (RN-3).
- Predição ruim gera falso alarme e desconfiança: backtesting obrigatório e alertas com `explicación` e `cobertura`.

## 11. Resultado do debate (critic, system-designer, solutions-architect; 2026-12-10)

Os três revisores (Sonnet 5.5) deram parecer. Mudanças adotadas neste desenho; tudo é obrigatório antes do PR1 e vira critério de aceite.

**Isolamento e privacidade**
- Carteira: ver §3 item 4 (contexto próprio, GUC zerado, vínculo `ACTIVE` sem `ended_at`). Testes: admin da copropiedad A com `management_company_id` forjado ou legítimo não lê a irmã B; `SUSPENDED` e `TRANSFERRING` cortam; 403 nunca revela existência (resposta vazia).
- M31 (cambio de administradora): o histórico analítico pertence à copropiedad (`coproperty_id` estável). A saliente perde a leitura no cutover (recomendação, vai ao CEO); a entrante herda. `portfolio.*`, `contract_risk` e insights de carteira não migram. O opt-in de benchmark é revalidado no cutover. Analytics entra no inventário do M31.
- Reidentificação: supressão na leitura **e complementar** (não permitir recuperar célula por diferença entre total e subtotais), `min_cell` por métrica sensível, `dim=` só combinações do catálogo (whitelist em `analytics_metric_def.dims`), resposta suprimida sem expor `n`. Fato guarda `n_events` e, só em métricas de foto, `n_distinct_units`; RN-3 aplica-se a métricas de foto. Métricas por unidade em copropiedad < 20 unidades (ex.: `delinquent_units_bps`) só aparecem como faixa (`bajo|medio|alto`).
- Benchmark: limite de 40 % de participação por administradora na coorte, `CHECK (k >= 5 AND orgs >= 3)`, arredondamento, sem min/max. Revogar opt-in retira a copropiedad dos percentis seguintes. Job com role dedicada `analytics_benchmark_job`, `SECURITY DEFINER` com `search_path` fixo e teste de que nunca grava `coproperty_id`. É o único ponto que cruza organizações e é auditado.
- Pessoal (RN-6): n mínimo por **função** (não por equipe). Funções com menos de 5 pessoas (administrador, contador, consejo) não entram em rotação nem ausência; só custo agregado de equipe. Sem predição de rotação até o parecer jurídico de G-DPA-ANALYTICS; fica atrás de feature flag desligada `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- Enforcement de PII: schema por tipo de evento analítico (allowlist de chaves) validado no emissor e no projetor; lint de CI sobre `evidence` e `points`. Ferramenta de IA `get_metric` devolve só agregados, nunca texto livre; checagem numérica tolera arredondamento.
- DSAR vs. retenção: fatos são agregados sem titular; o parecer jurídico confirma que não há dado pessoal. Se houver exceção, o fato é recomputado da fonte.

**Modelo e processamento**
- Fato combinável: `analytics_metric_def.agg` ∈ `sum|last|ratio|hist|sketch`. Tempos: `sum_seconds` + `n` (média) e histograma de buckets fixos aditivo (`dim_key='b<edge>'`) para p90; p90 semanal/mensal sai do histograma somado, nunca de p90 de p90. Gauge: grão maior usa último valor. Razão: numerador e denominador somados separadamente.
- `dim_key text not null default ''` (nunca NULL), `CHECK (dim_key ~ '^[a-z0-9_:.=,\-]{0,64}$')`, forma canônica `chave=valor` ordenada. `access.visits_by_hour` e similares vão para `analytics_fact_hourly` (retenção 90 dias), não para o fato diário.
- Escrita: `INSERT INTO analytics_applied_event ... ON CONFLICT DO NOTHING RETURNING 1` e `INSERT ... ON CONFLICT DO UPDATE SET value = f.value + EXCLUDED.value` na **mesma transação**. `applied_event` ganha `applied_at` e purge de 90 dias; PK `(projector, event_id)`.
- Ordem: `event_store.seq` não é ordem de commit; projetores são **comutativos** (soma/contagem por `event_id`), nunca dependem de ordem global. Replay lê por janela com lag de segurança (1 min), não por cursor de `seq`. Contrato entra no ADR-034 pedido ao CTO.
- Poison pill: `analytics_projector_dlq (projector, event_id, attempts, error)`; falha de um tenant não bloqueia os outros. Handler roda sob contexto do tenant do evento.
- Reconciliador versus projetor: `pg_advisory_xact_lock(coproperty, day)` nos dois; reconciliador escreve valor absoluto; fato corrigido grava `computed_at` e linha em `analytics_fact_revision` (valor anterior), alertas já enviados guardam o valor visto. Evento tardio fora da janela é aplicado e abre alerta interno.
- Fonte da verdade por métrica: `source_of_truth` (`event|snapshot`) em `metric_def`; o outro só valida. Coletor de foto roda por fuso, após o fechamento do dia local de cada copropiedad; falha grava `sin_datos`, nunca repete o valor de ontem.
- Fuso: `day = (occurred_at AT TIME ZONE tz)::date`, `tz` com histórico `analytics_coproperty_tz(valid_from)`. Teste de borda 23:59:59 e 00:00:00.
- Versão de fórmula: `v2` recalcula a série inteira em tabela sombra e troca atômica por partição. Nunca misturar versões numa série. Sem "v2 sem reescrever histórico".
- Carga e armazenamento: `analytics_fact_daily` **particionada por mês** (`RANGE (day)`) desde o PR1; retenção por `DROP PARTITION`; só a PK como índice de leitura (`coproperty_id, metric_key, day, dim_key`); `analytics_metric_latest (coproperty_id, metric_key, dim_key)` mantida no upsert para o `overview` bater 300 ms; teste de carga 10 000 × 2 anos já antes do PR4, com estimativa de tamanho no PR1. O gatilho de "50 M linhas" do ADR é removido.
- `event_store`: precisa de índice `(coproperty_id, type, occurred_at)` e plano de particionamento (hoje "não decidido" no ADR-024) antes do backfill. Pedido ao CTO como pré-requisito do PR2.
- Backfill: métricas de foto reconstroem de tabelas fonte onde há `created_at`; métricas só por evento começam do zero e declaram `history_days`. Predição respeita o histórico mínimo.
- Motor de regras: **código versionado + tabela só de parâmetros** (`threshold`, `cooldown`, `channels`), sem DSL. `UNIQUE (coproperty_id, rule_key, dedupe_key) WHERE state <> 'resolved'`. Avaliação em job por tenant com orçamento de tempo, fora do caminho do projetor. Anomalia exige 2 ciclos sazonais.
- Predição: erro de backtest por **sMAPE/MASE** (nunca MAPE, séries com zero), limiar por modelo e por série: sMAPE ≤ 30 % para recaudo e orçamento, MASE < 1 (melhor que ingênuo) para os demais; abaixo disso a previsão sai marcada `baja confianza` e **não gera alerta**. Grava `input_hash` e `def_version`. Série `sin_datos` não é interpolada. A previsão de mora funciona sem M58; M58 é regressor opcional quando publicar o contrato do agregado. `portfolio.contract_risk` é heurística com pesos visíveis, rotulada "heurística", não previsão.
- API: paginação por cursor em `portfolio`, `as_of`/`ETag`, supressão por ponto (`state`), não por requisição.

**Catálogo (correções)**
- Unidades: `days` nas métricas de dias; `ratio_x100` e `bytes` como unidades próprias; `mttr` usa soma+n (média) e `p90` via histograma. `units.total` e `units.occupied_bps` separadas. `pqrs.overdue_bps` = fora do prazo ÷ abertas no período de referência. Ocupação de reserva: manutenção reduz a disponibilidade. Faixas de aging referenciam M8 D-1/D-2 (não o D-2 deste doc).
- `T+` sem migração na `main` reclassificado para `S` até o PR mergear. `engagement.active_residents_bps` e `payments.failure_rate_bps`: `session` e `wompi_webhook_events` são L0; passam a depender de evento M2 `access.session.login.registered.v1` (tenant) e métrica de plataforma separada `platform.payments_failure_bps`.
- Prefixo `platform.*` para o ecossistema da plataforma; `/plataforma/analitica` **não** reusa `analytics_fact_daily`.
- Faltam na matriz de gaps e foram acrescentados: M54, M25, M18, M56, M26, M34, M53, M65, M20, M1, M12 e M74 (entregas).
- Retenção: fatos 5 anos (D-2) contra 24 meses de uso do M37; decisão registrada, ambas provisórias.
- M71: emissor é projetor do ingest de `edge_event` (contrato `gp.edge.event.v1`), não o MQTT direto. M70: Wi-Fi sessions dependem de RADIUS accounting inexistente, prioridade P3.

**Sequência de PRs ajustada**
PR-A (CTO/F4): índice e particionamento do `event_store`, contrato do relay (comutatividade, DLQ, lag de replay). PR0 docs. PR1 migração (item 41) (partição, `metric_latest`, `agg`, `withPortfolioContext`, função de carteira, `fact_hourly`, `revision`, `dlq`) com testes cross-tenant. PR2 projetores. PR3 coletores e reconciliador. **Teste de carga antes do PR4**. PR4 API. PR5 UI admin. PR6 UI director e consejo. PR7 predição (item 42). PR8 alertas M74. PR9 narrativa e NL. PR10+ domínios por prontidão de dado (primeiro os com tabela: PQRS, OT, reservas, paquetes, visitantes, seguridad, obrigações, aprovações; depois finanzas, pessoal, governança, fornecedores, comunicações, Wi-Fi). PR11 benchmark. PR12 plataforma. PR13 hardening.

**Dependências**: #241 (0074, RLS de `coproperty_management`), #229 (sondas A→B), #197 (relay), #244 (LlmProvider), M73/M74/ADR-034 (CTO). PR1 só mergeia com #241 e #229 na `main`.

**Decididos pelo CEO em 2026-12-10 [DECIDIDO-CEO, revogável]: D-1 a D-5 como propostos; D-4 está em [docs/sop/dod-modulos-eventos-analiticos.md](../../sop/dod-modulos-eventos-analiticos.md).** Decisões (propostas aqui): D-1 benchmark opt-in e 40 % de participação máxima; D-2 retenção 5 anos; D-3 saliente perde leitura no cutover; D-4 DoD de módulo passa a exigir emissão dos eventos do catálogo; D-5 rotação de equipe atrás de flag até parecer jurídico.

## Matriz de partes, aceite e testes (temático 11, auditoria 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | conjunto bem gerido sem exposição individual | habeas data; predição só agregada | — | publicado/agregado | assembleia | cota (D20) | SAC/PQRS |
| Admin_ph | visão 360 e alerta precoce acionável | tendências, índice de salud explicável, alerta via M74 | narrativa IA só sobre agregados (AiRun M42) | conjunto | agir no alerta | — | apontar predição errada |
| Administradora | carteira comparável e risco de contrato | comparação entre copropiedades da carteira, benchmark anônimo opt-in | benchmark nunca identifica conjunto sem opt-in | carteira agregada | política com consejo | assinatura (M60) | via SAC/contrato |
| Consejo | fiscalização com tendência | leitura e índice explicável | sem score individual de residente | leitura | — | — | impugnar índice |
| Plataforma (GestiaPH) | analytics sobre eventos M73 | — | FORCE RLS analytics_*; projector idempotente; alerta depende M74 | métricas da plataforma | — | custo da operação | — |

### Aceite e testes numerados

US-M75-1 administradora vê saúde da carteira e alerta precoce. **Aceite:** índice explicável (fatores visíveis); predição de mora só agregada, nunca score/bloqueio individual automático; benchmark só opt-in anônimo.

- T-M75-1 cross-tenant: projector não projeta evento em outro conjunto.
- T-M75-2 benchmark sem opt-in não inclui o conjunto nem o identifica.
- T-M75-3 alerta precoce entrega via M74 com dedupe e opt-out respeitado.
- T-M75-4 narrativa IA recusa pergunta sobre residente nominal.
- T-M75-5 seed es-CO: série demo 90 dias sem dado real.
