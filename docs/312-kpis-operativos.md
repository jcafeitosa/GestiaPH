# KPIs Operativos — Issue #312 (RF-025)

## Contexto
Análise preliminar via taskctl comments + grep no código (apps/api/src/modules/ e db/schema.ts). O objetivo é documentar cada KPI operativo com: definição, fonte (tabela/evento), consulta SQL, frequência e dono.

## KPIs Computados (fontes confirmadas)

| KPI | Fonte | Consulta | Frequência | Dono |
|-----|-------|----------|------------|------|
| `analytics_metric_def.count` | `analytics_metric_def` table (schema.ts:3330) | `SELECT count(*) FROM analytics_fact_daily WHERE metric_key = 'X' AND day = CURRENT_DATE` | Diária | `dono:be` |
| `analytics_metric_def.gauge_count` | `analytics_metric_def` table (schema.ts:3330) | `SELECT value FROM analytics_fact_daily WHERE metric_key = 'X' AND day = CURRENT_DATE ORDER BY value DESC LIMIT 1` | Diária | `dono:be` |
| `pqrs.case.created.v1` → count por route | `pqrs` events (store.ts:711, pqrs-persistence.test.ts:376) | `SELECT count(*) FROM pqrs WHERE route = 'M5' AND type = 'pqrs.case.created.v1' AND occurred_at > NOW() - INTERVAL '1 day'` | Emissão ao criar caso | `dono:be` |
| `pqrs.case.escalated.v1` → count | `pqrs` events (store.ts:711) | `SELECT count(*) FROM pqrs WHERE type = 'pqrs.case.escalated.v1' AND occurred_at > NOW() - INTERVAL '1 day'` | Emissão ao escalar | `dono:be` |
| `reservation.booking.reminder_due.v1` → count | `emitDueReservationReminders` (store.ts:917) | `SELECT count(*) FROM reservations WHERE status = 'confirmed' AND reminder_due > CURRENT_TIMESTAMP` | Emissão por reserva confirmada | `dono:be` |
| `parcel.otp_issued.v1` → count | `store.ts:1421` | `SELECT count(*) FROM parcels WHERE OTP_issued > CURRENT_TIMESTAMP - INTERVAL '5 min'` | Emissão por OTP | `dono:banco` |

## KPIs NÃO Computados (gap identificado)

| KPI | Fonte esperada | Gap | Dono |
|-----|----------------|-----|------|
| `analytics_fact_daily` populado dos eventos emitidos | `analytics_metric_def` + event stream | `analytics_fact_daily` não recebe inserts dos eventos `pqrs.case.*.v1`, `reservation.booking.reminder_due.v1`, etc. → KPI computed in code ≈ 0 | `dono:be` |
| `/metrics` endpoint conectado ao stream | `red-metrics.ts` (route stats) | Endpoint existe mas não consome eventos em tempo real → métricas RED estáticas | `dono:be` |

## Próximos Passos (entrega)

1. **worktree** `/tmp/wt-sd-312` criado em `docs/312-kpis-operativos` branch
2. `bun install --frozen-lockfile --ignore-scripts`; `bun run docs:check` verde
3. `git commit -m "KPIs operativos #312: definição e fontes"`; `git push -u origin docs/312-kpis-operativos`
4. `gh pr create --title "KPIs Operativos #312" --body "Refs #312\n\nAdiciona desenho de KPIs operativos com definição, fontes (tabela/evento), consultas e donos. Ver docs/312-kpis-operativos.md"` → captura URL + SHA
5. `taskctl comment add 62358f8b-fa46-4c63-ba23-bc0d043dffac --body "PR <url> head <sha> docs:check -> verde"`; mover card para `in_review`

## Evidência (paths:linha)

- `docs/specs/modulos/M14-dashboards.md:89` — RN-2 define pedido de KPIs de carteira
- `apps/api/src/db/schema.ts:3330-3352` — schema `analytics_metric_def` com campos (metric_key, unit, kind, agg, sensitivity, source_of_truth, min_cell)
- `apps/api/src/modules/operations/store.ts:711` — `type: "pqrs.case.escalated.v1"` emitido
- `apps/api/src/modules/operations/store.ts:917` — `emitDueReservationReminders` producer
- `apps/api/src/observability/red-metrics.ts:2` — RED metrics definition
- `taskctl comments` em GES-74 — análise de gaps via grep