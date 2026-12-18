---
title: ADR-028 — LiveKit como plataforma de comunicación en tiempo real del conjunto
status: accepted
decision_date: 2026-12-10
decided_by: CEO (coordinador), por instrucción de Julio Cezar. Revocable por Julio.
locale: pt-BR
---

# ADR-028: LiveKit como plataforma de comunicación en tiempo real

## Contexto

- Julio decidió (2026-12-10) usar [LiveKit](https://livekit.com/) para toda la comunicación en tiempo real dentro del conjunto: intercom de portería, videollamadas, asambleas virtuales, llamadas de soporte y agentes de voz.
- Hoy no hay código de voz ni video en el repo. M15 (citofonía) está `spec-only` y bloqueada por G-MOBILE-STORE, G-HW-OEM y G-DPA-REC. M10 (asambleas) excluye expresamente la transmisión de video del alcance. Esta ADR fija la plataforma; cada módulo sigue con sus gates.
- LiveKit ofrece: servidor SFU WebRTC de código abierto (self-hosted), LiveKit Cloud, SDKs cliente (React, JS, Swift, Kotlin, Flutter), server SDK para tokens y administración de salas, Egress (grabación), Ingress y SIP (telefonía), y LiveKit Agents (agentes de voz/video).
- Restricciones del proyecto: multi-tenant con RLS y `coproperty_id` (ADR-001); isolamiento entre tenants inegociable; Ley 1581 de 2012 (datos personales) y Ley 675 de 2001 (propiedad horizontal); agentes de la plataforma y del app actúan solo dentro de la misma organización (decisión M64); auditoría append-only (ADR-024).

## Decisión

1. **LiveKit es el único motor de medios en tiempo real del producto** (audio, video, datos, grabación, telefonía SIP). Ningún módulo abre WebRTC propio ni usa otro SFU.
2. **Despliegue self-hosted como default.** El servidor LiveKit (SFU) corre en infraestructura controlada por GestiaPH, en contenedor (compose en local con OrbStack; en producción en la región elegida por el ADR de infra). LiveKit Cloud queda como alternativa de contingencia, no como default. Licencia del servidor verificada en el `LICENSE` del repo oficial `livekit/livekit`: **Apache License 2.0** (consulta 2026-12-10). Imagen fijada en `livekit/livekit-server:v1.13.11` (última estable vista en Docker Hub, snapshot 2026-10-26; re-verificar antes de subir la versión).
3. **Motivos del self-hosted:** residencia de datos y control de grabaciones de asambleas (Ley 1581, Ley 675); costo previsible por minuto de conexión en escala de conjuntos; sin dependencia de un proveedor SaaS para el intercom de seguridad. El costo de operación queda aceptado: un nodo con TLS, TURN y backups.
4. **Ningún cliente conecta con credenciales del servidor.** El cliente pide un token a la API de GestiaPH. La API:
   - autentica con Better Auth (ADR-025);
   - verifica membresía y rol de la copropiedad activa bajo RLS (mismo camino que `withTenantRequest`);
   - emite un JWT de LiveKit de vida corta (TTL ≤ 10 min para entrar; permisos mínimos por rol: `canPublish`, `canSubscribe`, `roomAdmin` solo para `admin_ph` o `secretario_consejo` en asamblea);
   - registra el intento en `event_store` (ADR-024) y en auditoría de acceso.
5. **Namespace por copropiedad.** Nombre de sala = `gp:<coproperty_id>:<kind>:<resource_id>` (ej. `gp:<cop>:intercom:<unit_id>`). La API nunca acepta un nombre de sala del cliente; lo deriva del recurso validado. El token lleva solo esa sala (grant `room` exacto, sin wildcard). Un test cross-tenant (G-TENANT) prueba que un token de A no entra a sala de B.
6. **Grabación (egress) de asambleas:** solo bajo acción explícita del secretario de consejo, con aviso a los asistentes antes de grabar, consentimiento registrado y acta. Destino: almacenamiento S3-compatible propio, cifrado en reposo, prefijo por `coproperty_id`, acceso solo por URL firmada de corta vida emitida por la API. Retención y validez probatoria: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (ver resoluciones provisorias de 2026-12-10); no se afirma validez legal de la grabación.
7. **Webhooks de LiveKit** (`room_started`, `participant_joined`, `participant_left`, `egress_ended`, etc.) entran por endpoint de la API que valida la firma del webhook, se mapea a `coproperty_id` por la sala y se escribe en `event_store` y en la trilha de auditoría. Sin firma válida, 401 y nada se persiste.
8. **Observabilidad:** métricas y logs del servidor LiveKit exportados vía OpenTelemetry (ADR-027). Sin audio, video ni nombres en logs; solo ids de sala hasheados o de copropiedad.
9. **Agentes de voz (LiveKit Agents)** se integran como participante de la sala con un token de agente emitido por la API para la misma organización. No cruzan organizaciones (decisión M64). Su implementación queda para una spec propia.
10. **Telefonía SIP** para residentes sin app: diferida. Requiere proveedor SIP y decisión de costo; no entra en el primer slice.

**Confirmación del propietario (2026-12-14):** DECIDIDO-DONO — despliegue self-hosted como default; razón: residencia de datos (Ley 1581 de 2012, Ley 675 de 2001: grabaciones de asambleas e intercom de seguridad bajo control del conjunto). LiveKit Cloud se mantiene solo como contingencia, no como default. El análisis de costo del ADR se mantiene: un nodo con TLS, TURN y backups, costo previsible por minuto en escala de conjuntos; precio de Cloud y costo mensual del nodo siguen pendientes (SRE/CFO). Véase [docs/decisoes/456-livekit-self-hosted-vs-cloud.md](../../decisoes/456-livekit-self-hosted-vs-cloud.md).

## Alternativas consideradas

- **LiveKit Cloud como default:** descartado como default. Más simple de operar, pero los datos de voz y grabaciones salen del control del conjunto y el costo escala con el uso. Se mantiene como contingencia.
- **Jitsi / Janus / mediasoup propio:** descartado. Obliga a construir o mantener un SFU, cliente y SDK. LiveKit ya cubre cliente, SDK server, grabación y SIP.
- **Twilio Video / Agora / Daily:** descartado. SaaS con datos fuera del control del conjunto y costo por minuto; no ofrece self-hosted.
- **WebRTC directo entre pares:** descartado. No escala a asambleas ni a grabación.

## Consecuencias

- Positivas: una sola plataforma para todos los casos de voz y video; control de datos; SDKs maduros para React (apps/web); grabación y SIP disponibles cuando se necesiten.
- Negativas: operación de un servicio con UDP, TURN y certificados; dependencia de la versión del SDK (regla de stack latest, `docs/engineering/stack-catalog.md`); obliga a una capa de tokens y webhooks bien probada.
- Riesgo registrado: licencia y modelo de soporte de LiveKit verificados en fuentes oficiales antes de la primera release; `[PENDENTE-ASESOR]` solo si el uso comercial del servidor exige parecer.

## Addendum (2026-12-10): Redis, egress e armazenamento de gravações

- **Redis** é o barramento compartilhado do stack: `livekit-server`, `egress`, `ingress` e SIP usam o mesmo `redis.address`. Imagem `redis:8` (`[VERIFICAR]` antes do merge).
- **MinIO foi descartado.** O projeto upstream está descontinuado. Para dev local, a gravação usa **SeaweedFS** (Apache-2.0, ativo), com gateway S3 e criptografia em repouso (`-s3.encryptVolumeData`). Imagem `chrislusf/seaweedfs:4.58` (tag verificada em 2026-12-15: a última release e `latest` têm o mesmo digest).
- **Egress** usa `livekit/egress:v1.14.1` (última estável vista no Docker Hub, snapshot de 2026-09; `[VERIFICAR]`). Exige Redis, ao menos 4 CPU e 4 GB de memória por instância.
- Em produção, o provedor de armazenamento continua sendo decisão do ADR de infraestrutura (ver "No decidido").
- Credenciais de S3 entram só pelo ambiente (`RECORDING_S3_ACCESS_KEY`, `RECORDING_S3_SECRET_KEY`), com placeholders no `.env.example`.

## Región provisoria (CEO, 2026-12-10)

- Región de producción **provisoria**: la región de baja latencia más cercana a Colombia con cumplimiento de protección de datos. Registrada como `AWS sa-east-1` o un proveedor con región en Bogotá, a cerrar con la decisión de infra. `[RESOLVIDO-PROVISÓRIO]`.

## No decidido

- Región definitiva y proveedor de infraestructura de producción (ADR de infra).
- Ciclo de retención de grabaciones y validez probatoria (dependen de asesoría y de `jurisdiction_rule`).
- Proveedor SIP para telefonía (slice posterior; el proveedor queda enchufable por diseño, CEO 2026-12-10).
- Esquema de tablas de sala y de sesión (spec M65 y migración propia, con número libre verificado al abrir el PR).

## Referencias

- [docs.livekit.io](https://docs.livekit.io/) (servidor, tokens, webhooks, egress, Agents, SIP)
- [livekit-server-sdk (npm)](https://www.npmjs.com/package/livekit-server-sdk) — API de token y administración de salas
- ADR-001, ADR-020, ADR-024, ADR-025, ADR-027; M3, M6, M10, M15, M46; M64 (agentes)
