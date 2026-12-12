---
title: Módulo — Tesorería, caja menor y fondos rotatorios (extensión M13)
status: draft
locale_producto: es-CO
module_id: M13-ext
gap: GAP-22
mercado: Colombia
last_updated: 2026-12-08
---

# Tesorería — caja menor, fondos empleados y arqueos

Extensión de **M13 contabilidad** y trazabilidad en **M32 rendición**. Cubre práctica habitual PH: gastos menores portería/administración sin flujo de compra formal **M24**.

**No substituye:** órdenes de compra, licitación **M32**, ni pagos bancarios masivos **M35**.

## Alcance

| Instrumento | Uso típico |
| --- | --- |
| **Caja menor conjunto** | Útiles, cafetería portería, taxi emergencia |
| **Fondo empleados** | Anticipos nómina manual (no PILA) |
| **Fondo rotatorio obra** | Obra menor con tope consejo |
| **Vales consumidos** | Comprobante escaneado **M16** |

## Flujos

```mermaid
flowchart LR
  SOL[Solicitud gasto] --> APR[Aprobación doble M36]
  APR --> DES[Desembolso caja]
  DES --> LEG[Legalización con factura]
  LEG --> ASI[Asiento M13 PUC]
  LEG --> REN[Paquete M32 período]
```

## Controles (alineado competencia SIPHO/Helisa «tesorería»)

| Control | Regla |
| --- | --- |
| Tope caja | Configurable por conjunto; bloqueo al superar |
| Aprobación | **M36** — admin + tesorero o dos consejeros según monto |
| Arqueo | Obligatorio mensual; diferencia → investigación **M34** |
| Comprobante | Foto/PDF; campos DIAN si aplica |
| Conciliación | Saldo caja = libro; enlace **M35** solo si banco aparte |

## Roles

| Rol | Acción |
| --- | --- |
| Tesorero / contador | Arqueo, legalización, asiento |
| Administrador PH | Solicitud, informe M32 |
| Consejo | Lectura fondos y arqueos publicados portal **M32** |
| Auditor | Export solo lectura **M34** |

## KPI (M14 DB-B)

| ID | Métrica |
| --- | --- |
| KPI-TES-B01 | % legalizaciones en plazo (≤5 días hábiles) |
| KPI-TES-B02 | Diferencias arqueo pendientes |

## Integraciones

- **M13** — cuentas PUC caja menor (`1105xx` referencia; validar con contador CO).
- **M32** — anexo «gastos caja menor» en rendición trimestral.
- **M24** — si monto > umbral, redirigir a orden de compra.
- **M35** — no mezclar con conciliación bancaria principal.

## Fases

| Fase | Alcance |
| --- | --- |
| P1 | Registro manual + arqueo PDF |
| P2 | Aprobaciones M36 integradas |
| P3 | OCR factura (opcional M19) |

## Gates

**G-FISC** — tratamiento IVA gastos menores según PT DIAN del conjunto.

## Referencias

- [modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md)
- [modulo-rendicion-cuentas-licitaciones.md](modulo-rendicion-cuentas-licitaciones.md)