# M23 Patrimonio y activos: spec técnica
Status: `spec-only` — sin código: no hay entidad de activo, ruta, tabla ni componente. Búsqueda `asset|activo|patrimon` en `apps/api/src`, `packages/contracts/src` y `apps/web/src` sin implementación.

Nota de ID: el catálogo canónico asigna M23 (`docs/programa/catalogo-modulos.md:60`). El doc de producto declara `module_id: M15` (`docs/product/modulo-patrimonio-activos.md:129`) y el catálogo legado "Operación extendida (M15–M17)" (línea ~267) también usa M15. M15 canónico es citofonía. Esta spec usa M23.

Gates:
- G-TENANT: `en progreso`, bloquea GA E1–E6 (`docs/programa/critico-consolidado.md:25`).
- G-FISC: `en progreso` (`critico-consolidado.md:31`); la depreciación y alta contable se conectan con M13, épica E4.
- Sin gate propio en la tabla canónica; no hay gate de patrimonio registrado.

Fontes:
- [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) (`status: draft`).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) fila M23 (línea 60): P2, épica E5 ext., Web.
- [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (relación con órdenes de trabajo M11).

## Escopo
- Dentro: ficha de activo (nombre, categoría, ubicación, fecha de instalación/garantía, valor referencial, estado), historial de mantenimiento vía M11, documentos adjuntos, reporte de valor patrimonial al consejo, etiquetas QR opcionales.
- Fuera: depreciación NIIF automática (no es el alcance de M23; sólo alta contable en M13), política de acceso a CCTV (CSO), inventario contable.
- Público: administrador PH (CRUD), jefe de mantenimiento, contador (lectura para M13), consejo (reportes).

## Atores y permisos
- Administrador PH: CRUD de activos, ubicación y responsable (planeado).
- Jefe de mantenimiento: historial y órdenes (planeado).
- Contador: lectura para alta contable en M13 (planeado; rol `accountant` existe en `apps/api/src/auth/roles.ts:10`).
- Consejo: reportes de valor y riesgos (planeado; roles `presidente_consejo` y `consejero` en `roles.ts:11-12`).
- RBAC real: no implementado.

## Capacidades
1. Crear, editar y dar de baja un activo con estado `Operativo | En mantenimiento | Fuera de servicio | Baja`. No implementado.
2. Registrar ubicación (torre, sótano, zona) y responsable. No implementado.
3. Vincular órdenes de trabajo M11 y ver historial de servicio. No implementado; la entidad `WorkTask` existe en memoria (`apps/api/src/modules/domain/dev-fixtures.ts:70-84`) sin campo de activo.
4. Adjuntar documentos (contrato de mantenimiento, garantía). No implementado.
5. Calcular valor referencial para el consejo (sin depreciación automática). No implementado.
6. Generar QR por activo para etiqueta en sitio (opcional). No implementado.
7. Tratar CCTV como activo (ubicación, contrato de mantenimiento) sin acceso a grabaciones. No implementado.

## Modelo de dados
- Sin tabla. Entidad prevista `Asset { id, coproperty_id, name, category, location, install_date, warranty_until, value_ref, status, responsible_id }`.
- `apps/api/src/db/schema.ts` no contiene `assets` (`schema.ts:11,29,50` sólo define compañías, copropiedades y membresías).

## API e contratos
- No implementado. Ninguna ruta `assets` o `activos` en `apps/api/src/app.ts`.
- Contratos: no implementado en `packages/contracts/src/`.

## Integraciones e eventos
- M11 (órdenes de trabajo), M13 (alta contable y depreciación), M21 (CCTV como referencia), M16 (documentos), M14 (reporte al consejo).
- Ninguna implementada.

## Estado real no repo (evidência)
- Sin código de activos (búsqueda sin resultados).
- `apps/api/src/modules/domain/dev-fixtures.ts:70-84`: `WorkTask` sin relación a activo.
- Status del doc: `draft` .

## Critérios de aceite para desenvolvimento
1. Tabla `assets` con RLS por `coproperty_id`; test de fuga cross-tenant (G-TENANT).
2. Activo dado de baja no aparece como candidato en nuevas órdenes de M11 (test).
3. Valor referencial se muestra con etiqueta "referencial"; ningún cálculo de depreciación se persiste en M23 (test de contrato).
4. Órdenes de M11 vinculadas a un activo aparecen en su historial (test de integración).
5. Contador puede leer activos y no editarlos (test de RBAC).

## Riscos e dependências
1. Conflicto de ID M15 con citofonía puede asignar tickets a módulo equivocado.
2. Valor referencial sin política contable definida: no inventar método.
3. CCTV como activo requiere separar datos de grabación (CSO).
4. Depende de M11 (órdenes) y M13 (contabilidad), ambos en épicas posteriores.
5. Sin gate propio: riesgo de avanzar sin revisión contable.

## Fora de escopo nesta fase
- Depreciación NIIF automática.
- Acceso o retención de grabaciones CCTV.
- Inventario de bodega y compras (M16/M24).

## Backlog (IDs `<ID>-<n>`)
- M23-1: tabla `assets` con RLS, CRUD y estados (E5 ext.; depende G-TENANT).
- M23-2: vínculo `asset_id` en órdenes M11 e historial (E5 ext.; depende M11).
- M23-3: documentos adjuntos vía M16 (E5 ext.; depende M16).
- M23-4: reporte de valor referencial al consejo (E5 ext.; depende M14, decisión contable).
- M23-5: alta contable en M13 (E4 ext.; depende G-FISC).
- M23-6: etiqueta QR opcional por activo (E5 ext.; depende M23-1).
