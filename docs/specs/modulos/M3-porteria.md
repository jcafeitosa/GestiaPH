# M3 Portería y acceso: spec técnica
Status: `fixture` — existe lectura de visitantes en memoria (`apps/api/src/modules/operations/handlers.ts:369-380`, `apps/api/src/modules/domain/dev-fixtures.ts:280-287`). Sin tabla, sin escritura, sin QR, sin integración con hardware. El resto de capacidades: "no implementado".

Gates:
- G-TENANT: `en progreso`, bloquea GA E1–E6 (`docs/programa/critico-consolidado.md:25`). RLS sólo cubre `coproperties`, `management_companies`, `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-3`).
- G-OPS: `en progreso`, bloquea SLA E1 GA (`critico-consolidado.md:33`). Runbook portería/MQTT es borrador (`docs/ops/runbook-porteria-mqtt.md:3`).
- G-DPA-BIO: `abierto`, bloquea GA biometría/portería (`critico-consolidado.md:71`). Biometría off por defecto.
- G-HW-OEM: `en progreso`, bloquea GA E6 y escritura E2 (`critico-consolidado.md:34`). Aplica sólo al alcance con hardware (ver M12).

Fontes:
- [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md)
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) fila M3 (línea 29 / 34 duplicada)
- [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md)

## Escopo
- Dentro: registro de visitante, autorización de visita con ventana, ingreso/salida walk-in, bitácora de ingreso ligada a turno (`staff_id`), vista de visitantes activos para portería.
- Fuera de esta fase: integración con lectores OEM (M12), enrolamiento facial/huella (G-DPA-BIO), QR dinámico, LPR de vehículos (P3 en producto), llamada de citofonía (M15), paquetes (M4).
- Público: P-CAM (vigilante/portería) y P-RES (residente que invita). Shell de operación: PWA/App Campo + web demo (catálogo, M3).

## Atores y permisos
- Rol `porteria` (`apps/api/src/auth/roles.ts:16`) y `admin_ph` (`roles.ts:9`).
- RBAC real: `GET /v1/porteria/visitors` permite `porteria` y `admin_ph` (`apps/api/src/modules/operations/handlers.ts:369-380`).
- Residente invita visitante: no implementado (no hay ruta de creación).
- Membresía de prueba: `DEV_USER_DELTA` con `roles: ["porteria"]` en `apps/api/src/tenant/dev-store.ts:34-37`, sólo para E0.

## Capacidades
1. Listar visitantes activos de la copropiedad activa. Real como fixture: `GET /v1/porteria/visitors` devuelve `{ items }` (`handlers.ts:369-380`).
2. Crear visita autorizada (fecha, ventana, nombre, documento) por residente. No implementado.
3. Generar autorización/QR de visita. No implementado.
4. Registrar ingreso walk-in con documento y `staff_id` del turno. No implementado.
5. Registrar salida y cerrar visita. No implementado.
6. Expiración automática de visita temporal. No implementado.
7. Timeline compartida visita ↔ paquete con M4 (`modulo-paqueteria-correspondencia.md`, sección Integraciones). No implementado.
8. Bitácora inmutable de eventos de ingreso. No implementado (la bitácora de incidentes sí existe en memoria, ver M21).

## Modelo de dados
- Sin tabla. Tipo TypeScript `VisitorLog { id, copropertyId, visitor_name, checked_in_at }` (`apps/api/src/modules/domain/dev-fixtures.ts:109-114`). Dato fixture: una fila (`dev-fixtures.ts:280-287`).
- `apps/api/src/db/schema.ts` sólo define `managementCompanies`, `coproperties`, `memberships` (`schema.ts:11,29,50`). Sin entidad `visitor`, `visit` ni `access_authorization`.
- Entidades de producto (no implementadas): `Visit`, `VisitAuthorization`, `Person` (enlace M1).

