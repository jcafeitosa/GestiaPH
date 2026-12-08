---
title: Plantillas rendición M32 — conjunto (A) y administradora (C)
status: accepted
locale_producto: es-CO
gate: G-ACCOUNTABILITY
module: M32
last_updated: 2026-12-08
---

# Plantillas — paquetes de rendición (es-CO)

Plantillas **configurables** por `coproperty_id`; versionadas; export PDF/HTML con hash **M34**. No constituyen asesoría legal.

## Parte A — Rendición del conjunto (residentes / asamblea)

| ID | Nombre | Periodo default | Bloques obligatorios |
| --- | --- | --- | --- |
| **T-A-MEN** | Rendición mensual consejo | Mensual | Resumen, egresos rubro, cartera agregada, PQRS KPI |
| **T-A-TRI** | Informe trimestral | Trimestral | T-A-MEN + presupuesto vs ejecución |
| **T-A-ANU** | Paquete asamblea anual | Anual | T-A-TRI + estados NIIF M13 + informe gestión operación |
| **T-A-EXT** | Extraordinaria obra | Evento | M23 CAPEX + licitación M32-B vinculada |

**Texto portada (T-A-ANU):** «Rendición de cuentas del periodo [fecha] — [nombre conjunto] — Versión [n] — Estado [estado]».

## Parte C — Prestación administradora ante conjunto

| ID | Nombre | Periodo | Bloques obligatorios |
| --- | --- | --- | --- |
| **T-C-TRI** | Prestación trimestral admin | Trimestral | Honorarios, SLA COO, personal asignado, SAC-L1 resumen |
| **T-C-ANU** | Prestación anual contrato | Anual | T-C-TRI + cumplimiento metas contrato M22 |

Solo si `management_company_id` activo.

## Umbrales licitación (default CEO — editables con acta)

| Código | COP (referencia 2026) | Proceso M32-B |
| --- | --- | --- |
| `UM_MENOR` | &lt; 3.000.000 | Cotización comparada informal |
| `UM_LICITACION` | ≥ 15.000.000 | Licitación formal + consejo |
| Obra estructural | Cualquier monto | Licitación + asamblea si reglamento |

Validar con contador/abogado por tipo de copropiedad antes de GA.

## Checklist pre-publicación (admin)

| # | Ítem |
| --- | --- |
| 1 | Periodo contable M13 cerrado o marcado «con observación» documentada |
| 2 | Conciliación M35 semáforo ≠ rojo (o waiver consejo registrado) |
| 3 | Firmas M36 completas para estado `aprobada` |
| 4 | Matriz L3 / L2 verificada — sin filas prohibidas |
| 5 | Auditoría M34: evento `accountability.*.published` |

## Referencias

- [modulo-rendicion-cuentas-licitaciones.md](modulo-rendicion-cuentas-licitaciones.md)
- [matriz-portal-transparencia-m32.md](matriz-portal-transparencia-m32.md)
- [matriz-portal-transparencia-administradora-l2.md](matriz-portal-transparencia-administradora-l2.md)