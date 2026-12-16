---
modulo: M12
estado: parcial
completude: 35
dono: SD
prioridade: P1
---

# M12 — IoT / MQTT (control de acceso hardware y eventos de dispositivos)

> **Estado auditado (2026-12-12):** `parcial` · 35% · P1 · dono SD — [índice único de módulos](../../modulos/README.md). Broker TLS+ACL, unlock enfileirado como evento, edge registry/pairing; sem publicar MQTT nem adaptadores OEM. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

**Estado de evidencia:** `parcial` (PR 1: broker y ACL en `infra/mqtt/`, ruta de apertura en `apps/api/src/access/`; sin tablas, adaptadores ni topics MQTT de acceso; ver §9).
**Estado de preparación:** `bloqueado` (G-HW-OEM, G-TENANT y G-STAGING abiertos; D5 MQTT sin ratificación de ejecución).
**Jurisdicción:** Colombia (CO). Diseño reutilizable para otros países de LatAm por pacote de país (D-J1, pendente). Brasil fora do sistema (D-O1).
**Épica:** E2. **Dueños:** CTO + Integraciones (G-HW-OEM), CTO (broker y ACL).
**Estado de origen:** M12 consta en `catalogo-modulos.md:49` como "IoT / MQTT", área `hardware, blueprint`, dependencia `API + Campo`, E2.

Fuentes principales: [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md), [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md), [ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md), [decisoes-pendentes-integracoes.md](../../archive/2026-12/programa/decisoes-pendentes-integracoes.md), [judge-avaliacao-decisoes.md](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) (D5).

---

## 1. Escopo

**Dentro de M12:**

1. Registro de dispositivos (lectores, controladores de puerta, sensores) por `coproperty_id`.
2. Ingesta de eventos de acceso desde el edge agent y desde webhooks de fabricante, con deduplicación.
3. Apertura remota de puerta con motivo obligatorio y bitácora inmutable.
4. Sincronización de credenciales y listas (negras/blancas) hacia el dispositivo, con reintentos.
5. Heartbeat y detección de lector fuera de línea (`equipment_failure`).
6. Broker MQTT con autenticación, ACL por tenant y TLS/mTLS (planeado; hoy no cumple, ver §9).
7. Adaptadores de fabricante H1: ZKTeco (PUSH) y Hikvision (ISAPI), condicionados a acta de lab (ver §2).
8. Handoff de eventos a M21 (puerta forzada, alarma perimetral, equipo caído) y a M15 (apertura post-llamada).

**Fuera de M12:** biometría activa (G-DPA-BIO, §14; D-9), OEM no certificados (Dahua, HID, Suprema; D-15), reloj de asistencia (M39; D-16), intercom VoIP (M15; D-17), QR/NFC de rondas (M21, E2; D-18), cobro o facturación (D-19).

**Nota D19 (Julio, 2026-12-12):** leitor de hardware M12 (credencial de acesso) não valida check-point — QR/NFC de ronda/manutenção só é lido pelo app da plataforma (M21/M11), sem app externo nem leitor genérico; M12 só transporta eventos dos dispositivos de acesso.

**Estado de implementación:** no existe. Todo lo descrito en §5–§7 es planeado.

---

## 2. Bloqueios

| Gate / ADR / decisão | Estado | Efeito no M12 | Fonte | Dono |
| --- | --- | --- | --- | --- |
| **G-HW-OEM** | `abierto` (D-O3 §3; `en progreso` em critico:34,115,137 vs `abierto` em :89,336; falta lab) | Bloquea escritura/apertura en GA y certificación de OEM | [critico-consolidado.md:34](../../archive/2026-12/programa/critico-consolidado.md), [judge:32](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) | Integraciones + CTO |
| **G-TENANT** | `abierto` (D-O3 §3; `en progreso` em :25,80,109,127 vs `abierto` em :327; falta RLS integrado y prefijo Redis/MQTT) | Bloquea modelo de datos y ACL por tenant | [critico-consolidado.md:21](../../archive/2026-12/programa/critico-consolidado.md), `:80`, `:127` | CTO |
| **G-STAGING** | `decidido` (definição, 2026-12-10; provisionamento é tarefa PLAT-7 a PLAT-10) | Staging sin listener anónimo y con TLS desde primer deploy nombrado | [critico-consolidado.md:26](../../archive/2026-12/programa/critico-consolidado.md), [judge:152](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) | CTO + Ops |
| **G-OPS** | `abierto` (D-O3 §3; `en progreso` em :33,88,114,136 vs `abierto` em :335; runbook borrador) | Modo degradado y apertura manual cuando el broker cae | [critico-consolidado.md:33](../../archive/2026-12/programa/critico-consolidado.md), [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md) | CMO + Ops |
| **G-DPA-BIO** | `abierto` | Biometría OFF por defecto; sin activación | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md) | Legal + CPO |
| **ADR-001** (RLS multi-tenant) | `accepted` | Fuente de la clave de tenant; no cubre MQTT (ver D-7) | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) | CTO |
| **ADR-004** (adaptadores OEM) | `accepted` (CEO), implementación condicionada a G-HW-OEM | Define MQTT de producción: auth por agente, ACL por `coproperty_id`, sin `allow_anonymous` | [ADR-004:16-17](../../architecture/adr/ADR-004-access-oem-adapters.md) | CTO |
| **D5 MQTT producción** | Aprobado por Judge; ejecución pendiente CTO | Sin anónimo + ACL deny-by-default antes del primer edge real o piloto M12 (lo que ocurra primero) | [decisoes-pendentes-integracoes.md:14](../../archive/2026-12/programa/decisoes-pendentes-integracoes.md), [judge:147-158](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) | CTO |
| **Acta lab H1** | `aguardando_lab` | Sin medición de latencia ni certificación; H1-T6 (ACL) no ejecutado | [acta-lab-h1-hardware.md:7,17-18,66-71](../../archive/2026-12/programa/acta-lab-h1-hardware.md) | Integraciones |
| **G-OPS-02** | Citado sin registro | Ver D-10: `departamento-administrativo-operaciones.md:59` cita G-OPS-02 y `critico-consolidado.md` no lo tiene | [departamento-administrativo-operaciones.md:59](../../product/departamento-administrativo-operaciones.md) | Crítico |

