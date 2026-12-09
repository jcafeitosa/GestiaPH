# M12 IoT / MQTT: spec técnica
Status: `spec-only` — no hay cliente MQTT, agente edge, adaptador OEM, tópico ni ruta de dispositivo en código. Evidencia de infraestructura: contenedor de broker en `compose.yaml:35-39` y `infra/mqtt/mosquitto.conf:1-2` (`listener 1883`, `allow_anonymous true`, sin TLS ni ACL), sin consumidor en la API (`MQTT_BROKER` aparece en `compose.yaml:61` pero `apps/api/src/env.ts:8-30` no lo lee).

Gates:
- G-HW-OEM: `en progreso`, bloquea escritura E2 y GA E6 (`docs/programa/critico-consolidado.md:34`, mapa E2 en línea 148). Acta lab H1 no ejecutada: `docs/programa/acta-lab-h1-hardware.md:7` ("laboratorio no montado aún").
- G-TENANT: `en progreso`, exige prefijo de tenant en MQTT (`critico-consolidado.md:25`).
- G-OPS: `en progreso`; runbook MQTT borrador (`docs/ops/runbook-porteria-mqtt.md:3`). El producto cita `G-OPS-02` (MQTT caído) en `docs/product/departamento-administrativo-operaciones.md:59`, ID ausente de la tabla canónica.

Fontes:
- [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) (arquitectura lógica, Access Service, adaptadores).
- [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) (matriz OEM, tópicos MQTT, SyncJob).
- [ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md), [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) fila M12 (línea 49; "API + Campo", demo story, E2).
- Conflicto de IDs: el catálogo usa M25 y M26 para "edge acceso" y "MQTT producción" (líneas ~ 251–253) mientras el doc de hardware usa INT-M25/INT-M26.

## Escopo
- Dentro: modelo normalizado `Device`, `Door`, `Credential`, `AccessEvent`; adaptadores OEM; agente edge opcional; broker MQTT con ACL por tenant; comandos de apertura auditados; health de dispositivos.
- Fuera de esta fase: certificación de cualquier OEM sin acta lab; biometría activa (G-DPA-BIO); integración de citofonía (M15 modo B depende de M12).
- Público: operación de portería (P-CAM) y administrador (P-ADM). Shell: API + App Campo.

## Atores y permisos
- Planeado: administrador PH configura dispositivos y puertas; portería solicita apertura remota con motivo; CSO lee eventos (RACI en `modulo-seguridad-conjunto.md`, sección "RACI").
- RBAC real: no hay rutas de dispositivos. Sin rol de operador de hardware en `apps/api/src/auth/roles.ts:6-17`.
- Credenciales de dispositivos y API keys: "solo servidor" (producto), no implementado.

## Capacidades
1. Registrar dispositivo (marca, modelo, IP/VLAN, puerta asociada). No implementado.
2. Catálogo de puertas/zonas con mapeo lógico. No implementado.
3. Recibir eventos de acceso por webhook (`POST /v1/webhooks/access/:vendor`) o por MQTT. No implementado.
4. Publicar comandos `gestiaph/{coproperty_id}/access/command/{door_id}` para apertura remota con motivo. No implementado.
5. Publicar health `gestiaph/{coproperty_id}/access/health/{device_id}` y alarma `.../security/alarm/{device_id}`. No implementado.
6. Dedupe de eventos por `(device_id, vendor_event_id)`. No implementado.
7. Cola `SyncJob` con estados `pending | in_progress | succeeded | failed | dead_letter`. No implementado.
8. Lista negra propagada a lectores y revocación con confirmación por dispositivo. No implementado.

## Modelo de dados
- Sin tabla. `apps/api/src/db/schema.ts` sólo tiene `managementCompanies`, `coproperties`, `memberships` (`schema.ts:11,29,50`).
- Sólo rastro: `WorkTask.source_type` admite `"mqtt"` (`apps/api/src/modules/domain/dev-fixtures.ts:79`) y `packages/contracts/src/workforce.ts:15`. No hay productor.
- Entidades de diseño (no implementadas): `Device`, `Door`, `Credential`, `AccessEvent`, `SyncJob` (`integracion-hardware-acceso.md`).

