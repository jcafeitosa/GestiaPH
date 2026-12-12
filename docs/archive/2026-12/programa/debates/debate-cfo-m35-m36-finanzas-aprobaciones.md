---
title: Debate CFO — M35 conciliación y M36 firma / aprobaciones colegiadas
status: accepted
locale: pt-BR
decision_ceo: 2026-12-08
participants: CFO, CTO, CPO, Crítico
---

# Debate CFO — finanzas rigurosas y firmas (M35/M36)

## Rodada 1 — Problema

**CFO:** Concorrentes (Kipo, SIPHO, Helisa) prometen conciliación; GestiaPH debe unificar **L0/L1/L2** sin fuga de extractos ([M35](../../../../product/modulo-finanzas-conciliacion-multicapa.md)). Aprobaciones consejo/asamblea y pagos altos exigen **SIMPLE/DUAL/TRIPLE/BOARD_*** ([M36](../../../../product/modulo-workflows-aprobacion-firma-electronica.md) + ADR-005).

## Crítico (rodada 1)

- Risco: usuario confunde recibo Wompi con conciliación cerrada.
- Falta evidencia: piloto banco CO open finance (GAP-14).
- Decisión: v1 CSV/OFX obligatorio antes API banco.

**Decisión CEO:** M35 fases C1–C5 en spec; G-FIN-RECON doc; open banking post GA piloto.

## Rodada 2 — RLS finanzas

**CFO:** `bank_account` scoped por `platform_id` | `management_company_id` | `coproperty_id`; contador P-CON solo L2 asignados.

## Crítico (rodada 2)

- Risco: L1 ve extracto de conjunto de otra administradora.
- Evidência: testes RLS no E0 (G-TENANT).
- Decisión: ADR-001 + blueprint tenant.

**Decisión CEO:** aceptado; sin UI cross-tenant.

## Rodada 3 — M36 y M10/M32

**CFO:** Cierre conciliación y rendición M32 disparan plantillas M36; actas M10 post-quórum → firma secuencial.

## Crítico (rodada 3)

- Risco: prometer validez legal firma nativa sin dictamen abogado CO.
- Evidência: G-LEGAL-ESIGN abierto hasta dictamen.
- Decisión: disclaimer Ley 527 en toda UI firma.

**Decisión CEO:** [integracion-firma-actas-rendicion-m10-m32.md](../../../../product/integracion-firma-actas-rendicion-m10-m32.md) + wireframes M36.

## Rodada 4 — Integración M9/M13

**CTO:** Webhook Wompi → match rule; asiento M13 solo tras C5 puente.

## Crítico (rodada 4)

- Risco: doble contabilización settlement.
- Decisión: idempotency ADR-002.

**Decisión CEO:** outbox pagos + conciliación job separado.

## Rodada 5 — Competidores

**CFO:** Paridad Propi/PH Fácil informes + Kipo conciliación → M35/M32 cubre narrativa.

## Crítico (rodada 5)

- sin bloqueo doc.

**Decisión CEO:** cobertura C-083, C-084 en [cobertura-100-concorrentes.md](../../../../product/cobertura-100-concorrentes.md).

## Rodada 6 — Síntesis

| Entregável | Estado |
| --- | --- |
| Spec M35/M36 | `accepted` |
| Wireframes M35/M36 | texto aceptado |
| ADR-005 | `accepted` doc (impl. gate 4) |
| Gates | G-FIN-RECON, G-LEGAL-ESIGN en progreso |

**Código:** NO-GO hasta gate 4.