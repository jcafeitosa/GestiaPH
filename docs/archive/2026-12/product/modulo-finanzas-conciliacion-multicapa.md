---
title: Módulo — Finanzas rigurosas y conciliación multicapa
status: accepted
locale_producto: es-CO
module_id: M35
department_ids: DPT-03, DPT-04, DPT-20
capa: A-B
prioridad_demo: P2
profiles: P-PLT, P-ADM, P-COP, P-AUTO, P-CON
related: M8, M9, M13, M32
owner_decision: CEO 2026-12-08
---

# Finanzas y conciliación — plataforma, administradora y copropiedad

Módulo transversal que **unifica tesorería y conciliación** con **libros separados por rol**, sin mezclar dinero ni extractos entre ámbitos.

| Ámbito | Entidad | Qué concilia | Shell / dashboard |
| --- | --- | --- | --- |
| **L0 — Plataforma GestiaPH** | `platform_id` | Cuentas de cobro **licencia SaaS**, comisiones Wompi agregadas (si aplica), payouts, impuestos GestiaPH | **DB-0** `/platform/finanzas` |
| **L1 — Administradora** | `management_company_id` | Cuentas de la **empresa administradora**: honorarios por conjuntos, nómina propia, consolidado cartera portfolio, transferencias a conjuntos | **DB-A** `/director/finanzas` |
| **L2 — Copropiedad** | `coproperty_id` | Cuentas **del PH**: recaudo cuotas (Wompi → banco conjunto), CxP proveedores, nómina staff conjunto, inversiones / CDT si aplica | **DB-B** `/admin/finanzas` · **DB-C** `/contador` |

> **Regla dura (RLS):** un usuario L2 **nunca** ve extractos bancarios de otro conjunto ni la cuenta SaaS de GestiaPH. L1 ve agregados portfolio y detalle **solo** de conjuntos que administra.

## Submódulos por ámbito

### Tesorería

| Función | L0 | L1 | L2 |
| --- | --- | --- | --- |
| Catálogo cuentas bancarias / wallets | SaaS + clearing | Empresa admin | Conjunto |
| Saldos y movimientos (libro) | Billing M14 | M13 consolidado | M13 local |
| Proyección flujo de caja 30/90 días | MRR churn | Portfolio mora | Recaudo vs egresos |

### Conciliación bancaria rigurosa

| Paso | Descripción |
| --- | --- |
| **C1 Import** | Extracto OFX/CSV (v1) |
| **C1b MCP banco** | Adapters **INT-BANK-BCOL/DAV/BBOG** ([ADR-017](../../../architecture/adr/ADR-017-external-services-mcp-adapters.md); [spec top 3](../../../engineering/integracion-bancos-colombia-top3-mcp.md)) |
| **C2 Match automático** | Reglas: referencia Wompi, NIT, valor, fecha ±N días, concepto |
| **C3 Match manual** | UI partida a partida con auditoría M34 |
| **C4 Cierre** | Periodo conciliado bloqueado; diferencias materializadas en cuenta puente |
| **C5 Puente** | Enlace **M9** settlements ↔ línea extracto ↔ comprobante **M13** |

```mermaid
flowchart LR
  subgraph L2 [Copropiedad L2]
    W[Wompi webhook M9]
    C[Cartera M8]
    L[Libro M13]
    B[Banco extracto]
  end
  W --> C
  C --> L
  B -->|conciliación M35| L
```

### Integraciones obligatorias

| Origen | Destino |
| --- | --- |
| **M9** PaymentIntent / settlement | Partida banco + aplicación cartera |
| **M13** comprobante | Asiento post-conciliación |
| **M32** rendición | Semáforo conciliación en paquete asamblea |
| **M31** traspaso | Corte conciliación + saldos exportados |

## Controles

| Control | Detalle |
| --- | --- |
| Segregación | Rol `treasurer_l2` vs `accountant` vs `director_l1` |
| Inmutabilidad | Movimiento conciliado no se borra; reverso con comprobante |
| Multi-moneda | COP único v1; TRM solo si cartera futura USD |
| Evidencia | Adjunto extracto + hash en M34 audit log |

## KPI dashboard (M14 widgets)

| Widget | Shell |
| --- | --- |
| % conciliado mes | DB-B, DB-C, DB-A agregado |
| Diferencias abiertas | DB-C |
| Días sin conciliar | DB-B alerta |
| Wompi pendiente vs banco | DB-B, DB-0 agregado ops |

## Gates

| Gate | Criterio |
| --- | --- |
| **G-FISC** | Asientos conciliados alineados DIAN/NIIF |
| **G-PAY** | Settlement Wompi idempotente antes de cerrar conciliación |
| **G-FIN-RECON** | Sin prometer open banking día 1; CSV/OFX documentado |

## Exclusiones v1

- Contabilidad fiscal de la administradora como ERP completo (solo ámbito L1 operativo + enlaces M13 por conjunto).
- Inversión de cartera conjunto (fondos de inversión PH) — roadmap.

## Referencias

- [Contabilidad DIAN NIIF M13](modulo-contabilidad-dian-niif.md)
- [Pagos residente M8/M9](modulo-pagos-residente.md)
- [Rendición M32](modulo-rendicion-cuentas-licitaciones.md)
- [GAP-14 open banking](../../../engineering/integracion-open-banking-conciliacion.md)