---

## 3. Atores, permissões e matriz de partes

Matriz planeada. Roles según `apps/api/src/auth/roles.ts:6-20` (existentes). Roles marcados como **(propuesto)** no existen en el código (ver D-8).

| Acción | platform_operator | director | admin_ph | porteria | supervisor_seguridad (propuesto) | staff | residente | copropietario |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ver dispositivos y estado | Sí (solo infra) | Sí | Sí | Sí (lectura) | Sí | No | No | No |
| Registrar / editar dispositivo | No | No | Sí | No | No | No | No | No |
| Disparar sincronización de credenciales | No | No | Sí | No | No | No | No | No |
| Apertura remota con motivo | No | No | Sí | Sí (propuesto, ver Q-3) | Sí | No | No | No |
| Ver eventos de acceso | No | Sí | Sí | Sí (últimos eventos) | Sí | No | No | No |
| Cerrar alerta `intrusion` / `equipment_failure` | No | No | Sí | No | Sí | No | No | No |
| Operar broker, ACL y certificados | Sí (solo infraestructura) | No | No | No | No | No | No | No |
| Acceder a datos de biometría | No | No | No | No | No | No | No | No (OFF, G-DPA-BIO) |

Nota: `platform_operator` opera el broker sin acceder a datos de tenant (propuesto; ver D-7).

---

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | acesso seguro sem biometria | nenhum dado biométrico (OFF, G-DPA-BIO) | credencial pessoal | estado próprio via M3 | — | cota que financia hardware (D20) | PQRS/SAC por acesso negado |
| Portería | abrir com respaldo | apertura remota com motivo (proposto Q-3), últimos eventos | motivo obrigatório, bitácora imutável | dispositivos e últimos eventos | apertura com motivo | — | via admin_ph |
| Admin_ph | dispositivos do conjunto sob controle | registrar/editar, sincronizar credenciais, abrir com motivo, fechar alerta | inventário por `coproperty_id` | dispositivos e eventos | cadastro e alertas | — | — |
| Supervisor_seguridad (proposto) | resposta a intrusão/falha | apertura com motivo, fechar alerta | não registrar dispositivo | dispositivos e eventos | fechamento de alerta | — | via admin_ph |
| Director/administradora | carteira de dispositivos | leitura de dispositivos/eventos | não operar porta de conjunto alheio | carteira | política de hardware | assinatura (M60); hardware do conjunto | via SAC/contrato |
| Platform_operator | broker íntegro | operar broker/ACL/certificados | sem acesso a dado de tenant (D-7), break-glass leitura (D16) | infra, sem eventos de tenant | operação MQTT | — | — |
| Fabricante/edge agent | enviar evento deduplicado | webhook/ingesta autenticada | deduplicação e relógio correto | confirmação de ingesta | — | — | via admin_ph |
| Plataforma (GestiaPH) | evento de acesso isolado por tenant | — | QR/NFC lidos só pelo app (D19) | métricas de dispositivo | — | custo da operação | — |

## 4. Histórias e regras

### Historias de usuario

- **US-1** Como admin PH, registro un lector y una puerta por `coproperty_id`, para ver su estado. Fuente: [modulo-control-acceso-hardware.md:47-61](../../product/modulo-control-acceso-hardware.md).
- **US-2** Como porteria, abro una puerta con motivo obligatorio, para que quede bitácora del hecho. Fuente: [modulo-control-acceso-hardware.md:47-61](../../product/modulo-control-acceso-hardware.md), [:119-128](../../product/modulo-control-acceso-hardware.md).
- **US-3** Como supervisor de seguridad, recibo puerta forzada y lector fuera de línea como alerta, para actuar en M21. Fuente: [modulo-seguridad-conjunto.md:43-46,58](../../product/modulo-seguridad-conjunto.md).
- **US-4** Como admin PH, sincronizo credenciales y listas negras, para que el bloqueo llegue al lector en tiempo acotado. Fuente: [modulo-control-acceso-hardware.md:133](../../product/modulo-control-acceso-hardware.md), [acta-lab-h1-hardware.md:24-26](../../archive/2026-12/programa/acta-lab-h1-hardware.md).
- **US-5** Como sistema, rechazo eventos de un tenant hacia otro, para cumplir aislamiento. Fuente: [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md), [acta-lab-h1-hardware.md:66-71](../../archive/2026-12/programa/acta-lab-h1-hardware.md) (H1-T6).

### Reglas de negocio

