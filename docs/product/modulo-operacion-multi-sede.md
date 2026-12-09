# Operación multi-sede (M17)

Capacidades **DB-B** para empresa administradora: plantillas, SLA portfolio y onboarding operativo repetible — sin duplicar contenido de M3–M7 (solo orquestación).

## Funciones

| Función | Descripción |
| --- | --- |
| **Biblioteca plantillas** | Checklists portería, reglas M7, avisos M6, umbrales M16 |
| **Push plantilla → conjunto** | Copia con `template_version`; alerta si conjunto tiene divergencia |
| **SLA portfolio** | Metas por proceso; ranking sedes |
| **Onboarding operativo** | Wizard post-M1: activar módulos, import activos M15 stub |
| **Rol `ops_coordinator`** | DPT-07; no acceso cartera edición |

## No incluye

- Seguridad física M21 (CSO).
- Consolidado NIIF (M13 / CFO).

## Eventos

- `TemplatePublished`, `TemplateAppliedToCoproperty`, `SlaBreachDetected`

## Plantillas de contingencia

Biblioteca incluye «Contingencia portería» (G-OPS-01) replicable a N conjuntos — ver [departamento-administrativo-operaciones.md](departamento-administrativo-operaciones.md).


## Eventos dominio (inglés)

- `TemplatePublished`, `TemplateAppliedToCoproperty`, `SlaBreachDetected`

---

---
title: Módulo — Operación multi-sede empresa (M17)
status: draft
locale_producto: es-CO
module_id: M17
last_updated: 2026-12-08
references:
  - modulo-empresa-administradora.md
  - ../programa/modelo-clientes-dashboards-integrados.md