## API e contratos
- No implementado (ruta prevista por el doc, sin código en `apps/api/src/app.ts`): `GET /v1/coproperties/:id/access/devices`, `POST /v1/access/sync/trigger`, `POST /v1/access/visitors/:id/provision`, `POST /v1/access/doors/:id/unlock`, `GET /v1/access/events`, `POST /v1/webhooks/access/:vendor`.
- Real y ajeno a M12: `POST /v1/webhooks/wompi` (`apps/api/src/app.ts:185`).
- Directorios previstos `apps/api/src/access/` y `apps/access-agent/`: no existen (verificado).
- Contratos: "no implementado" en `packages/contracts/src/`.

## Integraciones e eventos
- Tópicos previstos (diseño): `gestiaph/{coproperty_id}/access/event/{device_id}`, `.../access/command/{door_id}`, `.../access/health/{device_id}`, `.../security/alarm/{device_id}`, `.../attendance/...`, `.../indoor/{player_id}/health` (`integracion-hardware-acceso.md:134-136`).
- Consumidores previstos: M3 (visitante), M21 (alarma, puerta forzada → incidente `intrusion`), M15 (apertura post-llamada), M20 (health de reproductores), M39 (asistencia).
- Broker real: sin ACL, anónimo, sin TLS (`infra/mqtt/mosquitto.conf:1-2`). Prohibido para producción.

## Estado real no repo (evidência)
- `compose.yaml:35-39` servicio `mqtt` con volumen `infra/mqtt/mosquitto.conf`.
- `compose.yaml:61` `MQTT_BROKER` en servicio `api`; `apps/api/src/env.ts:8-30` no lo consume.
- `grep -i mqtt apps/api/src packages` sólo devuelve `dev-fixtures.ts:79` y `workforce.ts:15`.
- `docs/engineering/integracion-hardware-acceso.md:242,245`: "Hoy: diseño solamente".
- Matriz OEM: ZKTeco y Hikvision marcadas "Certificado" en el doc (`integracion-hardware-acceso.md:22-24`), pero `acta-lab-h1-hardware.md:7` indica laboratorio no montado; la marca no está certificada.

## Critérios de aceite para desenvolvimento
1. Broker en producción rechaza conexiones anónimas y usa TLS (test de integración con cliente sin credenciales debe fallar).
2. Un cliente del tenant A no puede suscribirse ni publicar en `gestiaph/<tenant-B>/#` (test ACL).
3. Evento duplicado con mismo `(device_id, vendor_event_id)` se persiste una vez.
4. `POST` de apertura sin motivo responde 400 y genera registro de bitácora inmutable.
5. Dispositivo sin heartbeat durante la ventana configurada genera alerta `equipment_failure` (test de temporizador).
6. Latencia de evento a UI medida en acta lab; ningún SLA de "< 5 s" se da por cumplido sin medición (KPI-S5 de M21 es meta).

## Riscos e dependências
1. G-HW-OEM abierto de facto: sin acta lab firmada no hay OEM certificado ni escritura en E2.
2. Broker sin ACL/TLS en compose: riesgo de fuga entre conjuntos (G-TENANT).
3. Conflicto de IDs M25/M26 con INT-M25/INT-M26 y con catálogo de integraciones.
4. Credenciales de dispositivos sin gestión de secretos definida.
5. Dependencia de G-OPS para modo degradado manual de portería.

## Fora de escopo nesta fase
- Certificación comercial de OEM; sin acta, ninguna marca puede declararse "soportada".
- Reconocimiento facial/huella en dispositivo (G-DPA-BIO).
- LPR vehicular (P3).
- Reloj biométrico de asistencia completo (M39).

## Backlog (IDs `<ID>-<n>`)
- M12-1: acta lab H1 ejecutada con firmware y medición (E2; depende G-HW-OEM; sin esto no hay código de escritura).
- M12-2: modelo `devices`, `doors`, `credentials`, `access_events` con RLS (E2; depende G-TENANT).
- M12-3: Mosquitto con TLS, ACL por `coproperty_id` y prueba de fuga (E2; depende G-TENANT, G-HW-OEM).
- M12-4: `apps/api/src/access/` con adaptador ZKTeco H1 y `SyncJob` (E2; depende M12-1).
- M12-5: webhook `POST /v1/webhooks/access/:vendor` con dedupe (E2; depende M12-2).
- M12-6: comando de apertura auditado y bitácora inmutable (E2; depende M34, G-OPS).
- M12-7: heartbeat y alerta `equipment_failure` (E2 ext.; depende M12-3).