- **RN-1** Todo topic MQTT lleva `coproperty_id`: `gestiaph/{coproperty_id}/#`. Un agente solo publica y suscribe en su propio prefijo. Fuente: [ADR-004:16](../../architecture/adr/ADR-004-access-oem-adapters.md), [judge:154](../../archive/2026-12/programa/judge-avaliacao-decisoes.md).
- **RN-2** Producción y staging: sin conexión anónima; ACL deny-by-default; certificado o mTLS por edge agent. Fuente: [judge:151-156](../../archive/2026-12/programa/judge-avaliacao-decisoes.md), [integracion-hardware-acceso.md:65](../../engineering/integracion-hardware-acceso.md) (G-HW-3), `:140`.
- **RN-3** Apertura remota sin motivo → rechazo 400 y ningún comando publicado. Fuente: [modulo-control-acceso-hardware.md:47-61](../../product/modulo-control-acceso-hardware.md) (versión anterior de M12, criterio de aceptación).
- **RN-4** Eventos se deduplican por `(device_id, vendor_event_id)`. Fuente: [integracion-hardware-acceso.md:13](../../engineering/integracion-hardware-acceso.md).
- **RN-5** Comandos de apertura y provisión son idempotentes por `Idempotency-Key`. Fuente: propuesta; ver D-11.
- **RN-6** La bitácora de apertura es inmutable. Fuente: [modulo-control-acceso-hardware.md:119-128](../../product/modulo-control-acceso-hardware.md).
- **RN-7** Biometría OFF por defecto; activación exige cierre de G-DPA-BIO. Fuente: [modulo-control-acceso-hardware.md:119-128](../../product/modulo-control-acceso-hardware.md), [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md).
- **RN-8** Lector sin heartbeat genera `equipment_failure` para M21. Fuente: [modulo-seguridad-conjunto.md:46,58](../../product/modulo-seguridad-conjunto.md). Umbral de tiempo: ver Q-4.
- **RN-9** Retención de eventos de acceso: `[PENDENTE-ASESOR]`. Valor como dato en `jurisdiction_rule` (CO). Ver Q-1.

---

## 5. Modelo de dados

Todas las tablas son **planeadas**. Clave de tenant: `coproperty_id` con RLS según [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md). `country_code` se guarda donde hay regla o valor de jurisdicción (devices, puertas, eventos, reglas).

| Tabla | Columna | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- | --- |
| `device` | `id` | uuid | No | No | PK |
| | `coproperty_id` | uuid | No | No | Clave de tenant (RLS) |
| | `country_code` | char(2) | No | No | `CO` |
| | `vendor` | text | No | No | Enum: `zkteco`, `hikvision` (H1) |
| | `model`, `firmware` | text | Sí | No | |
| | `serial_ref` | text | Sí | No | Referencia; no el número serial completo en logs |
| | `status` | text | No | No | `online`, `offline`, `degraded` |
| | `last_heartbeat_at` | timestamptz | Sí | No | UTC |
| `door` | `id`, `coproperty_id`, `country_code` | uuid/uuid/char(2) | No | No | Hereda `country_code` de `device` |
| | `device_id` | uuid | No | No | FK `device` |
| | `name` | text | No | No | |
| `access_credential` (D-2) | `id`, `coproperty_id` | uuid | No | No | |
| | `person_ref` | uuid | Sí | Sí | Referencia a persona (M3/M11) |
| | `credential_status` | text | No | No | `active`, `revoked` |
| | `valid_from`, `valid_to` | timestamptz | Sí | No | UTC |
| `access_event` | `id`, `coproperty_id`, `country_code` | uuid/uuid/char(2) | No | No | |
| | `device_id` | uuid | No | No | FK `device` |
| | `vendor_event_id` | text | No | No | Parte de la deduplicación |
| | `occurred_at` | timestamptz | No | No | UTC (fuente del evento) |
| | `received_at` | timestamptz | No | No | UTC |
| | `event_type` | text | No | No | `access_granted`, `access_denied`, `forced_door`, `alarm` |
| | `credential_ref` | uuid | Sí | Sí | |
| | `payload` | jsonb | Sí | Sí | Mínimo necesario; sin imagen de cámara |
| `unlock_command` | `id`, `coproperty_id` | uuid | No | No | |
| | `door_id` | uuid | No | No | FK `door` |
| | `requested_by` | uuid | No | Sí | Usuario |
| | `reason` | text | No | Sí | Obligatorio (RN-3) |
| | `status` | text | No | No | `requested`, `sent`, `confirmed`, `failed` |
| | `idempotency_key` | text | No | No | Único por `coproperty_id` |
| `sync_job` | `id`, `coproperty_id`, `device_id` | uuid | No | No | Estados según [integracion-hardware-acceso.md:197-204](../../engineering/integracion-hardware-acceso.md) |
| | `status`, `attempts` | text/int | No | No | |
| `jurisdiction_rule` | `country_code` | char(2) | No | No | Sin `coproperty_id`: catálogo |
| | `rule_key` | text | No | No | Ej. `access_event_retention_days` |
| | `value` | jsonb | No | No | Dato, no constante en código |
| | `source_ref` | text | No | No | Fuente de la regla |
| | `status` | text | No | No | `[PENDENTE-ASESOR]` si no hay fuente |

**Índices y unicidad:**

- `access_event`: único `(device_id, vendor_event_id)` (RN-4); índice `(coproperty_id, occurred_at desc)`.
- `unlock_command`: único `(coproperty_id, idempotency_key)` (RN-5).
- `device`: único `(coproperty_id, vendor, serial_ref)`.
- `jurisdiction_rule`: único `(country_code, rule_key)`.

