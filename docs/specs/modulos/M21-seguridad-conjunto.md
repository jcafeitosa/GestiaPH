# M21 Seguridad del conjunto: spec técnica
Status: `fixture` — bitácora de incidentes en memoria con `POST` y `GET` (`apps/api/src/modules/operations/handlers.ts:280-299` y `:300-352`; `apps/api/src/modules/domain/dev-fixtures.ts:258-270,465-493`). Sin tabla, sin rondas, sin pánico, sin CCTV, sin integración M12. Lo demás: "no implementado".

Nota de ID: el catálogo canónico asigna M21 a seguridad del conjunto (`docs/programa/catalogo-modulos.md:58`). La sección "Plan de integraciones (M21–M26)" del mismo catálogo usa M21 para Wompi (línea ~251) y M25/M26 para edge/MQTT. Los docs de seguridad usan INT-M25/INT-M26. Esta spec usa M21 = seguridad.

Gates:
- G-TENANT: `en progreso`, bloquea GA E1–E6 (`docs/programa/critico-consolidado.md:25`).
- G-OPS: `en progreso` (runbook degradado de portería; `critico-consolidado.md:33`).
- G-LEGAL-MKT: `en progreso`; el doc cita en E1 (`modulo-seguridad-conjunto.md:98`).
- G-HW-OEM: `en progreso`, requerido para rondas QR/E2 y lectura M12 (`critico-consolidado.md:34`; `modulo-seguridad-conjunto.md:99`).
- G-OBS-DASHBOARD: `abierto`, bloquea GA shells M14/M37 (KPIs integrados) (`critico-consolidado.md:54`).

Fontes:
- [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) (incidentes, rondas, pánico, CCTV, KPIs, RACI con CSO).
- [departamento-seguridad-fisica.md](../../product/departamento-seguridad-fisica.md).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) fila M21 (línea 58): P1 slice, E5 ext.

## Escopo
- Dentro: bitácora de seguridad (novedades, incidentes, hallazgos, entrega de turno), seguimiento de incidentes con estados, botón de pánico, rondas con checkpoints, referencias CCTV, planes de emergencia.
- Fuera: central de alarmas, grabación CCTV (retención y acceso judicial es CSO), SIEM.
- Público: administrador PH, coordinador de seguridad / jefe de vigilancia, portería, P-CAM (PWA Campo), residente (reporte opcional).

## Atores y permisos
- Roles reales en handlers: crear incidente con `admin_ph`, `porteria`, `staff` (`apps/api/src/modules/operations/handlers.ts:300-312`). Listar con `admin_ph`, `porteria`, `staff`, `presidente_consejo`, `consejero` (`handlers.ts:280-292`).
- Rol `coordinador_seguridad` o `supervisor_seguridad`: no existe en `apps/api/src/auth/roles.ts:6-17`.
- Residente, P-CAM como shell separada: no implementado.

## Capacidades
1. Crear novedad/incidente/hallazgo/entrega de turno con `kind`, `severity` y `summary` (≥ 5 caracteres). Real como fixture: `POST /v1/security/incidents` → 201 (`handlers.ts:300-352`).
2. Listar incidentes de la copropiedad. Real como fixture: `GET /v1/security/incidents` (`handlers.ts:280-299`).
3. Cambiar estado del incidente (`radicado → en_investigacion → en_tramite → cerrado | archivado`). Sin ruta; `updateIncidentStatus` no existe (la función de estado sólo existe para work tasks).
4. Botón de pánico con acuse de supervisor en < 2 min (KPI-S2 meta). No implementado.
5. Rondas QR con checkpoints y ventana (KPI-S1 ≥ 95 % meta). No implementado.
6. Handoff desde M3 (bitácora con `staff_id`), M12 (`device_id`), PQRS de seguridad. No implementado.
7. Planes de emergencia por copropiedad. No implementado.
8. Referencia CCTV como activo (M23) sin video. No implementado.

## Modelo de dados
- Sin tabla. Tipo `SecurityIncident { id, copropertyId, kind, severity, summary, status, created_at }` (`apps/api/src/modules/domain/dev-fixtures.ts:86-97`).
- `kind` y `severity` coinciden con `packages/contracts/src/security.ts:3-22`, que además admite `en_tramite`, `cerrado`, `archivado`.
- Sin entidades `patrol`, `checkpoint`, `panic_event`, `emergency_plan` en `apps/api/src/db/schema.ts`.

