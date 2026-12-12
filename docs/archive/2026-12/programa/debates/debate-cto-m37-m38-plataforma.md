---
title: Debate CTO — M37 observabilidad dashboards y M38 Google Workspace
status: accepted
locale: pt-BR
decision_ceo: 2026-12-08
participants: CTO, Legal, CPO, Crítico
---

# Debate CTO — plataforma observabilidade + Google (M37/M38)

## Rodada 1 — M37 alcance

**CTO:** Telemetría por shell DB-0..F; audit_log M34 ≠ métricas M37 ([modulo-auditoria-observabilidad-dashboards.md](../../../../product/modulo-auditoria-observabilidad-dashboards.md)).

## Crítico (rodada 1)

- Risco: soporte L0 ve PII en trazas.
- Decisión: mascarado + sesión soporte auditada.

**Decisión CEO:** wireframes M37; gate G-OBS-DASHBOARD; ADR OTel draft en blueprint.

## Rodada 2 — Multi-tenant en logs

**CTO:** `coproperty_id` en todo span; sin logs de extractos bancarios completos.

## Crítico (rodada 2)

- alineado ADR-001.

**Decisión CEO:** aceptado.

## Rodada 3 — M38 Gmail/Calendar/Drive

**CTO:** Delegación domain-wide L1 administradora y/o L2 conjunto; CRUD admin por rol ([modulo-google-workspace-conjunto.md](../../../../product/modulo-google-workspace-conjunto.md), ADR-006).

## Crítico (rodada 3)

- Risco: correo oficial conjunto = tratamiento 1581.
- Decisión: DPA Google + política retención Legal.

**Decisión CEO:** G-GOOGLE-WORKSPACE doc; sin prod hasta DPA firmado.

## Rodada 4 — Competencia

**CPO:** Paridad VecinoAI inbox email; Edifia documentos — M38 centraliza ops.

## Crítico (rodada 4)

- no segundo Drive público sin permisos.

**Decisión CEO:** permisos M38 CRUD por DPT admin.

## Rodada 5 — Integración eventos

**CTO:** Convocatoria M10 → Calendar; acta → Drive folder GOV; webhook audit M37.

## Crítico (rodada 5)

- OK.

**Decisión CEO:** event bus blueprint.

## Rodada 6 — Síntesis

| Artefacto | Estado |
| --- | --- |
| M37/M38 specs | accepted |
| Wireframes M37/M38 | texto accepted |
| ADR-006 | accepted doc |
| Gates | G-OBS-DASHBOARD, G-GOOGLE-WORKSPACE |

**Código:** NO-GO gate 4.