**Referencia de jurisdicción:** [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §4 (paquete de país) y §3.10 (residencia de datos, D-J5). M12 no emite ni recibe documento fiscal ni pago, por lo que no integra DIAN, Wompi ni PT.

---

## 6. API

Todas las rutas son **planeadas**, salvo `POST /v1/access/doors/:id/unlock` (PR 1, `apps/api/src/access/`): hoy solo `supervisor_seguridad`, sin publicación MQTT y con `Idempotency-Key`. La única ruta de webhook en `apps/api/src/app.ts` es `/v1/webhooks/wompi`, de pagos.

| Método | Ruta | Rol | Entrada | Respuesta | Errores | Idempotencia |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/coproperties/:id/access/devices` | admin_ph, director, porteria, supervisor_seguridad | — | 200 lista `device` | 401, 403, 404 | No |
| POST | `/v1/access/sync/trigger` | admin_ph | `{device_id?}` | 202 `sync_job` | 401, 403, 409 (job en curso) | Recomendada (D-11) |
| POST | `/v1/access/visitors/:id/provision` | admin_ph | `{door_ids[], valid_from, valid_to}` | 202 | 400, 403, 404 | Recomendada |
| POST | `/v1/access/doors/:id/unlock` | supervisor_seguridad (PR 1; porteria y admin_ph pendientes, Q-3; papel aún rechazado por los CHECK de la base hasta M2-11, GES-229) | `{reason}` (obligatorio, RN-3) | 201 `{command_id, status: "queued"}`; repetición con la misma clave: 200 mismo cuerpo | 400 sin clave o sin motivo, 403, 404 (id no UUID), 409 (clave usada con otra puerta o motivo); 409 puerta offline y 504 llegan con el broker | **Requerida** `Idempotency-Key` (RN-5, D-11) |
| GET | `/v1/access/events` | director, admin_ph, porteria, supervisor_seguridad | filtros `door_id`, `from`, `to` | 200 paginado | 400, 403 | No |
| POST | `/v1/webhooks/access/:vendor` | fabricante (sin rol de usuario) | payload del fabricante | 202 | 401 (firma HMAC inválida), 403 (IP fuera de allowlist) | Deduplicación por RN-4 |

Webhooks: firma HMAC o IP allowlist, y mTLS donde el fabricante lo permita ([integracion-hardware-acceso.md:157,160](../../engineering/integracion-hardware-acceso.md)). Rutas y payloads derivan de [integracion-hardware-acceso.md:150-157](../../engineering/integracion-hardware-acceso.md); respuestas de error son propuesta de implementación.

---

## 7. Eventos

Topics MQTT **planeados** (fuente: [integracion-hardware-acceso.md:134-137](../../engineering/integracion-hardware-acceso.md)):

| Topic | Productor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `gestiaph/{coproperty_id}/access/event/{device_id}` | Edge agent / webhook | M12 ingest → M21 (`intrusion`), M34 (audit) | `vendor_event_id`, `occurred_at`, `event_type`, `door_id` | MQTT QoS 1 (propuesta, ver D-13); persistencia por outbox |
| `gestiaph/{coproperty_id}/access/command/{door_id}` | API (`unlock_command`) | Edge agent | `command_id`, `action`, `reason_ref` | MQTT QoS 1; reintento hasta confirmación |
| `gestiaph/{coproperty_id}/access/health/{device_id}` | Edge agent | M12 → M21 (`equipment_failure`) | `status`, `sent_at` | MQTT; ausencia de heartbeat por RN-8 |
| `gestiaph/{coproperty_id}/security/alarm/{device_id}` | Edge agent | M21 | `alarm_type`, `occurred_at` | MQTT; M21 abre incidente |
| `gestiaph/{coproperty_id}/indoor/{player_id}/health` | Reproductor (M20) | M20 | `status`, `sent_at` | MQTT (E2 ext., M20) |
| `gestiaph/{coproperty_id}/attendance/...` | Dispositivo de asistencia | M39 | — | Reservado; implementación fuera de M12 (D-4) |

**Eventos de dominio (outbox, no MQTT):**

- `access.unlock.requested` (productor API; consumidores M34 audit, edge command).
- `access.event.received` (productor M12 ingest; consumidores M21, M34).
- `access.device.offline` (productor M12 heartbeat; consumidores M21, dashboard).
- `iot.broker.down` (productor monitor de broker; consumidores M34, runbook P2). Citado en [runbook-porteria-mqtt.md:25-32](../../ops/runbook-porteria-mqtt.md), no listado en topics de integraciones (ver D-12).

**Entrega:** los eventos de dominio salen por outbox transaccional; los topics MQTT son el canal device-facing. Replay del edge agent tras corte: sincronización posterior (modo degradado, [judge:131](../../archive/2026-12/programa/judge-avaliacao-decisoes.md)).

---

## 8. Requisitos não funcionais

### 8.1 Específico de Colombia (CO)

- **Ley 1581** (datos personales) y avisos de portería: retención de eventos y datos de visitantes `[PENDENTE-ASESOR]` (Q-1). Fuente de la matriz de riesgo: [judge:25](../../archive/2026-12/programa/judge-avaliacao-decisoes.md).
- **Ley 675** (propiedad horizontal): reglas de administración del conjunto que definen quién puede abrir y bajo qué motivo; sin fuente de plazo en M12, `[PENDENTE-ASESOR]` (Q-3).
- **Zona horaria de presentación:** `America/Bogota` (A-10 en [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §2). Almacenamiento en UTC.
- **Idioma de interfaz:** `es-CO`.
- **Biometría:** OFF; G-DPA-BIO abierto ([critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md)).
- **Fiscal y pagos:** no aplica a M12 (sin DIAN, sin Wompi).

Estos valores van como dato en `jurisdiction_rule` (`country_code = 'CO'`), no como constante de código.

### 8.2 Reutilizable para otros países de LatAm

- Modelo `device`, `door`, `access_credential`, `access_event`, `unlock_command`, `sync_job`.
- Adaptadores por fabricante (`VendorAdapter`) y por capacidad.
- Broker, tópicos `gestiaph/{coproperty_id}/...`, ACL y certificados.
- Deduplicación, reintentos y SyncJob.
- Fuso y moneda: tomados de `country_code`; la moneda no aplica a M12.

### 8.3 Operación y seguridad (no legal)

| Requisito | Valor | Fuente |
| --- | --- | --- |
| Apertura: API a apertura física | < 3 s (meta, sin medición) | [acta-lab-h1-hardware.md:24-26](../../archive/2026-12/programa/acta-lab-h1-hardware.md) |
| Evento a UI | < 5 s (meta piloto) | [modulo-control-acceso-hardware.md:133](../../product/modulo-control-acceso-hardware.md) |
| Revocación de credencial en lector | < 60 s (meta, sin medición) | [acta-lab-h1-hardware.md:24-26](../../archive/2026-12/programa/acta-lab-h1-hardware.md) |
| Credenciales sincronizadas | > 99 % en 15 min (meta piloto) | [modulo-control-acceso-hardware.md:133](../../product/modulo-control-acceso-hardware.md) |
| Auditoría | Bitácora inmutable; `iot.broker.down` en M34 | [modulo-control-acceso-hardware.md:119-128](../../product/modulo-control-acceso-hardware.md), [runbook-porteria-mqtt.md:25-32](../../ops/runbook-porteria-mqtt.md) |
| Retención de eventos | `[PENDENTE-ASESOR]` (Q-1) | — |
| Disponibilidad de broker | Sin SLA firmado; SLA portería E1 en G-OPS | [critico-consolidado.md:168](../../archive/2026-12/programa/critico-consolidado.md) (R9-H2) |

---

## 9. Estado real no repo

Evidencia: `parcial` (PR 1, sin migración). Broker, ACL y una ruta de apertura existen; no hay tablas, adaptadores, edge agent ni publicación MQTT de acceso.

**Broker (`infra/mqtt/mosquitto.conf`):**

- `listener 8883` con TLS 1.2+. No hay listener en texto puro (retirado por G-TENANT, PR #101). `tls_version tlsv1.2` es el piso mínimo en la imagen fijada (mosquitto 2.1.4): TLS 1.3 negocia contra esta configuración (verificado 2026-12-14, RF-176).
- `allow_anonymous false`, `password_file` y `acl_file` en el archivo. D5 y RN-2 se cumplen en la configuración.
- Límites (RF-176): `max_connections 500`, `max_inflight_messages 50`, `max_queued_messages 1000`, `max_packet_size 262144`, `allow_zero_length_clientid false`.
- Clave del broker: `server.key` 600 en el host; el entrypoint de compose/CI la copia a `/mosquitto/data/server.key` (mosquitto:600) antes de bajar privilegios y `keyfile` apunta a la copia. La contraseña provisionada nunca va por argv de `docker run` (archivo temporal 600 → stdin de `mosquitto_passwd`). Rotación de CA de producción y CRL: [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md) §«Hardening del broker y rotación de la CA».
- Anónimo denegado también en vivo: el job CI `mqtt-tenant` (`.github/workflows/ci.yml`) levanta Mosquitto con esa configuración y `mqtt-cross-tenant.test.ts` comprueba que un CONNECT sin usuario por TLS no recibe CONNACK 0.
- `compose.yaml` usa `eclipse-mosquitto:2` (tag mayor, no pinado a parche) y monta la configuración en solo lectura. `MQTT_BROKER` está declarado en el servicio `api` y no lo lee el código.
- `infra/mqtt/gen-tls.sh` crea una CA de prueba para CI y local. No hay CA de producción.

**ACL (`infra/mqtt/provision-agent.sh`):**

- Papeles: `device` (lector/edge: lee `command/#`; publica `event/#` y `health/#`), `agent` (API/servicio: publica `command/#`; lee `event/#` y `health/#`) y `legacy` (default: `readwrite` sobre `gestiaph/{coproperty_id}/#`, comportamiento anterior).
- Todas las grants quedan dentro de `gestiaph/{coproperty_id}/`. No hay `#` en raíz ni patrón entre tenants. Denegado por defecto.
- Los llamadores actuales (job CI `mqtt-tenant`, dos argumentos) siguen en `legacy`. Migrarlos a `device`/`agent` exige cambiar `.github/`, fuera de esta PR.
- Tests estáticos (`mqtt-isolation.test.ts`, sin broker): la salida del generador por papel, que un device no publica en `command/`, que un agent no publica en `event/` ni `health/`, y que no hay wildcard fuera del prefijo.
- Tests vivos (`mqtt-cross-tenant.test.ts`, con PUBACK): en CI corren con agentes `legacy` (CONNECT anónimo y con clave errada refusados; publicación cross-tenant QoS 1 reconocida por PUBACK y no entregada). Los casos de papel (device publica en `command/`, agent publica en `event/`, device de B publica en A) necesitan usuarios de papel que CI no provisiona hoy: se saltan en CI y se ejecutaron en local contra Mosquitto 2.0.18 con esos usuarios. Un ACL ensanchado a mano hace fallar esos casos.

**API y dominio:**

- `POST /v1/access/doors/:id/unlock` existe (PR 1): solo `supervisor_seguridad` (decisión GES-229, 2026-12-16: se mantiene así; abrir a porteria o admin_ph depende de Q-3), `Idempotency-Key` obligatorio, `reason` obligatorio, registra `access.door_command.requested.v1` en el event store. No publica en MQTT; eso es de la PR del broker. El id de puerta solo se valida como UUID, porque aún no hay tabla `door`.
- `supervisor_seguridad` existe en `apps/api/src/auth/roles.ts`, `packages/contracts` (INVITABLE_ROLES) y en las etiquetas es-CO. **Brecha:** los CHECK `memberships_roles_check` y `membership_invitation_roles_check` (`apps/api/src/db/schema.ts`) no lo incluyen. Sin migración, ninguna membresía real puede tener ese rol; solo el fixture de dev lo tiene. Una invitación con ese rol llega a la base y falla. **Decisión GES-229 (2026-12-16):** se sigue D-8: la migración que agrega el papel a los dos CHECK es el ítem M2-11 de [M2](M2-acceso-roles.md) y entra cuando la spec de M2 esté `pronto`, con prueba rojo→verde. Hasta entonces, ninguna membresía real puede abrir puertas (estado más restrictivo).
- Sin tablas `device`, `door`, `access_credential`, `access_event`, `unlock_command`, `sync_job` ni `jurisdiction_rule`.
- `apps/api/src/edge/` (`gp.edge.event.v1`, ADR-031) valida el cuerpo de eventos de borda sin topics MQTT: no hay código que publique ni se suscriba a `gestiaph/`.

**Conflictos abiertos (no resueltos en esta PR):**

- **Árbol de topics.** §7 usa `gestiaph/{coproperty_id}/access/{event|command|health}/...`. La ACL del generador concede `gestiaph/{coproperty_id}/{event|command|health}/#`, sin `access/`. Con la ACL actual, los topics de §7 quedan denegados. Hay que elegir una forma antes del primer edge (CTO).
- **M71 (no editado).** `docs/specs/propostas/M71-seguridad-video-frigate-mediamtx.md` usa `gp/<coproperty_id>/edge/<device_id>/{event,health,command,ack}` y ACL por nodo, y ADR-004 fija `gestiaph/`. Requiere acuerdo del dueño de M71.
- **Gates.** G-TENANT sigue abierto: faltan usuarios de papel en CI y el prefijo Redis. G-STAGING, G-OPS y G-HW-OEM siguen como en §2.

## 10. Testes

Todas planeadas. Las marcadas "falla hoy" deben fallar con la configuración actual; son regresión de defectos plausibles.

| ID | Mapeo | Prueba | Defecto que detecta | Estado |
| --- | --- | --- | --- | --- |
| T-1 | US-5, RN-1 | Agente de tenant A publica o se suscribe en `gestiaph/B/#` | Fuga cross-tenant por ACL ausente | Cubierto en CI con agentes `legacy` (`mqtt-cross-tenant.test.ts`); casos de papel solo en local |
| T-2 | RN-2 | Conexión anónima a staging/prod es rechazada | Listener anónimo en producción | Cubierto en CI (CONNECT anónimo por TLS en `mqtt-cross-tenant.test.ts`) |
| T-3 | US-2, RN-3 | `POST .../unlock` sin `reason` → 400 y ningún comando publicado | Apertura sin motivo | Cubierto (`door-unlock-http.test.ts`); "ningún comando publicado" aún no aplica (sin MQTT) |
| T-4 | RN-4 | Mismo `(device_id, vendor_event_id)` dos veces → un solo `access_event` | Doble registro de evento | Pendiente |
| T-5 | RN-5 | Dos `POST unlock` con el mismo `Idempotency-Key` → un solo comando | Doble apertura | Cubierto (`door-unlock-http.test.ts`, incluido el caso concurrente) |
| T-6 | US-5, RN-1 | Evento de tenant B no es visible con sesión de tenant A (RLS) | Lectura cruzada | Pendiente (depende de ADR-001 real) |
| T-7 | US-3, RN-8 | Lector sin heartbeat por encima del umbral → `equipment_failure` a M21 | Falla silenciosa de equipo | Pendiente (umbral: Q-4) |
| T-8 | RN-7 | Activar biometría sin cierre de G-DPA-BIO → rechazado | Biometría activa indebida | Pendiente |
| T-9 | US-2 | Apertura sin confirmación del lector → estado `failed`/504, nunca `confirmed` | Reporte de éxito falso | Pendiente |

---

## 11. Debate (simulación, no decisión del CEO)

Debate de equipo completo. Cada papel registra una posición o "sin impacto" con motivo.

| Papel | Posición |
| --- | --- |
| CEO | Aprueba prioridad E2 para M12 como piloto de demo; no autoriza producción sin G-HW-OEM y G-TENANT. Registrado en [judge:147-158](../../archive/2026-12/programa/judge-avaliacao-decisoes.md). |
| CTO | Dono de D5 e ADR-004. Exige broker sem anônimo, ACL deny-by-default e mTLS por edge antes de piloto. ADR-001 não cobre MQTT (D-7). |
| SD | Exige `Idempotency-Key` en apertura remota (D-11), outbox para eventos y respuestas de error definidas. |
| SA | Adaptadores por capacidad; `SyncJob` y deduplicación `(device_id, vendor_event_id)`; nombre canónico de credencial (D-2). |
| DP | Biometría OFF; `access_event.payload` sin imagen; retención como dato (Q-1); PII marcada en §5. |
| CPO | Apertura con motivo obligatorio; alertas en lenguaje es-CO; prioridad de asistencia P1 vs P2 sin resolver (D-3). |
| CFO | Sem impacto direto: M12 não cobra nem emite fatura. Custo de hardware OEM fora de escopo sem fonte. |
| COO | Modo degradado: portería manual cuando el broker cae ([runbook-porteria-mqtt.md:25-32](../../ops/runbook-porteria-mqtt.md)); SLA portería en G-OPS. |
| CMO | No prometer control de acceso OEM certificado en GTM hasta G-HW-OEM; WhatsApp fuera de M12. |
| CHRO | Sin impacto directo en M12. Riesgo: reutilizar lector como reloj de asistencia sin base en M39 (D-4). |
| CCO | Sin impacto directo. Revisar cualquier promesa comercial de "control de acceso" contra G-HW-OEM. |
| CCS | Alerta al cliente cuando hay lector offline o apertura fallida; sin ticket automático hasta M33 (SAC). |
| CSO | M12 es fuente de `intrusion` y `equipment_failure` para M21 ([modulo-seguridad-conjunto.md:43-46,58](../../product/modulo-seguridad-conjunto.md)); sin rol `supervisor_seguridad` (D-8). |
| Legal | Retención de eventos, avisos de portería y biometría `[PENDENTE-ASESOR]` (Q-1, Q-2). |
| Crítico | Bloquea piloto: `allow_anonymous true` en repo (C-1); G-STAGING abierto (C-2); IDs y nombres conflictivos (C-3, C-4). |

**Decisiones (D-n):**

| ID | Decisión | Fuente | Estado |
| --- | --- | --- | --- |
| D-1 | Sin anónimo + ACL deny-by-default antes del primer edge real o piloto M12 | [decisoes-pendentes-integracoes.md:14](../../archive/2026-12/programa/decisoes-pendentes-integracoes.md), [judge:147-158](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) | Política fijada (Judge). Código divergente (`infra/mqtt/mosquitto.conf:2` `allow_anonymous true`) = defeito-código (D-O4); dono CTO |
| D-2 | Nombre canónico: `access_credential` (integración) vs `Credential` (producto y spec anterior) | [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md), [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) | pendente CTO |
| D-3 | Prioridad de asistencia en M12: P1 (`modulo-control-acceso-hardware.md:58`) vs P2 (`:59-60`) | [modulo-control-acceso-hardware.md:58-60](../../product/modulo-control-acceso-hardware.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): prioridade P1, conforme a linha 58 do documento de hardware: linha mais específica sobre a prioridade do módulo |
| D-4 | IDs M21–M26: catálogo usa M21–M26 para integraciones (`catalogo-modulos.md:249-256`) y para dominios (`:58,62,63`); docs de hardware usan INT-EDGE/INT-MQTT | [catalogo-modulos.md:58-63,249-256](../../archive/2026-12/programa/catalogo-modulos.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): integrações técnicas em INT-*; IDs M21–M26 ficam para domínios: convenção já fixada na ata G0-1 |
| D-5 | Matriz OEM: ZKTeco aparece dos veces como "Certificado" (`integracion-hardware-acceso.md:22-23`) mientras el lab no fue montado (`acta-lab-h1-hardware.md:7`) | [integracion-hardware-acceso.md:20-28](../../engineering/integracion-hardware-acceso.md); [acta-lab-h1-hardware.md:5-9](../../archive/2026-12/programa/acta-lab-h1-hardware.md) | resolvido: lab `aguardando_lab` (D-O3 §3); corrigir duplicata na matriz (Integraciones) |
| D-6 | ADR-004 fechado 2026-12-09, posterior a la fecha del programa 2026-12-08 | [ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): data da revisão do ADR-004 corrigida para 2026-12-10: corrige a incoerência de datas |
| D-7 | Política de broker multi-tenant: integración remite a ADR-001 (solo CTO), pero ADR-001 no trata MQTT | [integracion-hardware-acceso.md:65](../../engineering/integracion-hardware-acceso.md), [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) | pendente CTO |
| D-8 | Roles `supervisor_seguridad` y operador de hardware no existen en `roles.ts:6-20` | [roles.ts:6-20](../../../apps/api/src/auth/roles.ts), [modulo-seguridad-conjunto.md:33](../../product/modulo-seguridad-conjunto.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): criar os papéis supervisor_seguridad e operador de hardware em roles.ts antes do GA: papéis exigidos pelas regras de acesso |
| D-9 | Biometría en acceso: OFF por defecto hasta cierre de G-DPA-BIO | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md) | pendente Legal + CPO |
| D-10 | G-OPS-02 citado en `departamento-administrativo-operaciones.md:59` sin entrada en `critico-consolidado.md` | [departamento-administrativo-operaciones.md:59](../../product/departamento-administrativo-operaciones.md) | pendente Crítico |
| D-11 | `Idempotency-Key` en apertura remota (no financiera): obligatoria en M12 | Propuesta de esta spec; sin fuente previa | pendente CTO |
| D-12 | `iot.broker.down` en runbook sin entrada en topics de integraciones | [runbook-porteria-mqtt.md:25-32](../../ops/runbook-porteria-mqtt.md), [integracion-hardware-acceso.md:134-137](../../engineering/integracion-hardware-acceso.md) | pendente CTO |
| D-13 | QoS MQTT por topic (propuesta QoS 1 en eventos y comandos de acceso) | Propuesta de esta spec | pendente CTO |
| D-15 | OEM no certificados (Dahua, HID, Suprema) fuera de M12 hasta certificación; el backlog H2–H4 es citación de fuente, no límite. | [integracion-hardware-acceso.md:20-28](../../engineering/integracion-hardware-acceso.md) | pendente CEO + CTO |
| D-16 | Reloj de asistencia biométrico fuera de M12 (M39). | [modulo-control-acceso-hardware.md:58-60](../../product/modulo-control-acceso-hardware.md) | pendente CEO + CHRO |
| D-17 | Intercom VoIP y apertura post-llamada fuera de M12 (M15). | [M15-citofonia-voip.md](M15-citofonia-voip.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): intercom VoIP e abertura pós-chamada ficam fora do M12 (são do M15): fronteira já definida no catálogo |
| D-18 | QR/NFC de rondas fuera de M12 (M21). | [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) | pendente CEO + CSO |
| D-19 | Facturación, cobro y documentos fiscales fuera de M12 (M13/M24). | Sección 14; debate CFO (§11) | pendente CEO + CFO |
| D-20 | Reescritura de ADR-001 fuera de M12; cambios a ADR-001 requieren decisión del CTO. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) | pendente CTO |

