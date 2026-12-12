---
title: Debate SD — System Designer (contextos e NFR)
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
rounds: 6
deliverable: docs/architecture/mapa-contextos-nfr.md
references:
  - docs/architecture/blueprint-desenvolvimento.md
  - docs/programa/debates/debate-cto.md
  - docs/engineering/analise-oficial-bun-elysia-better-auth.md
---

# Debate System Designer — SD (6 rodadas)

**Papel SD:** desenho **estrutural** do sistema (contextos, limites de consistência, fluxos de dados, NFR medíveis) — **sem** escolher biblioteca nem detalhe de classe (isso é CTO + DP).

**Formato:** proposta SD → Crítico (3 bullets) → decisão.

---

## R1 — Mapa de contextos vs catálogo M1–M39

**SD propõe:** Bounded contexts alinhados ao blueprint: `identity`, `tenant`, `porteria`, `communications`, `finance`, `governance`, `marketplace`, `transfer`, `platform`, `integrations` — cada um com dono de schema lógico (`DB-A`…`DB-F` shells). Módulos M# mapeiam 1:n a contextos, nunca a duas fontes de verdade para o mesmo agregado.

**Crítico:** (1) Marketplace M27–M30 colide mentalmente com «comunicações». (2) M31 traspaso atravessa todos os contextos — risco big-bang. (3) Sem NFR por contexto, SLAs COO viram promessa vaga.

**Decisão:** Mapa canónico em [mapa-contextos-nfr.md](../../../../architecture/mapa-contextos-nfr.md) §1–2; M31 orquestração explícita contexto `transfer`; revisão CPO se novo M# sem contexto.

## R2 — Consistência: transação local vs eventos

**SD propõe:** **Consistência forte** dentro do agregado + transação PostgreSQL (`SET LOCAL` RLS); **consistência eventual** entre contextos via outbox + consumidor idempotente (ADR/event bus debate-cto R3). Proibido saga distribuída multi-DB em E0–E2.

**Crítico:** (1) Outbox sem operador de poison-queue. (2) MQTT como «event bus» duplica semántica. (3) Wompi webhook + ledger no mesmo request HTTP.

**Decisão:** Outbox tabela por contexto financeiro/pagos; MQTT só dominio `access`/`iot`; webhooks sempre ack rápido + worker.

## R3 — NFR baseline (Colombia PH)

**SD propõe:** NFR v1 documentados: disponibilidade SaaS **99,5 %** mensal L1/L2 (exclusão ventana mantenimiento); latencia API p95 **&lt; 800 ms** lectura dashboard; portería evento→UI **&lt; 3 s** p95 (con MQTT edge); RPO **24 h** / RTO **4 h** datos transaccionais; auditoría append-only M37.

**Crítico:** (1) 99,5 % sin status page es marketing. (2) 3 s sin lab H1 es hipótesis. (3) Single-region Bogotá no cumple para administradoras multi-ciudad si no se declara.

**Decisão:** NFR en mapa-contextos-nfr §3; **G-STAGING** + **G-OPS** antes prometer SLA numérico externo; piloto portería calibra NFR-M3.

## R4 — Fronteiras API e `packages/contracts`

**SD propõe:** Toda fronteira HTTP público (`/v1/*`) tem contrato Zod versionado; eventos internos nome `domain.entity.action.v1`; proibido campo sem `tenant_id`/`coproperty_id` em payloads de domínio.

**Crítico:** (1) Better Auth paths fora do prefixo `/v1`. (2) Duplicar validação Zod + Elysia.t sem fonte única. (3) Breaking change em mobile sem versionamento.

**Decisão:** Auth em `/auth/*` documentado à parte; contratos partilhados gerados/copied de Zod canónico; URL `/v1` congela até estratégia `/v2` CEO.

## R5 — Observabilidade transversal (M37)

**SD propõe:** TraceId por request (`X-Request-Id`); logs estruturados JSON; métricas RED por contexto; **sem** PII em logs — máscara documentada. Dashboards técnicos ≠ dashboards negócio (M37 vs DB-A/B).

**Crítico:** (1) G-OBS-DASHBOARD aberto. (2) Google M38 logs podem vazar assunto email. (3) Multi-tenant em trace: coproperty_id obrigatório em span attributes.

**Decisão:** Atributos span mínimos em mapa-contextos-nfr §4; gate **G-OBS-DASHBOARD** owner CTO.

## R6 — Síntesis e gates

| Entregável | Gate | Owner |
| --- | --- | --- |
| [mapa-contextos-nfr.md](../../../../architecture/mapa-contextos-nfr.md) | **G-ARCH-CONTEXT** | SD + CTO |
| Cruzamento blueprint shells | Revisão pós-E0.2 | CTO |
| Debate SA (vistas L0–L3) | **G-SOLUTION-VIEWS** | SA + CPO |

**Status debate:** `accepted` (CEO 2026-12-08) — red team Crítico após merge workers opcional.