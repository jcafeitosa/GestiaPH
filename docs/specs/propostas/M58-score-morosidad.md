---
modulo: M58
estado: planejado
completude: 3
dono: DB
prioridade: P3
---

# M58 Score de morosidad explicable: spec técnica (rascunho)

> **Estado auditado (2026-12-12):** `planejado` · 3% · P3 · dono DB — [índice único de módulos](../../modulos/README.md). Sem código; exige histórico de cartera e parecer habeas data. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Estado de preparação: `documentado` (rascunho). Não é `pronto`: debate de 15 papéis pendente e decisões `D-n` pendentes.
Estado de evidência: `spec-only`.
Estende: M8 (cartera), M14 (dashboards ejecutivos). Relacionado com M54 (cobranza) e M22.

Gates:
- G-OBS-DASHBOARD: `aberto`. Bloqueia painel de score.
- G-LEGAL-COBRANZA: `aberto`. Priorização de cobro depende das regras de M54.
- G-TENANT: `aberto`.
- Pré-requisito de dados: histórico mínimo de 6 meses de cartera por unidad (CTO, análise de 2026-12-08).

Fontes:
- Concorrência: Condia (score de cumprimento), Cuotafy (lectura de riesgo), Edifito (versão anterior) ([oportunidades-concorrencia-2026-12.md](../../product/oportunidades-concorrencia-2026-12.md)).
- Módulos: [M8](../modulos/M8-cartera.md), [M14](../modulos/M14-dashboards.md).

## 1. Escopo

Entra:
- Indicador de propensão a mora por unidad, com fatores explícitos (histórico de pagos, antiguidade de deuda, acuerdos cumpridos).
- Indicador por cartera para administradora (visão agregada, sem dados identificáveis fora do tenant).
- Priorização da fila de cobrança (ordem), nunca decisão automática de cobro ou de suspensão de serviço.
- Explicação de cada score: fatores e seus pesos.

Não entra: decisão de crédito; negativa de acceso a áreas comunes por score; perfil de residente para terceiros; uso em canais de RH (M11/M39).

Público: admin PH, administradora (leitura agregada), asesor (auditoria do modelo).

Jurisdição: `CO`. Habeas data (Ley 1581 de 2012) e tratamiento de datos financeros `[PENDENTE-ASESOR]`.

Épica: E5 ou posterior (depende de histórico). `[PENDENTE-CEO]`.

## 2. Bloqueios

- Histórico insuficiente: sem 6 meses por unidad, o score não é calculado (estado `sin_historial`).
- G-OBS-DASHBOARD e G-TENANT.
- G-LEGAL-COBRANZA: priorização de cobro só depois de M54 estar aprovado.
- Parecer de habeas data sobre perfilagem `[PENDENTE-ASESOR]`.

## 3. Atores e permissões

| Ação | Admin PH | Administradora | Asesor | Residente |
| --- | --- | --- | --- | --- |
| Ver score por unidad | ✔ | ✔ própria cartera (agregado para visão geral) | ✔ | ✖ |
| Ver fatores do score | ✔ | ✔ | ✔ | ✖ |
| Alterar pesos | ✖ | ✖ | ✔ (com registro) | ✖ |
| Usar score para bloquear acceso | ✖ (proibido) | ✖ | ✖ | ✖ |

## 4. Histórias e regras de negócio

- US-1: Como admin, quero ver qué unidades requieren atención primero, para usar mejor el tiempo de cobro.
- US-2: Como asesor, quiero ver por qué el score de una unidad es el que es, para defenderlo ante reclamo.
- RN-1: Score é priorização. Nenhum fluxo automático de cobro, bloqueio ou restrição depende só dele.
- RN-2: Cada score guarda versão do modelo, fatores e pesos. Recalcular não sobrescreve o anterior.
- RN-3: Sem histórico mínimo de 6 meses, o estado é `sin_historial`, não zero.
- RN-4: Dado de score é restrito ao tenant e não sai para outro tenant, nem para a administradora fora do mandato.
- RN-5: Residente pode solicitar revisão de seu score (direito de habeas data `[PENDENTE-ASESOR]`).

## 5. Modelo de dados (planejado)

| Tabela | Colunas-chave | Tenant | PII | Observações |
| --- | --- | --- | --- | --- |
| `delinquency_scores` | id, coproperty_id, unit_id, score_bp smallint, band, model_version, computed_at, status | sim | sim (indireto) | Append-only |
| `delinquency_score_factors` | id, score_id, factor_key, weight_bp, value_text | sim | não | Explicação |
| `delinquency_model_versions` | id, version, weights_json, approved_by, valid_from | global (sem PII) | não | Pesos aprovados |

Índice: `(coproperty_id, unit_id, computed_at DESC)`.

## 6. API (planejada)

| Método | Caminho | Papel | Resposta / erros |
| --- | --- | --- | --- |
| GET | `/v1/cartera/scores?coproperty_id=` | admin, administradora | 200 paginado; `sin_historial` quando aplicável |
| GET | `/v1/cartera/scores/:unit_id/factores` | admin, asesor | 200; 403 para residente |
| POST | `/v1/cartera/scores/recalcular` | admin | 202; 429 limite por tenant |

Não existe endpoint que retorne score ao residente, exceto revisão (RN-5), fora desta proposta.

## 7. Eventos

- `delinquency.score.computed` (produtor: job mensal; consumidor: M14 dashboard, M37 auditoria).

## 8. Requisitos não funcionais

- Cálculo mensal em lote, fora do caminho de pagamento.
- Modelo simples e explicável (regra ou regressão logística com pesos publicados); sem caixa-preta.
- Teste de viés por tamanho de unidad e por bloque `[PENDENTE-CTO]`.
- Fuso `America/Bogota`.

