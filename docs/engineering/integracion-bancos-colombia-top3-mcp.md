---
title: Integración — Top 3 bancos Colombia vía MCP adapters
status: accepted
locale_engineering: en
locale_producto: es-CO
parent: modulo-finanzas-conciliacion-multicapa.md
adr: ADR-017
gate: G-FIN-RECON, G-BANK-MCP
---

# Bancos prioritarios Colombia (conciliación M35)

GestiaPH integra los **tres mayores bancos** del mercado corporativo/PH en Colombia mediante **adapters MCP propios** ([ADR-017](../architecture/adr/ADR-017-external-services-mcp-adapters.md)) hasta que cada entidad ofrezca MCP nativo estable.

> **Criterio selección CEO 2026-12-08:** participación en depósitos y cuentas **empresa/administradora** (pagos nómina, recaudo cuotas, egresos proveedores). Orden de implementación: **1 → 2 → 3**.

## Top 3

| # | Banco | INT ID | Grupo | Portal desarrolladores (verificar latest) |
| --- | --- | --- | --- | --- |
| 1 | **Bancolombia S.A.** | INT-BANK-BCOL | Grupo Bancolombia | https://developer.bancolombia.com/ |
| 2 | **Banco Davivienda S.A.** | INT-BANK-DAV | Davivienda | https://developers.davivienda.com/ (ruta pública; confirmar en contrato) |
| 3 | **Banco de Bogotá S.A.** | INT-BANK-BBOG | Grupo Aval | APIs vía ecosistema **Open Finance Aval** / aliados — validar URL sandbox con banco |

**Fuera del top 3 v1:** BBVA Colombia, Banco de Occidente, Scotiabank Colpatria — backlog INT-BANK-* secundarios.

**Contexto regulatorio:** **Open Finance Colombia** (SFC / ley marco financiero) — consentimiento titular, ámbitos de dato y revocación obligatorios en diseño. No constituye asesoría legal.

## Alcance producto (M35)

| Capa | Uso banco | Actor |
| --- | --- | --- |
| **L2** `coproperty_id` | Cuenta recaudo cuotas, egresos proveedores PH | Admin / contador |
| **L1** `management_company_id` | Cuenta tesorería administradora | Director |
| **L0** | Cuenta SaaS GestiaPH | CFO plataforma |

**v1:** solo **lectura** movimientos y saldos para conciliación. **Pagos salientes** (transferencias) = fase posterior con doble firma M36 + homologación banco.

## Flujo MCP adapter

```mermaid
sequenceDiagram
  participant API as apps/api M35
  participant REG as mcp registry
  participant ADP as mcp-adapter-bancolombia
  participant BNK as API Bancolombia
  API->>REG: bank_fetch_movements(scope, account, range)
  REG->>ADP: tools/call MCP
  ADP->>BNK: OAuth + REST (vault token)
  BNK-->>ADP: movements JSON
  ADP-->>REG: normalized BankMovement[]
  REG-->>API: persist + matcher M35
  API-->>API: event bank.movement.imported
```

## Por banco — notas de ingeniería

### INT-BANK-BCOL — Bancolombia

| Ítem | Diseño |
| --- | --- |
| Auth | OAuth2 / API Key según producto contratado (sandbox primero) |
| Datos | Cuentas empresa, movimientos, saldos — scopes mínimos |
| MCP adapter | `packages/mcp-adapters/bancolombia/` — tools estándar catálogo |
| Wompi | Recaudo residente sigue **INT-PAY**; conciliar settlement ↔ extracto banco |
| Riesgo | Tarifas API; ventanas mantenimiento — circuit breaker en registry |

### INT-BANK-DAV — Davivienda

| Ítem | Diseño |
| --- | --- |
| Auth | Portal desarrollador + certificados si aplica |
| Datos | Mismo contrato tool estándar |
| MCP adapter | `packages/mcp-adapters/davivienda/` |
| Piloto | Segundo banco tras cierre piloto BCOL |

### INT-BANK-BBOG — Banco de Bogotá (Aval)

| Ítem | Diseño |
| --- | --- |
| Acceso | Frecuentemente vía **Open Finance** del grupo; puede requerir consentimiento flujo web |
| MCP adapter | `packages/mcp-adapters/banco-bogota/` |
| Nota | Aval opera varios bancos; adapter **BBOG** ≠ Occidente hasta issue separado |

## Agregador (plan B)

Si tiempo a mercado de APIs directas > 90d, evaluar **INT-BANK-AGG** (ej. Belvo u otro con presencia CO): un adapter MCP agregador + mapeo institución. **No** sustituye contrato directo top 3 a medio plazo (costo, dependencia).

## UI (es-CO)

| Pantalla | Ruta |
| --- | --- |
| Conectar banco | `/admin/finanzas/conexiones-banco` |
| Estado conexión | Semáforo `bank_connection_health` |
| Conciliación | Existente M35 |

Copy: «Conexión lectura para conciliar movimientos. No autoriza pagos desde GestiaPH sin proceso aparte.»

## Seguridad y compliance

- Vault por conexión; rotación refresh token.
- Revocación en **M31** traspaso administradora.
- Auditoría M34: `bank_connection.created`, `bank_fetch_movements` (sin PAN completo).
- **1581 / Habeas:** consentimiento titular cuenta registrado (PDF/acta).

## Fases y gates

| Fase | Entregable | Gate |
| --- | --- | --- |
| Doc | Este archivo + catálogo | G-BANK-MCP doc |
| I1 | 3 adapters mock + registry | CI |
| I2 | Piloto BCOL 1 tenant | G-FIN-RECON |
| I3 | DAV + BBOG producción lectura | G-BANK-MCP cumplido |

## Checklist piloto (humanos)

| # | Ítem |
| --- | --- |
| H1 | Contrato / sandbox BCOL firmado |
| H2 | NIT conjunto piloto + cuenta empresa vinculada |
| H3 | Contador valida match movimientos vs libro M13 |
| H4 | Repetir H1–H3 DAV, BBOG |

Checklist versionado: [checklist-piloto-bancos-mcp.md](../integrations/checklist-piloto-bancos-mcp.md).

## Referencias

- [mcp-adapters-catalog.md](mcp-adapters-catalog.md)
- [integracion-open-banking-conciliacion.md](integracion-open-banking-conciliacion.md)
- [modulo-finanzas-conciliacion-multicapa.md](../product/modulo-finanzas-conciliacion-multicapa.md)
- [Superintendencia Financiera — Open Finance](https://www.superfinanciera.gov.co/) (marco; verificar URL vigente)