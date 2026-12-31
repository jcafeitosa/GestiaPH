---
title: ADR-027 — OpenTelemetry como exportador de observabilidade e política de retenção de telemetria
status: accepted
decision_date: 2026-12-10
decided_by: CTO (delegado pelo coordenador em 2026-12-10)
locale: pt-BR
---

# ADR-027: OpenTelemetry como exportador de observabilidade e política de retenção de telemetria

Gates: G-OBS-DASHBOARD (PLAT-18 e PLAT-19). Decisão delegada ao CTO pelo coordenador em 2026-12-10. Retenção sujeita a revisão jurídica: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (PA-31).

## Contexto (accepted)

- A API (`apps/api`, Bun + Elysia) ainda não exporta métricas nem traces. Só há `/health` e logs no stdout.
- O painel de observabilidade (M37, M14) precisa de métricas RED por rota, traces com `coproperty_id` e health com dependências.
- Logs e spans podem carregar dados pessoais (e-mail, IP, nome). Qualquer exportação precisa passar pela redação de `apps/api/src/observability/redact.ts`.

## Decisão

1. **Instrumentação:** OpenTelemetry SDK para Node/Bun como API única de métricas, traces e logs. O código não depende do backend.
2. **Exportador:** protocolo OTLP/HTTP. Backend self-hosted no compose do GestiaPH (Collector + backend de traces e métricas) na fase local. Escolha do backend final fica para ADR posterior, sem bloquear a instrumentação.
3. **Atributos obrigatórios:** `gestiaph.coproperty_id` em spans da rota tenant-scoped (PLAT-21), via `tenantSpanAttributes`. Sem `coproperty_id` válido, o atributo não é gravado; não há valor inventado.
4. **Métricas:** RED por rota template (`/v1/...`, nunca URL crua, para não vazar ids em labels). Implementação inicial in-process em `red-metrics.ts`; a exportação via OTel substitui o agregado in-process.
5. **PII:** toda carga de log e atributo de span passa por `redactForLog`. O teste `observability.test.ts` procura e-mail e IPv4 na saída serializada.
6. **Health:** `/health` checa banco (`select 1`, com deadline). Redis e MQTT ficam `not_configured` até os clientes existirem no `apps/api`.

## Consequências

- Nenhum dado pessoal sai do processo sem redação. Qualquer novo campo de log que contenha PII precisa estar na lista de chaves sensíveis ou ser tratado antes do envio.
- Dependência nova (`@opentelemetry/*`) só entra no código depois da versão latest estável ser conferida no catálogo de stacks (`docs/engineering/stack-catalog.md`). Este ADR não adiciona dependência.
- Alternativas descartadas nesta fase: APM proprietário (custo e dados fora do país sem avaliação); logs só no stdout (sem traces por tenant).

## Retenção de telemetria (PLAT-19)

| Tipo | Retenção | Base |
| --- | --- | --- |
| Dados de uso e traces | 24 meses | Decisão do coordenador, 2026-12-10; provisória |
| Métricas agregadas (RED) | 90 dias | Decisão do coordenador, 2026-12-10; provisória |
| Logs de acesso e autenticação | Sem prazo em código (política única) | `retention_policy` (#314); ver [política única de retenção](../../seguranca/retencao-politica-unica.md) |
| Auditoria de segurança | Sem prazo em código (política única) | `retention_policy` (#314); ação `none` até M34-7 |

Telemetria não substitui o registro de auditoria. Traces e métricas com `coproperty_id` ficam dentro do mesmo limite de tenant; o acesso ao backend de telemetria é restrito a operadores de plataforma (G-PLATFORM-ADMIN).

## Referências

- `apps/api/src/observability/` (redação, atributos, RED, testes)
- `apps/api/src/health.ts` (readiness)
- `docs/programa/gates/cluster-plataforma.md` (PLAT-18 a PLAT-22)