## 9. Estado real no repo

- M8 sem score. M14 sem fonte de score.
- `modulo-personal-colaboradores.md` tem "score" de RH, não relacionado.

## 10. Testes (planejados)

- T-1 (RN-3): unidad com menos de 6 meses retorna `sin_historial`, não 0.
- T-2 (RN-1): bloqueio de acceso não lê o score (teste de contrato).
- T-3 (RN-2): recálculo cria nova linha e preserva a anterior.
- T-4 (RN-4): administradora de tenant A não vê unidad de tenant B.
- T-5 (explicação): soma dos pesos dos fatores reconstrói o score.
- T-6 (RN-5): residente pode solicitar revisão e a solicitação gera registro.

## 11. Debate e decisões

Debate de 15 papéis: **pendente**. Pontos de partida (de `reanalisis-competencia-gaps-oportunidades-2026-12.md`, pergunta 4): CTO diz que sem 6 meses de histórico não tem sentido antes do piloto; CPO vê valor de venda.

| Papel | Ponto de partida |
| --- | --- |
| CEO | Post-piloto. |
| CTO | Modelo simples e explicável; histórico mínimo. |
| SD / SA | Append-only e versão de modelo. |
| DP | Perfilagem de dado financeiro: consentimento e habeas data. |
| CPO | Argumento de venta para administradora. |
| CFO | Ganho de recobro; difícil de medir antes do piloto. |
| COO | Prioriza fila; não substitui revisão humana. |
| CMO / CCO / CCS / CSO / CHRO | Sem impacto nesta fase. |
| Legal | Perfilagem exige parecer; proibido usar para restringir acceso. |
| Crítico | Risco: score vira estigma ou discriminação entre unidades. Mitigação: RN-1 e teste de viés. |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Entra após piloto (N3) | Reanálisis, pergunta 4 | pendente CEO |
| D-2 | Perfilagem permitida e base legal | Habeas data | pendente asesor |
| D-3 | Score é só priorização, sem efeito em acesso | RN-1 | pendente CEO |
| D-4 | Visão agregada para administradora | RN-4 | pendente asesor |

## 12. Perguntas abertas

- Q-1 (asesor): a perfilagem de deudores de copropiedad precisa de consentimento específico? `[PENDENTE-ASESOR]` (D-2)
- Q-2 (CTO): qual é o histórico real disponível no piloto? Sem essa resposta, o prazo é incerto.
- Q-3 (CEO): confirmar D-3.

## 13. Riscos e dependências

1. Dados insuficientes no início: o score pode ser inútil ou enviesado.
2. Perfilagem sem base legal.
3. Uso indevido para restringir acesso ou para discriminar.
4. Explicação que o residente não entende.
5. Custo de manter modelo.

## 14. Fora de escopo

- Score de crédito externo (centrales de riesgo): fora do sistema.
- Score de residentes para RH ou para outros fins: proibido nesta proposta.
- Outros países: fora desta fase.

## 15. Backlog (proposto)

| ID | Tarefa | Épica | Gate |
| --- | --- | --- | --- |
| M58-1 | Parecer habeas data (D-2) | — | asesor |
| M58-2 | Auditoria de histórico disponível no piloto (Q-2) | — | G-TENANT |
| M58-3 | Modelo, versões e fatores (T-3, T-5) | E5 | G-OBS-DASHBOARD |
| M58-4 | Estado sin_historial e API (T-1) | E5 | G-TENANT |
| M58-5 | Teste de viés e contrato de não-restrição (T-2) | E5 | G-OBS-DASHBOARD |
| M58-6 | Revisão pelo residente (T-6) | E5 | asesor |

## Matriz de partes, aceite e testes (frente C, 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente avaliado | não ser punido por algoritmo | revisão do score (habeas data), `sin_historial` sem histórico mínimo, nenhum bloqueio só pelo score | pagar/acordar | próprio estado via revisão | solicitar revisão | cuota (D20) | SAC (D21)/habeas data |
| Admin PH | priorizar tempo de cobro | score explicável por unidade | usar só como priorização; nunca restrição automática | score e fatores | ordem de contato (dentro de M54) | custo da operação | apontar fator errado |
| Administradora | visão da carteira sob mandato | agregado da própria cartera | não levar score fora do mandato nem a outro tenant | própria cartera | — | — | apontar divergência |
| Asesor | defender o score ante reclamo | ver fatores/pesos/versão; alterar pesos com registro | parecer habeas data antes de GA | fatores e versões | pesos | — (honorário via condomínio) | — |
| Consejo | cartera saudável sem estigma | agregado sem ranking público | não expor unidades | agregado | política com asesor | — | assembleia |
| Plataforma (GestiaPH) | priorização auditável | — | versão/fatores/pesos imutáveis por cálculo; teste de viés; sem score único do residente | métricas anonimizadas | modelo | custo da operação | — |

### Aceite e testes numerados

US-M58-1 admin vê que unidades atender primeiro, com explicação. **Aceite:** score é só priorização (nenhum cobro/bloqueio/restrição automático depende dele); recálculo preserva o anterior; residente pode pedir revisão registrada.

- T-M58-1 menos de 6 meses retorna `sin_historial`, não 0 (= T-1 da §10).
- T-M58-2 bloqueio de acesso não lê o score, teste de contrato (= T-2).
- T-M58-3 recálculo cria linha nova e preserva a anterior (= T-3).
- T-M58-4 cross-tenant: administradora de A não vê unidade de B (= T-4).
- T-M58-5 soma dos pesos reconstrói o score (= T-5).
- T-M58-6 revisão pelo residente gera registro (= T-6); seed es-CO: score demo com fatores fictícios, sem dado real.
