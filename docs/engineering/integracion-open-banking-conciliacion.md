---
title: Ingeniería — Open banking y conciliación bancaria (GAP-14)
status: draft
gap: GAP-14
parent: docs/product/modulo-finanzas-conciliacion-multicapa.md
gate: G-FIN-RECON
---

# GAP-14 — API bancaria y conciliación en tiempo casi real

Complementa **M35** fase **C1** (CSV/OFX manual). Competencia fiscal (Kipo/Siigo integraciones) y expectativa administradoras: menos carga manual.

**Alcance documental E0+:** diseño; **sin** promesa de banco específico en GA sin piloto.

## Capas M35 (recordatorio)

| Capa | Actor | v1 doc |
| --- | --- | --- |
| L0 | Plataforma SaaS | Conciliación licencias |
| L1 | Administradora | Portfolio bancos |
| L2 | Conjunto | Cuenta recaudo / egresos |

## Estrategia integración

**Canónico MCP (ADR-017):** cada banco vía **adapter MCP** propio o servidor MCP nativo; registry [`mcp-adapters-catalog.md`](mcp-adapters-catalog.md). **Top 3 CO:** [integracion-bancos-colombia-top3-mcp.md](integracion-bancos-colombia-top3-mcp.md).

| Fase | Mecanismo | Gate |
| --- | --- | --- |
| C1 | Upload OFX/CSV | G-FIN-RECON doc OK |
| C2 | **MCP adapters** Bancolombia → Davivienda → Banco de Bogotá (lectura movimientos) | **G-BANK-MCP** + piloto |
| C2b | Agregador open finance INT-BANK-AGG (plan B) | CFO evalúa |
| C3 | Webhooks saldo / movimiento (si banco expone) | Piloto CFO |

## Componentes API (roadmap)

| Servicio | Función |
| --- | --- |
| `bank_connection` | OAuth / credenciales vault por tenant |
| `bank_statement_import` | Normalizar a `BankMovement` |
| `reconciliation_matcher` | Reglas M35 + ML opcional M19 |
| `sync_job` | Polling diario + alerta desync |

## Seguridad

- Credenciales solo vault; nunca logs M37.
- Scope mínimo lectura movimientos.
- Revocación en offboarding **M31**.

## Eventos

`bank.movement.imported` → accounting M13 / M35.

## Referencias

- [modulo-finanzas-conciliacion-multicapa.md](../product/modulo-finanzas-conciliacion-multicapa.md)
- [stack-catalog.md](stack-catalog.md) — añadir fila proveedor al contratar