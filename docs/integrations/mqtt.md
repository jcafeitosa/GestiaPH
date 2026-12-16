---
title: MQTT / IoT — estado real y plan del suscriptor de borde
status: proposed
locale_engineering: es
---

# MQTT / IoT — estado real: ❌ no conectado

Este documento describe lo que existe hoy en el repo y lo que falta para cerrar la issue #346 (la API sin cliente MQTT, `edge_event` sin escritor). No describe comportamiento que no exista.

## Evidencia en código (origin/main)

- Broker y ACL por tenant: `infra/mqtt/mosquitto.conf`, `infra/mqtt/provision-agent.sh` (roles `legacy`, `device` y `agent`, sin identificador de dispositivo). La ACL por dispositivo es solo de la PR #974, abierta.
- Pruebas de aislamiento por tenant: `apps/api/src/tenant/mqtt-isolation.test.ts`, `apps/api/src/tenant/mqtt-cross-tenant.test.ts`.
- Ingesta de evento de borde, sin transporte MQTT: `ingestEdgeEvent` en `apps/api/src/edge/event-ingest.ts`, llamada desde `apps/api/src/edge/pairing-handlers.ts:111` (ruta HTTP).
- Health reporta MQTT fijo: `apps/api/src/health.ts:51,59` (`mqtt: "not_configured"`).
- Sin dependencia `mqtt` en `package.json` ni en `apps/api/package.json`.
- Sin publicación de comandos de puerta: `apps/api/src/access/door-unlock-handlers.ts:3` ("a later PR wires MQTT").

## Criterio de aceptación (issue #346)

Evento MQTT de prueba genera `edge_event` y alerta. La propuesta de la issue también crea `work_task` (`source` mqtt, sin productor hoy).

## Qué falta y por qué no hay código todavía

| Pieza | Estado | Bloqueo |
| --- | --- | --- |
| Suscriptor MQTT que valida la identidad y llama `ingestEdgeEvent` | No existe | Identidad por certificado depende de la PR #974 (mTLS y ACL por dispositivo, Seguridad), abierta. El gate G-MQTT-DISPOSITIVOS (versión, QoS, TLS de los dispositivos OEM, issue #6) sigue abierto; ADR-020:81 lo clasifica como detalle de implementación de la borde, con TLS y auth ya fijados en el ítem 13 |
| Regla que crea alerta desde `edge_event` | No existe | M71 (`docs/specs/propostas/M71-seguridad-video-frigate-mediamtx.md`) sigue en propuesta (línea 12) y no define regla de alerta de borde. Solo menciona intrusión perimetral fuera de horario, línea 31. Las alertas dependen de M74 |

Regla del time (SDD + TDD): sin spec aprobada y prueba roja, no hay código nuevo.

## Orden propuesto

1. Definir la regla de alerta de borde (decisión de producto; si toca obligación legal, aguarda asesor).
2. Cerrar el gate G-MQTT-DISPOSITIVOS en la issue #6.
3. Decidir si la alerta de borde también crea `work_task` (la issue lo propone; la spec M12 no lo define).
4. Con la PR #974 mergeada, escribir el suscriptor: verifica el certificado, llama `ingestEdgeEvent` y responde ack o nack según `IngestRejectCode`.
5. Dependencia `mqtt`: línea en `docs/engineering/stack-catalog.md` y enlace a la documentación oficial, en el mismo PR, con la última versión estable.
6. Pruebas de M12 §10 antes de publicar comandos: T-4 (dedupe por `vendor_event_id`), T-6 (RLS), T-7, T-8 y T-9.

## Cuándo cambiar el estado

Solo con evidencia de código: ruta y línea de la implementación del suscriptor y de su prueba.