**Objeciones (C-n):**

- **C-1 (Crítico):** `infra/mqtt/mosquitto.conf:2` tiene `allow_anonymous true`. Mitigación parcial solo por bind local (`compose.yaml:41`). Exigir corrección antes de cualquier edge real.
- **C-2 (Crítico):** G-STAGING `abierto` ([critico-consolidado.md:26](../../archive/2026-12/programa/critico-consolidado.md)). Sin staging, no hay prueba de T-1/T-2.
- **C-3 (Crítico):** D-2 y D-4 dejan implementación ambigua; no iniciar tablas hasta resolver.
- **C-4 (CSO):** `supervisor_seguridad` ausente en código (D-8); la alerta de M21 no tiene destinatario real.

---

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | ¿Cuál es el plazo de retención de eventos de acceso y de datos de visitantes en Colombia? | Legal (asesor CO) | Antes de G-DPA-BIO y del piloto M12 |
| Q-2 | ¿Se mantiene biometría OFF en M12 hasta GA, y qué avisos de portería son obligatorios? | Legal + CPO | Antes de cualquier activación biométrica |
| Q-3 | ¿Quién puede abrir puerta con motivo: porteria, supervisor_seguridad, solo admin_ph? | CEO + CSO | Antes de M12-6 |
| Q-4 | ¿Cuál es el umbral de heartbeat para `equipment_failure`? | CTO | Antes de M12-7 |
| Q-5 | ¿Qué nivel de certificación recibe cada marca (ZKTeco, Hikvision) tras el lab? | Integraciones | Al cierre de acta lab H1 |
| Q-6 | ¿Duración de apertura remota (segundos) y valor por defecto? | CPO + CTO | Antes de M12-6 |
| Q-7 | ¿Cuándo se registra el pentest interno de MQTT? | CTO | Antes de piloto M12 (D-1) |
| Q-8 | ¿Cuál es el primer edge real o piloto M12 que activa D-1? | CEO + CTO | Antes de implementar M12-3 |

