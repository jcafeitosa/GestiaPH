---
title: Gestión de energía y servicios públicos (GAP-20)
status: draft
gap: GAP-20
locale_producto: es-CO
modules: M23, M13
---

# GAP-20 — Utilities del conjunto (ESG operativo)

Extension **patrimonio M23** + lecturas para zonas comunes. Nicho ESG; competidores residenciales raramente profundizan.

## Alcance

| Dato | Uso |
| --- | --- |
| Lectura medidor agua/gas/energía áreas comunes | Gráfico tendencia |
| Factura utility proveedor | Scan **M16** + causación **M13** |
| Reparto prorrateo (coeficiente) | Informe asamblea **M10** |
| Alerta consumo anómalo | **M6** + M21 |

## No incluye

- AMI smart grid del utility nacional.
- Facturación individual utility al residente (salvo import manual).

## Fases

| Fase | Entregable |
| --- | --- |
| P1 | Registro manual mensual |
| P2 | Import CSV utility |
| P3 | IoT contador **M12** opcional |

## Referencias

- [modulo-patrimonio-activos.md](modulo-patrimonio-activos.md)