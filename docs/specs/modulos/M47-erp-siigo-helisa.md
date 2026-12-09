# M47 ERP Siigo / Helisa: spec técnica
Status: `spec-only`. No hay exportación, importación ni cliente de Siigo, Helisa o PT en `apps/api`, `apps/web` ni `packages/contracts`. El documento de producto es un stub de 324 bytes.

Gates:
- GAP-C01 (auditoría 2026-12-08, `docs/product/auditoria-recompetencia-2026-12-08.md`): administradoras maduras con integración contable viva. Es un gap de auditoría, no un gate de la tabla de `docs/programa/critico-consolidado.md`. No se encuentra en la tabla 2026-12-09.
- G-FISC: `en progreso` (`critico-consolidado.md:31`). El piloto de M47 es posterior a M13 sandbox DIAN. Bloquea.
- Migración U32 en M1 (batch, sin sync viva): dependencia de `catalogo-modulos.md:83`.

Fuentes:
- [../../product/modulo-integracion-contable-siigo-helisa-m47.md](../../product/modulo-integracion-contable-siigo-helisa-m47.md) (stub, 324 bytes)
- [../../programa/catalogo-modulos.md](../../programa/catalogo-modulos.md) (M47, DB-A, E4 ext., GAP-C01; L83)
- [../../programa/auditoria-individual-modulos-personas.md](../../programa/auditoria-individual-modulos-personas.md) (L565)

## Escopo
Entra (según catálogo y stub): export/import de plan contable hacia Siigo, Helisa y PT; sincronización contable de la administradora; piloto posterior a M13 sandbox DIAN.
Fuera: ERP completo de administradora, migración batch U32 (es M1), contabilidad de la copropiedad (M13).
Público: administradora (DB-A).

## Atores y permisos
- Administradora (DB-A): planejado.
- Contador: planejado.
- RBAC real: no implementado. Ningún role de ERP en `apps/api/src/auth/roles.ts`.

## Capacidades
1. Exportar plan contable y asientos en formato compatible con Siigo (planejado).
2. Exportar a Helisa (planejado).
3. Importar plan contable desde Siigo/Helisa (planejado).
4. Sincronización viva con API del ERP (planejado; el catálogo marca GAP-C01 como dependencia).
Nota: el stub solo describe export/import plano y piloto. La sincronización viva no está definida.

## Modelo de datos
Sin tabla. Dependencia de M13 (`journal_*`, planeado en `modulo-contabilidad-dian-niif.md`). Sin tabla: no implementado.

## API y contratos
- No implementado. Ninguna ruta `/v1/erp/*` ni `/v1/export/*` en `apps/api/src/app.ts`.
- `packages/contracts/src/` sin esquema de ERP.

## Integraciones y eventos
- Siigo y Helisa: sin conector en el repo.
- PT: mencionado en el stub, sin evidencia de formato.
- Evento planejado: `ledger.export.completed` (sin emisión).

## Estado real en el repo (evidencia)
- `docs/product/modulo-integracion-contable-siigo-helisa-m47.md`: stub, 324 bytes.
- Búsqueda de `siigo|helisa` en `apps/api/src`, `apps/web/src`, `packages/contracts/src`: sin implementación.
- `docs/programa/catalogo-modulos.md:83`: M47 en tabla maestra, fuera del bloque de integraciones M21–M26.

## Criterios de aceptación para desarrollo
- Test: export de plan contable produce archivo con cuentas PUC válidas (código, nombre, naturaleza).
- Test: import de un archivo con cuenta duplicada es rechazado sin escribir.
- Test: export de asientos de un periodo cerrado es reproducible (mismo hash).
- Test de tenant: export de administradora A no contiene asientos de B.

## Riesgos y dependencias (máx 5)
1. Stub de 324 bytes: el alcance real no está definido.
2. Depende de M13 libro PUC, que no existe.
3. GAP-C01 no es gate en la tabla; sin dueño de decisión explícito.
4. Formatos Siigo/Helisa sin especificación en el repo.
5. Sincronización viva requiere credenciales del cliente y contrato con el proveedor (no evidenciado).

## Fuera de escopo en esta fase
Migración batch U32 (M1), ERP completo, sincronización viva sin piloto, contabilidad de copropiedad (M13).

## Backlog (IDs `<ID>-<n>`)
- M47-1: completar documento de producto con formatos Siigo y Helisa. Épica E4 ext. Decisión de producto (GAP-C01).
- M47-2: export de plan contable PUC. Épica E4 ext. Depende de M13-1.
- M47-3: import de plan contable con validación. Épica E4 ext. Depende de M47-2.
- M47-4: export de asientos por periodo cerrado. Épica E4 ext. Depende de M13-2.
- M47-5: piloto con administradora después de M13 sandbox DIAN. Épica E4 ext. Depende de G-FISC.