---

## 13. Riesgos

| ID | Risco | Mitigação | Dono |
| --- | --- | --- | --- |
| R1 | Broker anónimo en repo (`mosquitto.conf:2`) usado fuera de local | Bind local (`compose.yaml:41`); T-2 en staging; G-STAGING | CTO |
| R2 | Fuga cross-tenant por topic sin ACL | RN-1, T-1, T-6; RLS (ADR-001) | CTO |
| R3 | Apertura remota sin motivo o sin bitácora | RN-3, RN-6, T-3 | CTO + CSO |
| R4 | Venta de control de acceso OEM antes de G-HW-OEM | CMO/CCO revisión (§11) | CEO |
| R5 | Implementación dual por IDs y nombres conflictivos (D-2, D-4) | Resolver antes de M12-2 | CEO + CTO |

---

## 14. Fora de escopo

- Biometría activa en acceso (G-DPA-BIO; RN-7; D-9).
- OEM no certificados: Dahua, HID, Suprema (citação do backlog H2–H4 de [integracion-hardware-acceso.md:20-28](../../engineering/integracion-hardware-acceso.md); D-15).
- Reloj de asistencia biométrico (M39; D-16).
- Intercom VoIP y apertura post-llamada (M15; depende de M12-6; D-17).
- QR/NFC de rondas (M21, E2; D-18).
- Facturación, cobro y documentos fiscales (no aplica a M12; D-19).
- Reescritura de ADR-001 (D-20).

