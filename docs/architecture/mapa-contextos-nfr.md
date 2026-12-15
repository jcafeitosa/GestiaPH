---
title: Mapa de contextos e NFR baseline
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
owner_roles: [sd, cto]
debate: docs/programa/debates/debate-sd.md
---

# Contextos delimitados (GestiaPH)

> **Não é implementação** — guia SD alinhado a [blueprint-desenvolvimento.md](blueprint-desenvolvimento.md) e [catalogo-modulos.md](../archive/2026-12/programa/catalogo-modulos.md).

## 1. Mapa contexto ↔ módulos (resumo)

| Contexto | Dono dados | Módulos exemplo | Shell DB |
| --- | --- | --- | --- |
| `identity` | Auth/session global | Better Auth | auth schema |
| `tenant` | Membership, active org | E0 session | core |
| `porteria` | Visitas, access events | M3, M4 parcial | DB-A |
| `communications` | Avisos, canales | M6, M19 | DB-A |
| `finance` | Cartera, pagos, conciliación | M8, M9, M35 | DB-C |
| `governance` | Asamblea, rendición, licitación | M10, M32, M34 | DB-A / compliance |
| `marketplace` | Ads, partners, vitrine | M27–M30 | DB-E |
| `transfer` | Traspaso administradora | M31 | cross + audit |
| `platform` | L0 ops SaaS | M14 ext, M37 | DB-0 |
| `integrations` | Wompi, OEM, Baileys WA, Google | ADR-002–004, ADR-010 | outbox |
| `signatures` | GestiaPH Sign M36 | ADR-005 | outbox |

**Regra:** um agregado (ej. `Package`, `PaymentIntent`) tem **um** contexto dono; outros leem via API ou evento versionado.

## 2. Consistência

| Zona | Mecanismo |
| --- | --- |
| Dentro do agregado | Transação PostgreSQL + `SET LOCAL` RLS |
| Entre contextos | Outbox + consumidor idempotente (`event_id`) |
| Edge IoT | MQTT → ingest → domínio `porteria` / `access` |

Proibido: 2PC entre serviços; MQTT como única fonte de verdade financeira.

## 3. NFR baseline (v1 documental)

| ID | Requisito | Alvo v1 | Notas |
| --- | --- | --- | --- |
| NFR-AVAIL | Uptime API SaaS L1/L2 | 99,5 % / mês | Excl. mantenimiento anunciado; **G-OPS** status |
| NFR-LAT-API | p95 lectura API autenticada | &lt; 800 ms | Región única; medir pós-E1 |
| NFR-LAT-PORT | Evento portería → UI | &lt; 3 s p95 | Depende lab H1 / edge |
| NFR-RPO | Pérdida datos transaccionales | 24 h | Backup Postgres |
| NFR-RTO | Restauración | 4 h | Runbook CTO/Ops |
| NFR-AUDIT | Trilha auditoría M37 | Append-only; 24 meses hot | **G-OBS-DASHBOARD** |

SLAs comerciales COO **qualitativos** até piloto calibrar (ver debate-coo).

## 4. Observabilidade (atributos mínimos)

Cada span/log de domínio: `request_id`, `coproperty_id` (se aplicável), `management_company_id`, `context`, `user_id` (hash opcional em L3). **Sem** PII livre em logs — ver M37.