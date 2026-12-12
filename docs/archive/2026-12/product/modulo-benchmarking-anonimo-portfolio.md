---
title: Benchmarking anónimo entre conjuntos (opt-in) — GAP-24
status: draft
gap: GAP-24
locale_producto: es-CO
shell: DB-A, DB-0
---

# GAP-24 — Analytics comparativo (L1 opt-in)

Administradora compara KPIs de su portfolio vs **cohorte anónima** GestiaPH (tamaño unidades, ciudad). **1581:** solo agregados; k-anonimidad mínima.

## Métricas ejemplo

| KPI | Comparación |
| --- | --- |
| Mora % | Percentil cohorte |
| Tiempo cierre PQRS | Mediana |
| Costo mantenimiento / unidad | Rango |

## Reglas

| Regla | Detalle |
| --- | --- |
| Opt-in | `management_company_id` activa en settings |
| Opt-out | Inmediato; datos históricos agregados pueden conservarse |
| Mínimo cohorte | n ≥ 15 conjuntos (config L0) |
| Sin identificar vecino | Prohibido ranking por nombre conjunto público |

## Fases

| Fase | Entregable |
| --- | --- |
| E5+ | MV agregados L0 |
| GA | Widget W-A-BM en DB-A |

## Gate

**G-LEGAL-OPS** + DPA actualizado.

## Referencias

- [dashboard-plataforma-saas.md](../../../archive/2026-12/programa/dashboard-plataforma-saas.md)
- [modulo-consolidado-financiero-grupo-administradora.md](modulo-consolidado-financiero-grupo-administradora.md)