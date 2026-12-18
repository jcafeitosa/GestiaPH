---
title: Ingeniería — WhatsApp (Baileys)
status: accepted
ceo_accepted: 2026-12-08
parent: docs/programa/debates/debate-integracoes.md
adr: ADR-010
---

# WhatsApp operativo — Baileys

Debates: [debate-integracoes](../archive/2026-12/programa/debates/debate-integracoes.md); ADR: [ADR-010](../architecture/adr/ADR-010-whatsapp-baileys.md).

## Objetivo producto (es-CO)

- Avisos al conjunto, recordatorios de cartera, notificaciones de visitante (opt-in).
- **No** spam; opt-out registrado; texto es-CO aprobado por admin del conjunto.

## Decisión CEO (2026-12-08) — supersede BSP en Judge D3

| Tema | Decisión |
| --- | --- |
| Stack | **[Baileys](https://github.com/WhiskeySockets/Baileys)** (`@whiskeysockets/baileys`) |
| Modelo | Sesión WhatsApp Web por **`coproperty_id`** (QR en M6); pool L1 opcional |
| Arquitectura | Worker / módulo `integrations/whatsapp/` — cola desde `operations` y `billing` |
| BSP Meta / API oficial | **Nunca** — decisión D6 (Julio, 2026-12-12): WhatsApp solo vía Baileys no oficial, con número de la administradora/condominio (nunca personal), opt-in Ley 2300/1581, ritmo anti-ban, fallback email/push y abstracción de canal en M74; riesgo de ban asumido |

## Flujo técnico

```mermaid
sequenceDiagram
  participant API as apps/api
  participant Q as Redis queue
  participant WA as whatsapp worker Baileys
  participant M as Meta WA network
  API->>Q: OutboundMessage job
  WA->>Q: consume
  WA->>M: sendMessage
  WA->>API: delivery event outbox
```

## Datos y seguridad

- `whatsapp_session` encrypted per tenant; nunca loggear contenido completo en prod.
- Rate limit por conjunto; blacklist opt-out.
- Gate **G-LEGAL-WHATSAPP**: ToS Meta, Habeas, copy consentimiento.

## Eventos de dominio (inglés en código)

| Evento | Disparo UI |
| --- | --- |
| `VisitorArrived` | Portería |
| `AnnouncementPublished` | Admin PH |
| `BalanceReminder` | Cartera (política mora) |

## Crítico

- Riesgo bloqueo número: runbook reconexión QR; SLA operación documentado.
- Implementación E1+ tras base E0; Legal antes de «WhatsApp incluido» en MSA.

## Fuentes oficiales (consultadas 2026-12-08)

| Tema | Fuente |
| --- | --- |
| Repositorio y README | https://github.com/WhiskeySockets/Baileys |
| Documentación (índice para LLM) | https://baileys.wiki/llms.txt |
| Sesión y persistencia de credenciales | https://baileys.wiki/authentication/session-management |
| Configuración del socket | https://baileys.wiki/concepts/socket-config |
| Eventos (`connection.update`, `creds.update`, `messages.upsert`, `messages.update`) | https://baileys.wiki/concepts/events |
| Envío de mensajes | https://baileys.wiki/messaging/sending-messages |
| JIDs y LID/PN | https://baileys.wiki/concepts/jids |
| Migración v7 (LID, ESM, sin ACK) | https://baileys.wiki/migration/v7 |
| Migración a 7.2.0 | https://baileys.wiki/migration/v7-2-0 |
| Troubleshooting | https://baileys.wiki/advanced/troubleshooting |
| Versión en npm | `npm view @whiskeysockets/baileys version` |

Verificado: `latest` del registry npm = **7.1.1** (2026-12-08). La documentación menciona 7.2.0, pero `npm view @whiskeysockets/baileys@7.2.0` devuelve 404. **Versión a fijar: 7.1.1 exacta** hasta que 7.2.0 aparezca en el registry; luego se actualiza con la guía de migración.

## Requisitos técnicos verificados

- Node.js `>=20` (campo `engines`). Baileys 7.x es **solo ESM** (`"type": "module"` o `await import()` desde CJS).
- Sin `useMultiFileAuthState` en producción: la propia documentación lo desaconseja. Se implementa `AuthenticationState` respaldado en PostgreSQL, con la interfaz `SignalKeyStore` (`get`, `set`, `clear?`, `listIds?`). `set` debe persistir antes de resolver.
- Envolver el store con `makeCacheableSignalKeyStore` (caché TTL 5 min por defecto).
- Persistir siempre en `creds.update` antes de continuar; `creds` y `keys` se guardan juntos. Perder una de las dos rompe la sesión.
- Serialización de credenciales con `BufferJSON.replacer` / `BufferJSON.reviver`. Nunca `JSON.stringify` plano.
- Sin ACK de entrega desde 7.x (https://baileys.wiki/migration/v7): no reintroducirlo. El estado de entrega llega por `messages.update`.
- Recomendado consumir eventos con `sock.ev.process` (lote por tick), no con muchos `sock.ev.on` (https://baileys.wiki/concepts/events).
- Identidad por **LID**: `remoteJidAlt` / `participantAlt` en `MessageKey`. `onWhatsApp` ya no devuelve LID; usar `getLIDForPN` / `getLIDsForPNs`. `getPNForLID` solo resuelve pares vistos antes en tráfico entrante.
- Errores de conexión (`lastDisconnect.error.output.statusCode`), según la tabla oficial de stream errors:

| Código | Enum | Acción |
| --- | --- | --- |
| 440 | `connectionReplaced` | No reconectar. Otro cliente tomó la sesión. Alerta. |
| 401 | `loggedOut` | Borrar credenciales y claves de esa sesión. Estado `needs_pairing`. |
| 515 | `restartRequired` | Reconectar de inmediato (normal tras emparejar). |
| 500 / 503 | `badSession` / otros | Reconectar con backoff; no tratar como sesión rota (500). |
| 408 | `connectionLost` | Reconectar. Credenciales válidas. |
| 403, 411 | — | No reconectar; revisar con runbook. |

## Diseño de integración propuesto (para debate, sin código)

**Principio:** la API nunca mantiene el socket. Un proceso dedicado `integrations/whatsapp/` posee las sesiones; la API solo escribe en el outbox y lee estados.

```mermaid
flowchart LR
  API[apps/api] -->|insert outbound_message<br/>tenant RLS| DB[(PostgreSQL)]
  API -->|job id| Q[(Redis queue)]
  Q --> W[integrations/whatsapp<br/>1 socket por coproperty_id]
  W -->|sendMessage| WA[WhatsApp]
  WA -->|messages.upsert / messages.update| W
  W -->|inbound_message, delivery_status| DB
  W -->|auth state cifrado| DB
```

**Decisiones de diseño:**

1. **Outbox idempotente.** Cada envío es una fila `outbound_message` con id propio; el job lleva ese id y el worker lo usa como clave de deduplicación. Reintentos no duplican envíos. Guardar el `key.id` devuelto por Baileys para cruzar con `messages.update`.
2. **Un dueño por sesión.** Dos sockets con las mismas credenciales provocan 440. Lease en Redis con TTL y heartbeat por `coproperty_id`; solo el dueño del lease abre el socket. Si el lease expira, otro worker toma la sesión.
3. **Auth state en PostgreSQL, cifrado.** Tabla `whatsapp_session` con `coproperty_id`, `creds` y `keys` cifrados (clave por entorno, no en el repo). El store implementa `SignalKeyStore` con `get`/`set` transaccionales; `listIds` para limpiar mensajes de chats eliminados.
4. **Emparejamiento desde M6.** QR emitido en `connection.update` (`qr`) llega al admin por SSE del portal. Pairing code como alternativa documentada (https://baileys.wiki/authentication/pairing-code).
5. **Tabla de reconexión** (arriba) implementada como función pura con tests por código de estado; sin reconexión automática en 440/401/403/411.
6. **Identidad.** Guardar PN y LID por contacto. Inbound: `remoteJid` puede ser LID; responder al mismo JID. Outbound a un teléfono: resolver con `onWhatsApp` o `getLIDForPN` antes de enviar; no asumir que un LID puede convertirse a PN.
7. **Ritmo.** Cola por sesión con límite configurable y jitter; sin envíos masivos en ráfaga. Los parámetros van en configuración por tenant, no fijos en código.
8. **Opt-in / opt-out.** Tabla de consentimiento por contacto. Ninguna plantilla sale sin registro de opt-in y sin comprobar opt-out.
9. **Ventanas horarias.** Recordatorios de cartera y avisos comerciales respetan el art. 3 de la Ley 2300 (ver ADR-019 y spec de cobranza). Se aplican en el scheduler, no en la UI.
10. **Logs.** Sin contenido de mensajes en producción (ADR-010). Logs solo con ids y estados.
11. **Eventos de dominio** (ya listados arriba) se publican desde la API; el worker solo consume `OutboundMessage` y emite `delivery.updated` / `inbound.received` por outbox.

**Slices sugeridos (requieren autorización de Gate 4 para código):**

| Slice | Contenido | Criterio de salida |
| --- | --- | --- |
| WA-0 | Esqueleto `integrations/whatsapp/`, versión 7.1.1 fijada, ESM, `makeWASocket` en modo fake para tests | Tests de la tabla de reconexión pasan sin red |
| WA-1 | Store Postgres cifrado + lease Redis + pairing QR en M6 | Dos workers no abren socket a la vez; QR visible en portal |
| WA-2 | Outbox + envío de texto + `messages.update` | Reintento no duplica; estado entregado vuelve a la API |
| WA-3 | Inbound + opt-in/opt-out + ventanas Ley 2300 | Mensaje entrante aparece en M-inbox; envío fuera de ventana bloqueado |

**Lo que no está decidido (no bloquea WA-0):** rate limit por defecto, política de retención del historial, si el inbound entra en la misma bandeja que el SAC (M33).

**Verificación requerida antes de WA-1:** prueba real con número de prueba en un entorno aislado. Ningún número de condominio se usa en pruebas.