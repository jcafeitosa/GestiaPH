---
title: ADR-017 — Servicios externos vía MCP (adapters GestiaPH)
status: accepted
date: 2026-12-08
locale: pt-BR
relates: ADR-016, ADR-004, GAP-14, M35, M42
---

# ADR-017: Integraciones externas — MCP nativo o adapter propio

## Contexto

GestiaPH debe consumir **APIs de terceros** (bancos, DIAN/PT, Wompi, Google, OEM acceso) desde:

- **M35** conciliación y tesorería,
- **M42** GAOS / agentes (tools),
- jobs programados en `apps/api`,
- sin duplicar clientes HTTP dispersos.

**MCP** (spec [2025-06-18](https://modelcontextprotocol.io/)) es el **contrato canónico de herramientas** hacia agentes (**ADR-016**). Para **salida** hacia proveedores, aplicamos el **mismo modelo de tools/resources**, no un segundo DSL.

## Decisión

### 1. Regla por proveedor

| Situación | Acción |
| --- | --- |
| El proveedor publica **servidor MCP** oficial y estable | **Consumir** vía cliente MCP interno (`integrations/mcp/client`) |
| Solo REST/SOAP/SFTP (mayoría bancos CO hoy) | **Crear adapter MCP GestiaPH** que envuelve la API y expone tools MCP estándar |
| PSP crítico ya modelado (Wompi, DIAN PT) | Mantener **adapter dominio** `integrations/wompi`, `integrations/dian`; opcional capa MCP fina para GAOS |

### 2. Arquitectura

```text
apps/api (dominio)
  integrations/mcp/
    registry.ts          # catálogo adapters + health
    client.ts            # STDIO / Streamable HTTP hacia adapters
    policy.ts            # tenant vault, rate limit, audit M34
packages/mcp-adapters/
  <provider-id>/         # proceso MCP por proveedor (Bun)
    server.ts
    tools/               # list_accounts, fetch_movements, ...
```

- **Un adapter = un namespace INT-\*** + paquete `packages/mcp-adapters/<id>/`.
- Credenciales: **vault** por `coproperty_id` / `management_company_id`; nunca en repo.
- **Lectura bancaria por defecto**; escritura (pago) solo con ADR adicional + homologación.

### 3. Superficies

| Consumidor | Acceso |
| --- | --- |
| UI M35 conciliación | Servicios dominio llaman **registry** (no MCP directo desde navegador) |
| GAOS / OpenBot | `tools/call` interno o mismo registry |
| Agentes externos (ADR-016) | **No** passthrough a credenciales banco del tenant sin tool explícita scoped |

### 4. Prioridad CEO — bancos Colombia (M35)

Top 3 por volumen de depósitos / cuentas empresa (ref. mercado CO): **Bancolombia**, **Davivienda**, **Banco de Bogotá** (Grupo Aval).

Spec: [integracion-bancos-colombia-top3-mcp.md](../../engineering/integracion-bancos-colombia-top3-mcp.md).

IDs: **INT-BANK-BCOL**, **INT-BANK-DAV**, **INT-BANK-BBOG**.

### 5. Fases

| Fase | Entregable |
| --- | --- |
| **I0 doc** | ADR-017 + catálogo + spec 3 bancos |
| **I1** | `mcp-adapters` skeleton + mocks CI |
| **I2** | Piloto **Bancolombia** sandbox (1 conjunto) |
| **I3** | Davivienda + Banco de Bogotá; agregador opcional INT-BANK-AGG evaluado por CFO |

Gate: **G-FIN-RECON** + **G-BANK-MCP** (nuevo, doc en critico-consolidado).

## Consequências

- (+) Agentes y conciliación comparten contrato de tools.
- (+) Onboarding banco = registrar adapter en catálogo.
- (−) Mantener procesos MCP + rotación credenciales por banco.
- (−) Sin contrato sandbox banco → **NO-GO** promesa GA.

## Referencias

- [mcp-adapters-catalog.md](../../engineering/mcp-adapters-catalog.md)
- [integracion-open-banking-conciliacion.md](../../engineering/integracion-open-banking-conciliacion.md)
- [ADR-016](ADR-016-agent-connectivity-mcp-a2a.md)