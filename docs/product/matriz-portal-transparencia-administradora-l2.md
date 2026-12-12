---
title: Matriz — prestación administradora ante conjunto (M32 Parte C)
status: accepted
locale_producto: es-CO
gate: G-ACCOUNTABILITY
backlog: R32
parent: modulo-rendicion-cuentas-licitaciones.md
last_updated: 2026-12-08
---

# Matriz publicación — rendición de la administradora (L1 → L2)

Cuando existe **`management_company_id` activo** (conjunto administrado), el **consejo y la asamblea del conjunto** pueden exigir **prestación de cuentas de la empresa administradora** (honorarios, alcance contractual, SLAs operativos), separada de la rendición **del conjunto ante residentes** (Parte A + [matriz L3](matriz-portal-transparencia-m32.md)).

> **Disclaimer (es-CO, obligatorio):** «Informe de gestión de la empresa administradora aprobado por el órgano de gobierno del conjunto. No sustituye el contrato de administración ni dictamen legal. Los gastos del conjunto figuran en la rendición del conjunto (Parte A).»

## Ámbitos

| Ámbito | `scope_id` | Actor emisor | Actor receptor |
| --- | --- | --- | --- |
| **Prestación admin → conjunto** | `coproperty_id` + `management_company_id` | Director / admin PH (L1/L2) | Consejo DB-D, asamblea M10 |
| **Portal residente (opcional)** | Mismo | — | L3 solo si política `ampliado` incluye extracto contrato marco |

**No aplica** si el conjunto es **P-COP/P-AUTO sin administradora** (solo DB-B; DB-D oculta Parte C).

## Estados (mirrors Parte A)

| Estado | Significado |
| --- | --- |
| `borrador` | Armado L1 + admin sede |
| `pendiente_consejo` | En revisión DB-D |
| `pendiente_asamblea` | Orden del día M10 (si reglamento exige) |
| `aprobada` | Acta vinculada; visible según matriz |
| `observada` | Correcciones; historial versiones |

## Paquete checklist (prestación L1→L2)

| Bloque | Fuente GestiaPH | Adjunto |
| --- | --- | --- |
| Resumen cumplimiento contrato | Narrativa director L1 | Contrato gestión PDF (M22) |
| Honorarios facturados al conjunto | M8 cargos + M13 CxP | Facturas honorarios |
| Personal asignado al conjunto | M11 / M24 dotación | — |
| SLA operativos COO | [modelo dashboards §7bis](../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md) | Semáforo por proceso |
| SAC-L1 incidentes material | M33 tier L1→conjunto | Resumen sin PII |
| Cambios de tarifa / adicional | M8 + acta consejo previa | — |
| Jurídico/cobranza (Modo A) | Centro jurídico [M22/M dashboard](../product/modulo-dashboard-asesoria-juridica-cobranza.md) | Extracto honorarios |
| Compromisos M31 (si traspaso futuro) | M31 | — |

Firma publicación: **M36** `DUAL` (representante administradora + presidente consejo) antes de `aprobada`.

## Matriz contenido × estado (DB-D `/consejo/transparencia-administradora`)

| Contenido | borrador | pendiente_* | observada | aprobada |
| --- | --- | --- | --- | --- |
| Extracto honorarios periodo | No | No | No | **Sí** |
| Cumplimiento SLA (semáforo) | No | Preview agregado opcional | No | **Sí** |
| PDF prestación firmado | No | No | No | **Sí** + hash |
| Contrato marco (extracto) | No | No | No | Nivel `ampliado` L3 |
| Comentarios internos L1 | **Nunca** | — | — | — |

**Regla API:** prefijo `accountability/admin_service/*` — filtro `coproperty_id`; L1 director no ve borradores de otra sede.

## Enlace con portal residente (L3)

| Nivel portal conjunto [matriz L3](matriz-portal-transparencia-m32.md) | Muestra extracto admin |
| --- | --- |
| `minimo` | No |
| `estandar` | No (solo rendición conjunto) |
| `ampliado` | Sí: honorarios totales periodo + enlace PDF prestación **aprobada** |

## Gate R32

- [x] Matriz C documentada (CEO 2026-12-08).
- [x] Plantillas en [plantillas-rendicion-m32.md](plantillas-rendicion-m32.md).
- [ ] Dictamen abogado CO cláusulas contrato gestión (G-LEGAL-MSA / GA).

## Referencias

- [M32 Parte C](modulo-rendicion-cuentas-licitaciones.md#parte-c--prestación-de-la-administradora-ante-el-conjunto)
- [acta cierre doc G-ACCOUNTABILITY](../archive/2026-12/programa/acta-cierre-doc-g-accountability-ceo.md)