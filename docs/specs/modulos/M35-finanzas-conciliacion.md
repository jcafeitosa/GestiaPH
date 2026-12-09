# M35 Finanzas y conciliación multicapa: spec técnica
Status: `fixture`. Existe `GET /v1/finance/month-close` y una página de consejo que lo consume, pero el snapshot es fixture en memoria sin tabla. No hay importación OFX/CSV, adapter bancario ni matcher de conciliación.

Gates:
- G-FIN-RECON: `doc cumplido` (`docs/programa/critico-consolidado.md:45`). Es cumplimiento de documentación, no de código. GA de M35 requiere piloto bancario. Bloquea GA M35.
- G-BANK-MCP: `doc cumplido` (`critico-consolidado.md:46`). Adapters MCP Bancolombia, Davivienda, Banco de Bogotá (lectura). Bloquea I2–I3 sandbox→prod.
- G-FISC: `en progreso` (L31). Bloquea C4–C5 (puente M13).
- G-PAY: `en progreso` (L32). Bloquea match Wompi↔banco.

Fuentes:
- [../../product/modulo-finanzas-conciliacion-multicapa.md](../../product/modulo-finanzas-conciliacion-multicapa.md)
- [../../engineering/integracion-open-banking-conciliacion.md](../../engineering/integracion-open-banking-conciliacion.md)
- [../../engineering/integracion-bancos-colombia-top3-mcp.md](../../engineering/integracion-bancos-colombia-top3-mcp.md)
- [../../architecture/adr/ADR-017-external-services-mcp-adapters.md](../../architecture/adr/ADR-017-external-services-mcp-adapters.md)
- [../../programa/catalogo-modulos.md](../../programa/catalogo-modulos.md) (M35, épica E4 ext., DB-0/A/B/C)

## Escopo
Entra: libros L0 (`platform_id`, `/platform/finanzas`, DB-0), L1 (`management_company_id`, `/director/finanzas`, DB-A), L2 (`coproperty_id`, `/admin/finanzas`, DB-B; `/contador`, DB-C). Conciliación banco ↔ Wompi ↔ M13.
Fases: C1 importación OFX/CSV; C1b MCP bancos; C2 match automático; C3 match manual; C4 cierre; C5 puente M9↔extracto↔M13.
Fuera: ERP completo de administradora (M47), inversión de cartera.
Público: tesorero L2, contador, director L1, admin PH.

## Atores y permisos
- Roles planeados: `treasurer_l2`, `accountant`, `director_l1` (`modulo-finanzas-conciliacion-multicapa.md`).
- Real: `accountant` y `revisor_fiscal` leen month-close (`apps/api/src/auth/roles.ts:32-35`; `apps/api/src/modules/finance/handlers.ts:17-22`). No existe rol `treasurer_l2` en `apps/api/src/auth/roles.ts:6-19`.
- L0/L1/L2 separados por RLS: no implementado (G-TENANT).

## Capacidades
1. Importar extracto OFX y CSV por cuenta bancaria (C1, planejado).
2. Conectar banco vía MCP con lectura (C1b, planejado; sin conector).
3. Match automático movimiento ↔ pago Wompi (C2, planejado).
4. Match manual con motivo (C3, planejado).
5. Cierre de periodo con `bank_reconciled` real (C4, planejado; hoy es fixture).
6. Puente M9 ↔ extracto ↔ M13 (C5, planejado).
7. Vista L1 consolidada por management company (planejado).

## Modelo de datos
Sin tabla. Fixture: `MonthCloseSnapshot` (`apps/api/src/modules/domain/dev-fixtures.ts:24-30`) con `bank_reconciled`, `wompi_matched`, `ledger_closed`. Período `2025-11` con `bank_reconciled: false` (L164-171). Fixture en memoria, sin tabla.
Componentes planeados (`integracion-open-banking-conciliacion.md`): `bank_connection`, `bank_statement_import`, `reconciliation_matcher`, `sync_job`.

## API y contratos
- `GET /v1/finance/month-close?period=YYYY-MM`: real, `apps/api/src/app.ts:136-138`, `apps/api/src/modules/finance/handlers.ts:11-49`. Responde fixture. Fixture en memoria, sin tabla.
- Contrato: `packages/contracts/src/finance.ts:3-9` (`monthCloseSchema`).
- Frontend: `apps/web/src/App.tsx:67` (`/consejo/finanzas`), `apps/web/src/api/finance.ts:4-8`, `apps/web/src/pages/ConsejoFinanzasPage.tsx:7-12`. Ruta `/finanzas` de L0/L1/L2 no existe.
- Import OFX/CSV, conector bancario, matcher: no implementado.

## Integraciones y eventos
- Bancos top 3 CO (MCP): doc cumplido, sin código (`integracion-bancos-colombia-top3-mcp.md`). Solo lectura v1; sin pagos salientes.
- Wompi: `apps/api/src/payments/wompi-routes.ts:80-116` valida checksum y no persiste. Sin match.
- Evento planejado: `bank.movement.imported` (no emitido en código).

## Estado real en el repo (evidencia)
- `apps/api/src/modules/finance/handlers.ts:31-48`: si no hay snapshot, devuelve todo `false`. Si hay snapshot, devuelve fixture.
- `apps/api/src/modules/p0-p1-routes.test.ts:96-105`: test de admin_ph que verifica `wompi_matched === true` sobre fixture. Prueba fixture, no conciliación.
- Sin `bank`, `reconcil`, `ofx` en `apps/api/src` ni `packages/contracts/src` más allá de `finance.ts`.

## Criterios de aceptación para desarrollo
- Test: import de OFX con duplicados no crea movimientos repetidos (idempotente por `fitid`).
- Test: match automático solo aplica si monto y fecha coinciden dentro de tolerancia definida.
- Test: cierre de periodo con movimientos no conciliados devuelve `bank_reconciled: false`.
- Test: `month-close` deja de leer fixture (reemplazar por cálculo real; el test actual de `wompi_matched === true` debe eliminarse o reescribirse).
- Test de tenant: tesorero L2 de copropiedad A no ve movimientos de B.

## Riesgos y dependencias (máx 5)
1. G-FIN-RECON "doc cumplido" puede interpretarse como listo; no lo está.
2. Sin piloto bancario, C2 no llega a GA.
3. Fixture de month-close puede llegar a producción por error.
4. Sin RLS real (G-TENANT).
5. Dependencia de M9 y M13 para C5.

## Fuera de escopo en esta fase
Pagos salientes a bancos, inversión de cartera, ERP completo de administradora (M47), apertura de cuentas.

## Backlog (IDs `<ID>-<n>`)
- M35-1: importación OFX/CSV con idempotencia por `fitid`. Épica E4. Depende de G-FIN-RECON.
- M35-2: conector MCP Bancolombia (lectura). Épica E4. Depende de G-BANK-MCP y piloto.
- M35-3: matcher automático. Épica E4. Depende de M35-1 y M9.
- M35-4: match manual con motivo. Épica E4. Depende de M35-3.
- M35-5: cierre de periodo real y retiro de fixture de month-close. Épica E4. Depende de M35-3 y M13-2.
- M35-6: puente M9↔extracto↔M13. Épica E4. Depende de G-FISC.
