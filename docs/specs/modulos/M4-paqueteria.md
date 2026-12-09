# M4 Paquetería: spec técnica
Status: `fixture` — existe `GET /v1/parcels/pending` sobre una fila en memoria (`apps/api/src/modules/operations/handlers.ts:382-390`, `apps/api/src/modules/domain/dev-fixtures.ts:289-296`). Sin estados del producto, sin escritura, sin tabla. Lo demás: "no implementado".

Gates:
- G-TENANT: `en progreso`, bloquea GA E1–E6 (`docs/programa/critico-consolidado.md:25`).
- G-OPS: `en progreso`, bloquea SLA E1 GA (`critico-consolidado.md:33`). Los IDs `G-OPS-02` y `G-OPS-04` citados en `docs/product/departamento-administrativo-operaciones.md:59-61` no aparecen en la tabla canónica.
- G-DPA-BIO: `abierto`, bloquea GA biometría/portería. Afecta la "foto del paquete" (debate-coo R2, `critico-consolidado.md:71`); queda sujeto a revisión.

Fontes:
- [modulo-paqueteria-correspondencia.md](../../product/modulo-paqueteria-correspondencia.md) (`status: accepted`, `module_id: M4`): canónico.
- [modulo-paqueteria.md](../../product/modulo-paqueteria.md): duplicado citado en el catálogo (`catalogo-modulos.md:35`); no usar como fuente de estados.
- [departamento-administrativo-operaciones.md](../../product/departamento-administrativo-operaciones.md) (G-OPS-04 paquetes >72 h).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) fila M4 (líneas 30, 35–36: tres filas, dos duplicadas).

## Escopo
- Dentro: recepción de paquete en portería, asignación a unidad, notificación al destinatario, entrega con firma u OTP, devolución por plazo vencido, inventario de bodega, KPIs de tiempo recepción→entrega.
- Fuera: gestión de courier externo, facturación logística, OCR de etiquetas (fase 2 con confirmación humana, `modulo-paqueteria-correspondencia.md`, "Límites").
- Público: P-CAM (portería), P-RES (residente), Administrador PH.

## Atores y permisos
- Rol `porteria` y `admin_ph` pueden listar (`handlers.ts:382-390`).
- Residente: ver y recibir notificación en app: no implementado.
- RBAC real vs planeado: listado real con `porteria` o `admin_ph`; estados y registro: no implementado.

## Capacidades
1. Listar paquetes pendientes de la copropiedad. Real como fixture: `GET /v1/parcels/pending` (`apps/api/src/app.ts:150-151`).
2. Registrar recepción (`Recibido`) con `unit_id` o destinatario libre y `received_by_staff_id`. No implementado.
3. Notificar destinatario (`Notificado`) con idempotencia por paquete. No implementado.
4. Entregar (`Entregado`) con firma u OTP y `delivered_to_person`. No implementado.
5. Marcar devuelto (`Devuelto`) al vencer plazo configurado. No implementado; plazo no definido en repo.
6. Emitir eventos `ParcelReceived`, `ParcelNotified`, `ParcelDelivered`, `ParcelReturned`. No implementado.
7. KPIs: pendientes hoy/vencidos y tiempo medio recepción→entrega (7 días). No implementado.

## Modelo de dados
- Sin tabla. Tipo `ParcelPending { id, copropertyId, recipient_unit, received_at }` (`apps/api/src/modules/domain/dev-fixtures.ts:116-121`); fila única en `dev-fixtures.ts:289-296`.
- Entidades de producto no implementadas: `Parcel` con estados `Recibido | Notificado | Entregado | Devuelto` (`modulo-paqueteria-correspondencia.md`, diagrama de estados). El tipo en memoria no tiene campo de estado.
- `apps/api/src/db/schema.ts` no tiene entidad de paquete.

## API e contratos
- Real: `GET /v1/parcels/pending` → `handleListParcels` (`apps/api/src/modules/operations/handlers.ts:382-390`).
- No implementado: `POST /v1/parcels`, `PATCH /v1/parcels/:id/deliver`, `PATCH /v1/parcels/:id/return`.
- Contratos: "no implementado" en `packages/contracts/src/`.
- UI: `apps/web/src/pages/PorteriaPage.tsx:85-95` muestra "Paquetes pendientes" con `recipient_unit`; la etiqueta es-CO "Paquetes pendientes (M4)" (`apps/web/src/locales/es-CO.ts:96`) expone el ID de módulo al usuario.

## Integraciones e eventos
- M1 (unidad), M3 (visitante que retira), M6 (plantillas de aviso): no implementadas.
- App Campo offline-first con sync: no implementado.
- Eventos de dominio: sólo nombrados en producto.

## Estado real no repo (evidência)
- `apps/api/src/modules/domain/dev-fixtures.ts:289-296` — `pkg-001`, unidad `1204`, `received_at` fijo.
- `apps/api/src/modules/domain/dev-fixtures.ts:500-502` — `listParcels` filtra por copropiedad.
- Test: no hay test de paquetes en `apps/api/src/modules/*.test.ts` (sólo visitantes en `p0-p1-routes.test.ts:58-68`).
- Sin escritura ni estados.

## Critérios de aceite para desenvolvimento
1. Estados sólo transicionan según el diagrama: `Recibido→Notificado→Entregado|Devuelto`; cualquier otra transición responde 409 (test de tabla de transiciones).
2. Re-escaneo del mismo paquete no genera segunda notificación (test de idempotencia por `parcel_id`).
3. `GET /v1/parcels/pending` excluye `Entregado` y `Devuelto` y respeta `copropertyId` (test de fuga cross-tenant, G-TENANT).
4. Entrega sin `delivered_to_person` o sin firma/OTP responde 400.
5. Paquete sin unidad identificable queda en "Sin identificar" y es buscable (test).

## Riscos e dependências
1. Sin estado persistido, el KPI de tiempo y los paquetes >72 h (G-OPS-04) no se pueden calcular.
2. Plazo de devolución no está definido en el repo; no inventar valor: parametrizar por copropiedad.
3. Foto del paquete y datos del destinatario requieren aviso (G-DPA-BIO) antes de persistir imágenes.
4. Duplicidad de specs (`modulo-paqueteria.md` vs `modulo-paqueteria-correspondencia.md`) puede generar dos modelos.
5. Dependencia de notificaciones (M6/ADR-020) sin implementación.

## Fora de escopo nesta fase
- Gestión de courier y facturación logística.
- OCR de etiquetas (fase 2).
- Casilleros físicos o hardware de bodega.

## Backlog (IDs `<ID>-<n>`)
- M4-1: tabla `parcels` con estado, RLS y test de fuga (E1; depende G-TENANT).
- M4-2: `POST /v1/parcels` y transición `Recibido→Notificado` idempotente (E1; depende M6, G-OPS).
- M4-3: entrega con firma/OTP y `delivered_to_person` (E1; depende G-DPA-BIO para firma/foto).
- M4-4: devolución por plazo configurable (E1 ext.; depende definición de plazo por copropiedad).
- M4-5: KPIs pendientes/vencidos y alerta G-OPS-04 (E1 ext.; depende M4-2..M4-4).
- M4-6: App Campo offline-first con sync (E1 ext.; depende G-MOBILE-STORE para binario nativo).
