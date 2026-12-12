---
title: Módulo — Calendario de obligaciones regulatorias
status: accepted
locale_producto: es-CO
module_id: M44
parent: M34, GAP-21
gate: G-OBLIGATIONS-CAL
---

# M44 — Calendario de obligaciones

Unifica **vencimientos** que hoy están dispersos en checklists **M34**, SST (**GAP-21**), M23 (activos), M26 (pólizas), M13 (DIAN).

## Pregunta del administrador / síndico

«¿Qué vence este mes en mi conjunto y quién es responsable?»

## Fuentes de evento

| Origen | Ejemplos |
| --- | --- |
| Plantilla M34 | Ley 675, 1581, extintores |
| Activo M23 | Ascensor, bomba, certificación |
| Póliza M26 | Renovación seguro todo riesgo |
| DIAN M13 | Exógena, cierre fiscal |
| Contrato M24 | Vigilancia, fumigación |
| Manual M25 | Actualización reglamento |

## UI

| Shell | Vista |
| --- | --- |
| DB-B | Calendario mes + lista «atrasados» |
| DB-D | Obligaciones que requieren acta consejo |
| DB-A | Agregado portfolio (solo lectura) |

## Workflow

- Cada obligación: `due_date`, `owner_role`, `evidence_document_id` (M16), `status`.
- Recordatorio **M6** + email M38 opcional.
- Cierre con evidencia → evento audit M34.

## Disclaimers

No sustituye inspección oficial SST ni revisor fiscal.

## API (roadmap)

`GET /v1/obligations?from&to` scoped coproperty.

## Referencias

- [modulo-compliance-auditoria-control.md](modulo-compliance-auditoria-control.md)
- [wireframes-texto-sst-w1-comite.md](../../../archive/2026-12/programa/wireframes-texto-sst-w1-comite.md)