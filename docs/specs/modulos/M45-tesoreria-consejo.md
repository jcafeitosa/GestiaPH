# M45 Tesorería consejo / fondos: spec técnica
Status: `spec-only`. Solo hay el role `tesorero_consejo` (`apps/api/src/auth/roles.ts:13`) y la lista `COUNCIL_SHELL_ROLES` (`roles.ts:26-31`). No hay sub-ledger, fondos ni extraordinarias en código.

Gates:
- Sin gate propio en la tabla 2026-12-09 (`docs/programa/critico-consolidado.md`, L20–50). Catálogo marca gate "—" (`docs/programa/catalogo-modulos.md:81`).
- Dependencias indirectas: G-FIN-RECON (`doc cumplido`, L45) y G-FISC (`en progreso`, L31), porque el sub-ledger depende de M35/M36 y del libro de M13.

Fuentes:
- [../../product/modulo-tesoreria-consejo-fondos-m45.md](../../product/modulo-tesoreria-consejo-fondos-m45.md) (stub, 439 bytes)
- [../../product/modulo-tesoreria-caja-menor-fondos.md](../../product/modulo-tesoreria-caja-menor-fondos.md) (GAP-22, extensión M13)
- [../../programa/catalogo-modulos.md](../../programa/catalogo-modulos.md) (M45, DB-D, E4 ext.)

## Escopo
Entra (según el stub): sub-ledger para `tesorero_consejo`, fondo de imprevistos, extraordinarias aprobadas en asamblea (M10).
Fuera del stub, sin definir: fondos de reserva, cuotas extraordinarias de cobro (son M8/M9), inversiones.
El stub no describe capacidades. Esta spec no puede cerrarse hasta que exista el documento completo de producto.
Público: tesorero del consejo (DB-D).

## Atores y permisos
- `tesorero_consejo`: role real en `apps/api/src/auth/roles.ts:13`; parte de `COUNCIL_SHELL_ROLES` (L26-31). El shell de consejo lo acepta en `hasCouncilShellAccess` (`roles.ts`).
- Lectura de month-close: el consejo tiene acceso por `hasCouncilShellAccess` (`apps/api/src/modules/finance/handlers.ts:17-19`). Eso no es permiso de sub-ledger.
- RBAC de sub-ledger: no implementado.

## Capacidades
1. Registrar fondo de imprevistos con saldo y movimientos (planejado; stub).
2. Registrar extraordinaria aprobada en asamblea con referencia al acta M10 (planejado).
3. Bloquear movimiento sin aprobación de M36 (planejado; no implementado).
4. Vista de sub-ledger para tesorero de consejo (planejado).

## Modelo de datos
Sem tabela. `apps/api/src/db/schema.ts` só tem `managementCompanies`, `coproperties`, `memberships`. Stub: "Dependencia código: slice M35/M36 ENT en PostgreSQL. Alternativa: extensión M8 hasta M45 GA." Sem tabla: não implementado.

## API y contratos
- Não implementado. Nenhuma rota de fondos em `apps/api/src/app.ts`.
- `packages/contracts/src/` sem esquema de fondo.

## Integraciones y eventos
- M10 (asamblea): aprobación de extraordinarias. Aprovação modelada em `apps/api/src/modules/domain/dev-fixtures.ts:7-18` (`ApprovalRecord`, `module_ref: "M36" | "M32" | "M10"`), sem persistência.
- M35: movimientos del fondo deben conciliarse (planejado).

## Estado real en el repo (evidencia)
- `apps/api/src/auth/roles.ts:13`: role `tesorero_consejo`.
- `apps/web/src/pages/ConsejoFinanzasPage.tsx`: página de consejo sin sub-ledger, solo month-close.
- Búsqueda de `fondo|imprevist|extraordinar|tesorer` en `apps/api/src/modules` y `apps/web/src`: sin implementación de fondos.

## Criterios de aceptación para desarrollo
- Test: extraordinaria sin acta de aprobación M10/M36 es rechazada.
- Test: el saldo del fondo es igual a la suma de movimientos firmados.
- Test: `tesorero_consejo` de copropiedad A no ve fondos de B.
- Test: retiro sobre fondo sin saldo suficiente es rechazado.

## Riesgos y dependencias (máx 5)
1. Stub de 439 bytes: el alcance no está definido; no debe desarrollarse sin documento completo.
2. Depende de M35/M36 en PostgreSQL, que no existen.
3. Alternativa en el stub (extender M8) mezcla cuotas de residentes con fondos del consejo.
4. Sin RLS real (G-TENANT).
5. Sin gate propio: la aprobación de cambios de alcance no está asignada.

## Fuera de escopo en esta fase
Inversiones, fondos de reserva no definidos, presentación a asamblea (M36), cobro de cuotas extraordinarias (M8/M9).

## Backlog (IDs `<ID>-<n>`)
- M45-1: completar documento de producto (capacidades y estados). Épica E4 ext. Sin gate; decisión de producto.
- M45-2: modelo `fund` y `fund_movement` con RLS. Épica E4 ext. Depende de G-TENANT.
- M45-3: vinculación a acta de aprobación M10/M36. Épica E4 ext. Depende de M36 en PostgreSQL.
- M45-4: vista sub-ledger para `tesorero_consejo`. Épica E4 ext. Depende de M45-2.
- M45-5: conciliación de movimientos con M35. Épica E4 ext. Depende de G-FIN-RECON.
