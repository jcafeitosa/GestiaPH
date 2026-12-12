---
title: Consolidado financiero multi-conjunto (administradora / holding)
status: draft
gap: GAP-11
locale_producto: es-CO
modules: M1, M13, M14
profiles: P-ADM, P-CON
epic: post-M13
---

# GAP-11 — Consolidado grupo administradora

Extensión **DB-A** para **P-ADM** con portfolio **L1**: varias `coproperty_id` bajo un `management_company_id`. Paridad parcial SIPHO / Helisa «multi-edificio» + **U45** [cobertura](../../../product/cobertura-100-concorrentes.md).

**No confundir con:** consolidación contable NIIF holding corporativo fuera PH — requiere contador y estructura jurídica del cliente.

## Alcance v1 documental

| Incluido | Excluido v1 |
| --- | --- |
| Dashboard agregado cartera mora % | Eliminaciones intercompañía automáticas |
| Ranking conjuntos por KPI | Consolidación estados NIIF grupo holding |
| Export Excel paquetes por sede | Facturación DIAN consolidada única NIT |
| Drill-down a DB-B de cada conjunto | Fusionar libros en un solo PUC |

## KPI agregados DB-A (extensión W-A*)

| Widget | Métrica |
| --- | --- |
| W-A-C01 | Mora ponderada portfolio |
| W-A-C02 | PQRS abiertos totales |
| W-A-C03 | Recaudo Wompi 30d sum |
| W-A-C04 | Conjuntos con cierre NIIF pendiente |
| W-A-C05 | SAC-L1 tickets abiertos administradora |

Fórmulas: suma simple + peso por número unidades (configurable).

## Modelo datos (borrador)

- Leer-only agregación vía API `management_company_id` con policies RLS **sin** unificar tablas `journal_*`.
- Vista materializada `mv_portfolio_kpi` (refresco nocturno) — código E4+.

## Flujo contador multi-sede

1. P-CON selecciona **Vista grupo** en DB-A.
2. Filtra período fiscal.
3. Descarga ZIP con un PDF M13 por conjunto + índice XLSX.
4. Contador externo consolida fuera de GestiaPH si holding lo exige.

## Gate

**G-FISC** — no prometer «estados financieros consolidados certificados» en marketing; copy: «vista ejecutiva portfolio».

## Fases

| Fase | Entregable |
| --- | --- |
| Doc | Este spec + widgets catálogo M14 |
| E4 | MV KPI + export ZIP |
| E5 | Reglas eliminación intercompañía (si demanda enterprise) |

## Referencias

- [modulo-empresa-administradora.md](modulo-empresa-administradora.md)
- [modulo-operacion-multi-sede.md](modulo-operacion-multi-sede.md)
- [dashboard-plataforma-saas.md](../../../archive/2026-12/programa/dashboard-plataforma-saas.md) (L0 vs L1)