# Operación multi-sede (M17)

## Operación multi-sede (portfolio administradora)

Capacidades **DB-B** para empresa administradora: plantillas, SLA portfolio y onboarding operativo repetible — **sin** duplicar M3–M7 en cada sede (solo orquestación y metadatos).

> **G0-1:** no usa el ID **M17** del catálogo (M17 = Encuestas). Vive como extensión documental de **M14** hasta épica dedicada en roadmap.

Capacidades **DB-B** para empresa administradora: plantillas, SLA portfolio y onboarding operativo repetible — sin duplicar contenido de M3–M7 (solo orquestación).

## Funciones

| Función | Descripción |
| --- | --- |
| **Biblioteca plantillas** | Checklists portería, reglas M7, avisos M6, umbrales M24 |
| **Biblioteca plantillas** | Checklists portería, reglas M7, avisos M6, umbrales M16 |
| **Push plantilla → conjunto** | Copia con `template_version`; alerta si conjunto tiene divergencia |
| **SLA portfolio** | Metas por proceso; ranking sedes ([SLA COO](../../../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md)) |
| **Onboarding operativo** | Wizard post-M1: activar módulos, import activos M23 stub |
| **Rol `ops_coordinator`** | DPT coordinación; sin edición cartera residente |
| **SLA portfolio** | Metas por proceso; ranking sedes |
| **Onboarding operativo** | Wizard post-M1: activar módulos, import activos M15 stub |
| **Rol `ops_coordinator`** | DPT-07; no acceso cartera edición |

## No incluye

- Seguridad física investigada (**M21** / CSO vía OPS-WF01).
- Consolidado NIIF (**M13** / CFO).

- Seguridad física M21 (CSO).
- Consolidado NIIF (M13 / CFO).

## Eventos

- `TemplatePublished`, `TemplateAppliedToCoproperty`, `SlaBreachDetected`

## Plantillas de contingencia

Biblioteca incluye «Contingencia portería» (G-OPS-01) replicable a N conjuntos — ver [departamento-administrativo-operaciones.md](../../../product/departamento-administrativo-operaciones.md).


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