---

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (US-5/RN-1/T-1,T-6): agente do tenant A não publica/subscreve em `gestiaph/B/#` nem vê evento de B; regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas nas tabelas de dispositivos/eventos/comandos.
- [ ] Cross-role 403: residente/copropietario não registra dispositivo, não sincroniza credenciais nem abre porta remotamente; só `admin_ph`/`porteria`/`supervisor_seguridad` nos seus fluxos (US-1/US-2/US-3), demais 403 `forbidden_role`.
- [ ] RN-2/T-2: conexão MQTT anônima em staging/produção é recusada; ACL deny-by-default com certificado/mTLS por edge agent.
- [ ] US-2/RN-3/T-3: abertura remota sem `reason` → 400 e nenhum comando publicado; com motivo, bitácora imutável (RN-6) com ator e instante.
- [ ] RN-5/T-5: dois `unlock` com o mesmo `Idempotency-Key` (inclusive concorrentes) geram um só comando; sem confirmação do leitor o estado é `failed`/504, nunca `confirmed` (T-9).
- [ ] RN-4/T-4: mesmo `(device_id, vendor_event_id)` ingerido duas vezes gera um só `access_event` (deduplicação edge/webhook).
- [ ] US-4: sincronização de credenciais/listas negras chega ao leitor com reintentos e estado visível; bloqueio revogado não continua abrindo porta.
- [ ] US-3/RN-8/T-7: leitor sem heartbeat além do umbral gera `equipment_failure` para M21; porta forçada alerta o supervisor sem expor dado de outro tenant.
- [ ] RN-7/T-8 + D19: biometria OFF por padrão e ativação sem fechar G-DPA-BIO é recusada; nota D19 — leitor de hardware M12 não valida check-point: QR/NFC de ronda/manutenção só é lido pelo app da plataforma (M21/M11), sem app externo.
- [ ] Seed demo es-CO: lector de portería vehicular y peatonal, controlador de puerta de conjunto fictício em Bogotá, agente edge pareado, evento duplicado e um leitor offline; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

