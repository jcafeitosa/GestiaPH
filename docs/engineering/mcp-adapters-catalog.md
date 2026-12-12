---
title: Catálogo MCP adapters — servicios externos GestiaPH
status: accepted
last_updated: 2026-12-08
adr: ADR-017
---

# Registry de adapters MCP (salida hacia terceros)

Catálogo vivo de integraciones que siguen [ADR-017](../architecture/adr/ADR-017-external-services-mcp-adapters.md). Actualizar `last_verified` al firmar contrato sandbox o cambiar versión API.

## Leyenda

| Tipo | Significado |
| --- | --- |
| **native-mcp** | Servidor MCP del proveedor |
| **gestiaph-mcp-adapter** | Paquete propio `packages/mcp-adapters/*` sobre REST/SOAP |
| **domain-adapter** | Cliente en `apps/api/src/integrations/*`; MCP opcional para GAOS |

## Catálogo

| INT ID | Proveedor | Tipo | Módulos | Tools MCP (mínimas) | Paquete / ruta | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| INT-PAY | Wompi | domain-adapter | M9 | `wompi_create_payment_intent`, `wompi_get_transaction` (MCP fino E5) | `integrations/wompi/` | accepted |
| INT-DIAN | PT DIAN | domain-adapter | M13 | `dian_emit_invoice`, `dian_poll_status` | `integrations/dian/` | accepted |
| INT-GOOGLE | Google Workspace | domain-adapter | M38 | `gmail_list_threads`, `calendar_list_events` | `integrations/google/` | accepted |
| INT-WA | Baileys | domain-adapter | M6 | — (no MCP GA) | `integrations/whatsapp/` | accepted |
| INT-EDGE/INT-MQTT | OEM acceso | domain-adapter | M12 | `access_push_visitor` | ADR-004 | accepted |
| **INT-BANK-BCOL** | **Bancolombia** | gestiaph-mcp-adapter | M35 | `bank_list_accounts`, `bank_fetch_movements`, `bank_get_balance` | `packages/mcp-adapters/bancolombia/` | **doc I1** |
| **INT-BANK-DAV** | **Davivienda** | gestiaph-mcp-adapter | M35 | idem | `packages/mcp-adapters/davivienda/` | **doc I1** |
| **INT-BANK-BBOG** | **Banco de Bogotá** | gestiaph-mcp-adapter | M35 | idem | `packages/mcp-adapters/banco-bogota/` | **doc I1** |
| INT-BANK-AGG | Agregador open finance (eval.) | native-mcp o adapter | M35 | `aggregator_link_account` | TBD Belvo u otro | **evaluación CFO** |

## Contrato tool bancario estándar (todos INT-BANK-*)

| Tool | Input | Output | Idempotencia |
| --- | --- | --- | --- |
| `bank_list_accounts` | `tenant_scope`, `connection_id` | `account[]` | Sí |
| `bank_fetch_movements` | `account_id`, `from`, `to`, `cursor?` | `movements[]`, `next_cursor?` | Clave `connection_id+account_id+from+to+cursor` |
| `bank_get_balance` | `account_id` | `available`, `ledger`, `as_of` | Sí |
| `bank_connection_health` | `connection_id` | `ok`, `expires_at?`, `error_code?` | — |

Normalización → modelo `BankMovement` en [integracion-open-banking-conciliacion.md](integracion-open-banking-conciliacion.md).

## Registry API (apps/api)

| Endpoint interno | Uso |
| --- | --- |
| `POST /internal/mcp-adapters/:intId/call` | Dominio M35 / jobs |
| `GET /internal/mcp-adapters` | Health dashboard DB-0 |

No exponer credenciales bancarias en MCP **entrante** ADR-016 a clientes externos.

## Onboarding nuevo proveedor

1. Fila en esta tabla + stack-catalog.
2. ADR o anexo si maneja dinero / PII sensible.
3. Paquete adapter + tests fixture mock.
4. Checklist piloto en `docs/integrations/`.
5. Gate owner (CFO/CTO/Legal).

## Referencias

- [integracion-bancos-colombia-top3-mcp.md](integracion-bancos-colombia-top3-mcp.md)
- [stack-catalog.md](stack-catalog.md)