## API e contratos
- Real: `GET /v1/porteria/visitors` (`apps/api/src/app.ts:147-148` → `handleListVisitors`).
- No implementado: POST de visita, PATCH de salida, invitación de residente.
- Contratos: `packages/contracts/src/operations.ts` define sólo `obligation*` y `pqrs*`; no hay esquema de visitante. "no implementado" en `packages/contracts/src/`.
- Tests: `apps/api/src/modules/p0-p1-routes.test.ts:58-68` ("porteria can list visitors").
- UI: `apps/web/src/pages/PorteriaPage.tsx:45-52` lista visitantes con `row.visitor_name` y `checked_in_at` (sin formato de fecha ni estado).

## Integraciones e eventos
- Ninguna implementada. Producto prevé eventos `access.granted/denied` desde M12 y push al residente (`modulo-control-acceso-hardware.md`, "Flujos de usuario").
- Dependencias de M6 (plantillas de aviso) y M1 (unidad) no existen en código como integración.

## Estado real no repo (evidência)
- `apps/api/src/modules/domain/dev-fixtures.ts:280-287` — visitante `vis-001` en memoria.
- `apps/api/src/modules/domain/dev-fixtures.ts:496-497` — `listVisitors` filtra por `copropertyId` (`scope`, `dev-fixtures.ts:305-309`).
- `apps/api/src/tenant/dev-store.ts:3` — comentario: "E0 in-memory fixtures; replaced by PostgreSQL + Better Auth in E0.2".
- Sin escritura: no hay `POST` de visitantes en `apps/api/src/app.ts`.
- Catálogo: M3 P0 demo, épica E1 (`catalogo-modulos.md:29`).

## Critérios de aceite para desenvolvimento
1. Tabla `visits` con RLS por `coproperty_id` y test de fuga cross-tenant (G-TENANT); el test debe fallar si una `porteria` de la copropiedad A lee visitas de B.
2. `POST /v1/porteria/visits` rechaza ventana vencida y crea visita con `staff_id` del turno; verificable con test de integración.
3. Ingreso walk-in registra `visitor_document` y `staff_id`; sin ellos responde 400.
4. Expiración: una visita con ventana vencida no aparece en `GET /v1/porteria/visitors`.
5. Ruta de residente `POST` de visita sólo para membresía `residente` de la unidad destino.
6. Ninguna biometría se persiste si la política de G-DPA-BIO no está activa (test de negativo).

## Riscos e dependências
1. G-TENANT abierto: sin RLS en dominio, cualquier tabla nueva puede filtrar datos entre conjuntos.
2. G-DPA-BIO/avisos: captura de documento de visitante requiere aviso aprobado; hoy `G-DPA-BIO` sin avisos aprobados.
3. Dependencia de M1 (unidad/persona) y M2 (RBAC) para resolver destinatario.
4. Runbook de portería en borrador (G-OPS) sin SLA definido.
5. Eventos de hardware (M12) no existen; el flujo walk-in debe funcionar sin hardware.

## Fora de escopo nesta fase
- Lectores, torniquetes, QR de acceso físico (M12).
- Citofonía (M15), paquetes (M4), mudanzas (M18).
- Reconocimiento facial y huella (G-DPA-BIO-STAFF y G-DPA-BIO).
- Cálculo de asistencia de colaboradores (M39).

## Backlog (IDs `<ID>-<n>`)
- M3-1: tabla `visits` + migración con RLS y test de fuga (E0/E1; depende G-TENANT).
- M3-2: `POST /v1/porteria/visits` y `PATCH /v1/porteria/visits/:id/checkout` (E1; depende G-TENANT, G-OPS).
- M3-3: invitación de residente y `VisitAuthorization` con ventana (E1; depende M1, M2).
- M3-4: QR de visita sin hardware (E1; depende G-DPA-BIO para datos de documento).
- M3-5: expiración automática y timeline con M4 (E1 ext.; depende M4-2).
- M3-6: enlace con eventos M12 `access.granted/denied` (E2; depende G-HW-OEM).