| ID | Épica | Descripción | Dependencia de gate | Estado |
| --- | --- | --- | --- | --- |
| M12-1 | E2 | Ejecutar acta lab H1 (ZKTeco, Hikvision): latencias y checklist de seguridad | G-HW-OEM | bloqueado |
| M12-2 | E2 | Modelo de datos con RLS (§5) y resolución de D-2 | G-TENANT, ADR-001, D-2 | bloqueado |
| M12-3 | E2 | Mosquitto sin anónimo, con TLS/mTLS y ACL por `coproperty_id` (RN-1, RN-2) | G-TENANT, G-STAGING, G-HW-OEM, D-1 | bloqueado |
| M12-4 | E2 | Adaptadores ZKTeco y Hikvision + SyncJob | M12-1 | bloqueado |
| M12-5 | E2 | Ingesta de webhook con deduplicación (RN-4) | M12-2 | bloqueado |
| M12-6 | E2 | Comando de apertura auditado con motivo e idempotencia (RN-3, RN-5, RN-6) | M34 (audit), G-OPS, M12-2 | bloqueado |
| M12-7 | E2 | Heartbeat y `equipment_failure` para M21 (RN-8) | M12-3, Q-4 | bloqueado |
| M12-8 | E2 | Catálogo `jurisdiction_rule` CO para retención y avisos (RN-9) | Q-1 (Legal) | bloqueado |
