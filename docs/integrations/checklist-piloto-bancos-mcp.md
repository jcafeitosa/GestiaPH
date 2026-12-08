---
title: Checklist piloto — bancos top 3 (MCP adapters)
status: accepted
gate: G-BANK-MCP, G-FIN-RECON
adr: ADR-017
---

# Piloto conciliación bancaria MCP (Colombia)

Doc-only hasta credenciales sandbox. **No** commitear keys ni PDFs con datos reales.

## Orden bancos

1. INT-BANK-BCOL Bancolombia  
2. INT-BANK-DAV Davivienda  
3. INT-BANK-BBOG Banco de Bogotá  

## Por banco

| # | Ítem | BCOL | DAV | BBOG |
| --- | --- | --- | --- | --- |
| 1 | Contrato desarrollador / sandbox activo | ⬜ | ⬜ | ⬜ |
| 2 | Adapter MCP desplegado en staging | ⬜ | ⬜ | ⬜ |
| 3 | `bank_list_accounts` OK | ⬜ | ⬜ | ⬜ |
| 4 | `bank_fetch_movements` 30d OK | ⬜ | ⬜ | ⬜ |
| 5 | Matcher M35 ≥ 80 % líneas automáticas | ⬜ | ⬜ | ⬜ |
| 6 | Contador firma cierre periodo sin Excel paralelo | ⬜ | ⬜ | ⬜ |
| 7 | Revocación conexión probada | ⬜ | ⬜ | ⬜ |

## Tenant piloto

| Campo | Valor |
| --- | --- |
| `coproperty_id` | _designar_ |
| `management_company_id` | _si aplica L1_ |
| Responsable CFO | _nombre_ |

## Referencias

- [integracion-bancos-colombia-top3-mcp.md](../engineering/integracion-bancos-colombia-top3-mcp.md)
- [mcp-adapters-catalog.md](../engineering/mcp-adapters-catalog.md)