## API e contratos
- Real: `GET /v1/security/incidents` y `POST /v1/security/incidents` (`apps/api/src/app.ts:168-172`).
- Contrato real: `securityIncidentSchema` y `securityIncidentsListSchema` (`packages/contracts/src/security.ts:3-22`). No hay esquema de creación.
- Tipo `intrusion`, `equipment_failure` (producto) no existen en `kind`.
- No implementado: rutas de rondas, pánico, cambio de estado, planes de emergencia.

## Integraciones e eventos
- M12: puerta forzada → sugerir incidente `intrusion`; alarma perimetral → cola supervisor; heartbeat perdido → KPI y ticket `equipment_failure`. No implementado.
- M3: enlace de visitante sospechoso. No implementado.
- M33 SAC: ticket L2 para incidentes escalados. Tipo `SacTicket` en memoria con `tier: "L2"` (`apps/api/src/modules/domain/dev-fixtures.ts:99-105`), sin vínculo con incidentes.

## Estado real no repo (evidência)
- `apps/api/src/modules/domain/dev-fixtures.ts:258-270` — incidente `inc-001` en memoria (estado `en_investigacion`).
- `apps/api/src/modules/domain/dev-fixtures.ts:471-493` — `createSecurityIncident` con estado `radicado`.
- `apps/api/src/modules/domain/dev-fixtures.ts:515-535` — `resetDomainFixtures` deja sólo el primer incidente.
- Tests: `apps/api/src/modules/e2-operations-slice.test.ts:98-113` (porteria crea incidente → 201).
- UI: `apps/web/src/pages/PorteriaPage.tsx:76-83` listado (formulario "Novedad / incidente" en la misma página); etiqueta es-CO "Seguridad e incidentes (M21)" (`apps/web/src/locales/es-CO.ts:93`).
- Sin tabla en `apps/api/db/migrations/` para incidentes.

## Critérios de aceite para desenvolvimento
1. `incidents` con RLS por `coproperty_id` y test de fuga (G-TENANT).
2. Transiciones de estado sólo las permitidas; `cerrado` exige campos de cierre (KPI-S3: 100 % de críticos completos).
3. Pánico crea incidente `critical` y notifica supervisor; test de tiempo de acuse con reloj simulado.
4. Rondas: checkpoint fuera de ventana queda marcado; KPI-S1 se calcula sobre datos persistidos.
5. Lectura de incidentes por `presidente_consejo` no muestra datos personales de visitantes (test de RBAC).
6. `POST` con `summary` menor a 5 caracteres responde 400 (ya cubierto en `handlers.ts:316-323`; mantener test).

## Riscos e dependências
1. Sin tabla, los incidentes se pierden al reiniciar la API (fixture en memoria).
2. Rol de coordinador/supervisor de seguridad no existe en RBAC; sin él no hay cierre con segregación de funciones.
3. Integración con M12 bloqueada por G-HW-OEM y ACL MQTT (M12-3).
4. KPI meta (MTTA < 2 min, ≥ 95 % rondas) son metas de piloto, no validadas.
5. Dashboards integrados dependen de G-OBS-DASHBOARD.

## Fora de escopo nesta fase
- CCTV: grabación, retención y acceso judicial (política CSO).
- Central de alarmas y SIEM.
- Planes de emergencia con cuerpos de bomberos u organismos externos.

## Backlog (IDs `<ID>-<n>`)
- M21-1: tabla `security_incidents` con RLS, migración y test de fuga (E1; depende G-TENANT).
- M21-2: `PATCH /v1/security/incidents/:id/status` con máquina de estados (E1; depende M21-1, rol supervisor).
- M21-3: rol supervisor de seguridad en RBAC (E1; depende M2, decisión CSO).
- M21-4: botón de pánico y acuse (E1 ext.; depende G-OPS).
- M21-5: rondas QR con checkpoints (E2; depende G-HW-OEM para lectores).
- M21-6: handoff M12 (puerta forzada, heartbeat) (E2; depende M12-6, M12-7).
- M21-7: planes de emergencia y CCTV como referencia de M23 (E5 ext.; depende M23-1).
