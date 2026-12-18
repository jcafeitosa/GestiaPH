---
modulo: M65
estado: parcial
completude: 60
dono: ARQ
prioridade: P1
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M65 Comunicación en tiempo real (LiveKit): especificación técnica

> **Estado auditado (2026-12-12):** `parcial` · 60% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). Tokens/salas/walkie/gravação/webhooks reais; spec diz webhooks/gravação pendentes (já existem); sem push de chamada (M74). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.
> Push de chamada recebida depende do M74 (FCM/APNs zerados na auditoria).

Status de evidência: `parcial`. Slices 1 y 1b (PRs #128, #130 y el PR de intercom residente): `POST /v1/calls/token` con validación de `kind` y `resource_id`, unidad resuelta bajo RLS, membresía activa de unidad para el lado residente, evento `call.token.issued.v1` en event_store, vínculo `person.user_id` (migración 0033) al aceptar invitación, y página `/intercomunicador/:unitId` con componentes React de LiveKit y shadcn. Webhooks y grabación siguen pendientes.
Status de preparación: `parcial`. Plataforma decidida en [ADR-028](../../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md) (`proposed`). Gates de seguridad abajo son obligatorios antes de cualquier merge a producción.
Épica: E6 ext. (propuesta). Jurisdición: `CO`. Dueño de decisión: CEO (coordinador), revocable por Julio Cezar.
No es parecer jurídico. Grabación, retención y validez probatoria: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fuente: decisión del dueño por voz el 2026-12-18; confirmación escrita pendiente (D-J1). `BR` queda fuera del sistema (D-O1). `BO`, `EC`, `PE` y `VE` quedan fuera de esta ronda.

> **Jurisdicción aplicable:** `CO` (implementación actual). Los demás países entran por su paquete `country_packs/<CC>/`, según la [arquitectura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico de Colombia (`CO`):** términos citados en esta spec: es-CO; el resto viene de `country_packs/CO/`.
> - **Reutilizado en los demás países:** núcleo del módulo (modelo con `country_code`, API, eventos, RLS); la variación entra por paquete o tabla de reglas, sin rama por país en el código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** los paquetes `country_packs/<CC>/` existen como configuración. Regla legal, fiscal, de plazo, de consentimiento, de documento y autoridad de protección de datos: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` y `UY` no tienen `data_protection.json`). Declarar el paquete no libera el país: exige ADR propia y revisión de gates legales.

## 0. Mapa de módulos de comunicación

LiveKit es el motor de medios. Cada módulo mantiene su dominio, reglas y gates; aquí se define qué usa LiveKit.

| Módulo | Caso de uso | ¿Usa LiveKit? | Estado de origen | Notas |
| --- | --- | --- | --- | --- |
| M3 Portería | Visita llega, portería ve al visitante y abre | Sí (video/voz) | `parcial` | Check-in sigue en M3; la llamada es la sesión de M65 |
| M15 Citofonía | Portería llama a la unidad; residente acepta/rechaza | Sí (sala 1:1 intercom) | `spec-only`, bloqueado | M15 pasa a ser el dominio de `call_attempt`; modo B (videoportero físico) sigue fuera de LiveKit (G-HW-OEM) |
| M10 / M46 Asambleas virtuales | Asamblea con video, voto y grabación | Sí (sala de asamblea, egress) | `spec-only`, bloqueado | M10 excluía video; esta ADR lo habilita como medio, no como validez legal |
| M5 PQRS / M33 SAC | Llamada de soporte o de atención a PQRS | Sí (sala de soporte, opcional) | `parcial` / propuesta | Opcional; el caso queda en M5 o M33 |
| M6 Comunicaciones | Notificar "portería le llama" | No (solo dispara push/aviso) | `spec-only`, bloqueado | Envío por ADR-020 |
| M19 IA canales / agentes de voz | Agente de voz que atiende a residentes | Sí (LiveKit Agents) | propuesta | Solo dentro de la misma organización (M64); spec propia |
| M52 Equipo operativo / on-call | Escalada de guardia por llamada | Sí (sala de guardia) | propuesta, M52-14 | Plantão configurado por cada conjunto |
| Residentes sin app (telefonía) | Llamada PSTN/SIP a residente | Sí (SIP, diferido) | diferido | Requiere proveedor SIP; no en slice 1 |

Fuera de LiveKit: mensajería de texto (M33), correo y WhatsApp (M6, ADR-010/020), y control de hardware de acceso (M12/M4, ADR-004).

## 1. Escopo

Entra (cuando los gates se cumplan):
- Emisión de tokens de LiveKit solo por la API, tras autenticación y verificación de membresía bajo RLS.
- Namespace de salas por copropiedad: `gp:<coproperty_id>:<kind>:<resource_id>`.
- Permisos mínimos por token (rol, sala exacta, TTL ≤ 10 min).
- Webhooks de LiveKit firmados, mapeados a copropiedad y registrados en `event_store` y auditoría.
- Grabación de asambleas solo con acción explícita del secretario, aviso previo y consentimiento registrado.
- Intercom portería → unidad (slice 1) con UI mínima en `apps/web` (es-CO, shadcn dashboard-01).

No entra (en este módulo):
- Dominio de visitas, paquetes o acceso físico (M3, M4, M12).
- Validez legal de asamblea, acta o voto (M10/M46; GestiaPH facilita, no certifica).
- Telefonía SIP a residentes (slice posterior).
- Agentes de voz (spec propia, M64).

## 2. Modelo de sala y token

- `kind` válido: `intercom`, `assembly`, `support`, `on_call`. Cualquier otro → 400.
- `resource_id` debe existir en la copropiedad activa (validado en la transacción de tenant).
- Roles de publicación:
  - `intercom`: portería publica y se suscribe; residente se suscribe y publica (audio). Cámara según política.
  - `assembly`: `presidente_consejo` y `secretario_consejo` con `roomAdmin`; asistentes con `canPublish` solo si su rol habilita voz en la asamblea (regla de M10, `[PENDENTE-ASESOR]`).
  - `support`: staff y residente de la PQRS; sin `roomAdmin`.
- Token: `identity` = `user_id` de Better Auth; `ttl` ≤ 10 min; `metadata` sin datos personales; grant `room` = nombre exacto de la sala.
- Cada emisión escribe fila en `event_store` (`call.token.issued.v1`) con `coproperty_id`, `actor_user_id`, `room`, `role`.

## 3. Gates de seguridad (obligatorios) e matriz de partes

| Gate | Criterio | Evidencia requerida |
| --- | --- | --- |
| G-LK-TOKEN | Token solo emitido por la API tras auth + membresía + rol; ningún endpoint devuelve la API key/secret de LiveKit | Tests de API: 401 sin sesión, 403 sin membresía, 403 con rol no habilitado, 200 con rol válido; test que escanea respuestas por la clave |
| G-LK-CROSS | Token de A no entra a sala de B; nombre de sala nunca viene del cliente | Test cross-tenant (A→B) en la suite de G-TENANT con `kind` y `resource_id` ajenos |
| G-LK-WEBHOOK | Webhook sin firma válida → 401 y sin escritura | Test con firma inválida, firma vieja y payload alterado |
| G-LK-REC | Grabación requiere rol `secretario_consejo`, aviso y consentimiento registrado; URL firmada de corta vida | Test de rol, test de ausencia de consentimiento, test de expiración de URL |
| G-LK-TLS | Tráfico de señalización y medios cifrado (WSS/TLS, DTLS-SRTP); TURN con TLS | Verificación en compose local y checklist de producción |
| G-LK-SECRETS | `LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET` solo en entorno; `.env.example` con placeholders | Scanner de secretos (Semgrep/CodeQL) en CI |
| G-LK-PII | Sin audio, video ni datos personales en logs ni en `metadata` del token | Test de logs y revisión en PR |

Gates de producto ya abiertos que siguen bloqueando despliegue productivo de cada módulo: G-TENANT (FORCE RLS), G-MOBILE-STORE (M15), G-HW-OEM (M15/M12), G-DPA-REC (grabaciones, sin registro en la tabla de gates; a crear).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | citofonia/chamada que funciona | aceitar chamada, sala da própria unidade | — | própria chamada | aceitar/recusar | cota (D20) | SAC/PQRS |
| Portería/staff | chamar unidade com prova | token de sala exata, walkie do turno | token só via API com membresía RLS, TTL ≤10 min | salas do turno | iniciar chamada | — | via supervisor |
| Admin_ph/consejo | assembleia virtual e gravação lícita | sala de assembleia, gravação conforme regra M10 | retenção/validade probatória com revisão jurídica | salas do conjunto | abrir assembleia | — | impugnar gravação |
| Administradora | padrão de comunicação da carteira | agregado de uso | namespace de sala por copropiedad, sem cruzar tenant | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Visitante/trabalhador chamado | ser atendido sem conta | link/token de convidado limitado | — | sala do convite | entrar | — | via portería |
| LiveKit/SFU terceiro | operar mídia | termos próprios (Apache-2.0 verificado) | DPA; região de produção por ADR de infra | mídia da sala | — | recebe da plataforma fora da cota (D20) | via contrato |
| Plataforma (GestiaPH) | tempo real sem push ainda (M74) | — | push de chamada depende M74; evento call.token.issued.v1 no M73 | métricas de sala | — | custo da operação | — |

## 4. Datos (propuesta, sin migración en este documento)

- `call_session`: `id`, `coproperty_id`, `kind`, `resource_id`, `room`, `status` (`ringing`, `active`, `ended`, `missed`, `rejected`), `started_at`, `ended_at`, `created_by`. RLS por `coproperty_id`, FORCE RLS (G-TENANT).
- `call_participant`: `session_id`, `coproperty_id`, `user_id`, `role`, `joined_at`, `left_at`.
- `call_recording`: `id`, `coproperty_id`, `session_id`, `storage_key`, `consent_recorded_at`, `retention_until` (`[RESOLVIDO-PROVISÓRIO]`), `sha256`.
- `call_attempt` pertenece a M15 y se reutiliza.

Migración: se toma el próximo número libre al abrir el PR, después de verificar `main` y PRs abiertos (0028–0032 ya ocupados).

## 5. Slices

- **Slice 1 (este PR de implementación):** servicio `livekit` en `compose.yaml` para OrbStack local, con claves de desarrollo solo en `.env.example` como placeholders; módulo `apps/api/src/livekit/` con emisión de token (función pura + ruta), `kind` y `resource_id` validados, tests de G-LK-TOKEN; UI mínima `apps/web` de intercom portería → residente con componentes de LiveKit y shadcn.
- **Slice 2:** webhooks firmados y `event_store` (G-LK-WEBHOOK).
- **Slice 3:** asamblea con egress y consentimiento (G-LK-REC), depende de M10/M46.
- **Slice 4:** LiveKit Agents (M19/M64) y SIP (residentes sin app).

## 6. Observabilidad y operación

- Métricas del SFU y de la API de tokens vía OpenTelemetry (ADR-027).
- Alertas: tasa de 401/403 en emisión de tokens, fallos de firma de webhook, salas huérfanas.
- Backup: grabaciones en almacenamiento propio con versionado; configuración de LiveKit en el repo sin secretos.

## 7. Pruebas

Aceite (temático 11): token só emitido pela API após membresía RLS, sala `gp:<coproperty_id>:<kind>:<resource_id>`, TTL ≤ 10 min; push de chamada só com M74. Testes numerados:

- T-M65-1 Unitarias: construcción de nombre de sala, validación de `kind`, cálculo de TTL, permisos por rol.
- T-M65-2 Integración: emisión de token con Postgres real y RLS (`TEST_DATABASE_URL`).
- T-M65-3 Cross-tenant: suite G-TENANT extendida con salas (token de um conjunto não entra em sala de outro).
- T-M65-4 E2E (apps/web): dos navegadores, porteria llama, residente acepta (Playwright, `--trace off` salvo debug).
- T-M65-5 Matriz de partes: convidado sem conta só entra na sala do convite; gravação de assembleia só com regra M10 e retenção definida.
- T-M65-6 Seed es-CO: sala demo de portería e assembleia sem mídia real.

## 8. Decisiones abiertas

| ID | Decisión | Dueño | Estado |
| --- | --- | --- | --- |
| D-LK-1 | Región y proveedor de infra de producción del SFU | CEO | pendiente (ADR de infra) |
| D-LK-2 | Retención y validez probatoria de grabaciones de asamblea | CEO + revisión jurídica | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` |
| D-LK-3 | Quién puede publicar video en asamblea virtual (regla M10) | CEO | pendiente, `[PENDENTE-ASESOR]` |
| D-LK-4 | Proveedor SIP para residentes sin app | CEO | diferido a slice 4 |
| D-LK-5 | Licencia del servidor LiveKit | Coordinador | verificada: Apache-2.0 (2026-12-10) |
| D-LK-6 | Lado receptor (residente) del intercom: checagem de membresía de unidad bajo RLS | Coordinador | hecho en el PR de intercom residente |
| D-LK-7 | Registro de `call.token.issued.v1` en event_store | Coordinador | hecho en slice 1b |

## 8b. Matriz de funcionalidades (escopo completo pedido por Julio, 2026-12-10)

Cada capacidade de LiveKit mapeada a un actor. Estado: `hecho` (en repo), `slice N` (planeado), `[NÃO VERIFICADO]` (dato de imagen o config no confirmado en docs oficiales).

| Capacidad LiveKit | Componente | Actor de GestiaPH | Uso en el conjunto | Estado |
| --- | --- | --- | --- | --- |
| Sala 1:1 con audio | livekit-server + SDK React | portería ↔ residente | intercom | hecho (slice 1b–1c) |
| Video en intercom | livekit-server | portería ↔ residente | videoportero | slice 3 |
| Token con permisos por rol | server SDK | API | todos | hecho |
| Webhooks firmados | livekit-server | API → event_store | auditoría de llamadas | verificación hecha (2a); persistencia pendiente D-LK-8 |
| Egress (grabación de sala a S3) | livekit/egress | secretario de consejo | asambleas, incidentes CCTV | slice 4 (rol + consentimiento primero, MinIO en compose) |
| Ingress RTMP / WHIP | livekit/ingress | seguridad | cámaras IP que publican a sala | slice 5 |
| Ingress RTSP (URL) | livekit/ingress | seguridad | CCTV por RTSP | slice 5, verificar en docs de ingress [NÃO VERIFICADO] |
| SIP inbound/outbound | livekit/sip | portería, residente | visitante llama desde portería física; residente con teléfono | slice 6 (proveedor SIP enchufable; imagen [NÃO VERIFICADO]) |
| Data channel | SDK | seguridad | estado de pánico, ubicación | slice 5 |
| Radio de guardias (sala PTT) | SDK | seguridad | push-to-talk | slice 5 |
| Moderación en salas grandes | SDK server (RoomService) | secretario / presidente | asamblea: silenciar, levantar la mano | slice 7 |
| Levantar la mano | data channel | asistente | asamblea | slice 7 |
| Transcripción | LiveKit Agents | secretario | acta (M57) | slice 7 |
| Agente de voz | LiveKit Agents worker | residente, portería | concierge IA con M64 | slice 8 |
| Push de llamada entrante | app móvil/desktop + SDK | residente | llamada con app cerrada | slice 9 (G-MOBILE-STORE) |
| Walkie-talkie: canales PTT por copropiedad | livekit-server + SDK | staff, mantenimiento, aseo, seguridad, portería | radio interna con canales configurables por admin | slice 10 |
| Presencia y quién habla | data channel + participant events | staff | ver quién está en cada canal y quién transmite | slice 10 |
| Llamada 1:1 privada | sala `walkie` de dos participantes | staff | comunicación directa entre dos personas | slice 10 |
| Segundo plano y pantalla bloqueada (móvil) | app nativa + push/CallKit/ConnectionService | staff | recibir y hablar con la app cerrada | slice 10 (G-MOBILE-STORE, `[NÃO VERIFICADO]` en plataforma) |
| Botón PTT Bluetooth | app nativa | staff | botón físico de radio | slice 10, sujeto a hardware `[NÃO VERIFICADO]` |
| Grabación opcional por canal con auditoría | egress | secretario o admin | política por canal, activada por admin | slice 10 (depende de slice 4) |
| Difusión de emergencia a todos los canales | sala de difusión con prioridad | portería, seguridad | anular canales y avisar a todo el personal | slice 10 |

Dependencias de infraestructura (compose local):
- `redis` (imagen oficial de Redis): obligatorio para egress, ingress y SIP, y recomendado para livekit-server (`redis.address`, con la misma dirección en todos).
- `minio` (S3 compatible, cifrado en reposo): destino de egress.
- Egress requiere al menos 4 CPU y 4 GB de memoria por instancia (docs oficiales).
- Ingress: puertos RTMP 1935, WHIP 8080 y UDP 7885 para sesiones WHIP; `ingress.rtmp_base_url` y `ingress.whip_base_url` en la config del server.

Orden de implementación: 3 (video intercom) → 4 (egress + consentimiento) → 5 (seguridad) → 6 (SIP) → 7 (asamblea) → 8 (agentes) → 9 (push) → 10 (walkie-talkie del staff).

Walkie-talkie (slice 10): cada canal es una sala `walkie:<channel_id>` dentro del namespace de la copropiedad, con `kind` nuevo en `ROOM_KINDS`. Los canales base son general, mantenimiento, aseo, seguridad y portería, y el admin puede crear más. La difusión de emergencia usa una sala aparte que solo portería y seguridad pueden publicar. Cada token de canal se emite solo si el usuario es miembro del canal. Cambiar de canal o grabar queda en auditoría. Cada slice trae sus tests G-LK de aislamiento entre tenants antes de ser activado.

## 9. Referencias

- [ADR-028](../../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md)
- [M3 Portería](M3-porteria.md), [M15 Citofonía](M15-citofonia-voip.md), [M10 Asambleas](M10-asambleas.md), [M46 Secretaría](M46-secretaria-asamblea.md), [M6 Comunicaciones](M6-comunicaciones.md), [M5 PQRS](M5-pqrs.md)
- [docs.livekit.io](https://docs.livekit.io/)
- Versão substituída em 2026-12-17 (270 linhas, template parcial, antes da reversão ao HEAD): [anexo M65 substituído](../../desenhos/2026-12/blueprint/anexos/M65-versao-substituida-2026-12-17.md). Decisão D-M65-1 em [07-decisoes](../../desenhos/2026-12/blueprint/07-decisoes.md).

**Pendência de produto:** esta spec não define RN nem tem §10–§15. Dono do índice: ARQ. Sem fonte de regra no repo para redigir RN (D-RN-1).
