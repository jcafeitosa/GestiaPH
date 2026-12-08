---
title: Debates técnicos — CTO GestiaPH (rodadas 1–8)
status: accepted
code_gate: e0_in_progress
ceo_accepted: 2026-12-08
locale_debate: es-CO
locale_engineering: en
last_updated: 2026-12-07
references:
  - docs/programa/ceo-orquestracao.md
  - docs/architecture/overview.md
  - docs/architecture/blueprint-desenvolvimento.md
  - docs/architecture/adr/ADR-001-multi-tenant-rls.md
  - docs/engineering/stack-catalog.md
  - docs/product/mercado-inicial-colombia.md
---

# Debates simulados — CTO vs Crítico de arquitectura

> **Mandato CEO:** nenhuma implementação em `apps/` ou migrations até gate em [ceo-orquestracao.md](../ceo-orquestracao.md). Este documento é decisão, não entrega de código.

**Contexto:** SaaS multi-tenant para copropiedades (Colombia). Stack objetivo: Bun + Elysia (`apps/api`), SPA (`apps/web`), PostgreSQL, Redis, Mosquitto. Identificadores de dominio en inglés; copy de UI en **es-CO** (ej. *Portería*, *copropiedad*, *cuota de administración*).

**Formato por rodada:** propuesta CTO → desafío del Crítico (3 puntos) → decisión registrada.

---

## Rodada 1 — E0: autenticación + RLS (ADR-001)

### CTO propone

- **ADR-001:** Better Auth en la API (Elysia), sesiones HTTP-only + refresh rotativo; organización = `coproperty_id` (tenant).
- Modelo de membresía: usuario global; roles por copropiedad (`admin_ph`, `porteria`, `copropietario`, `residente`).
- **PostgreSQL RLS** en tablas de dominio: política `USING (coproperty_id = current_setting('app.coproperty_id')::uuid)` establecida por transacción vía `SET LOCAL` en middleware Drizzle.
- La API nunca confía solo en filtros ORM; RLS es segunda barrera ante bugs o queries crudas.
- Migraciones Drizzle; seeds mínimos para un conjunto demo en `docker compose`.

Ejemplo de mensaje UI (es-CO): *«No tienes permiso para ver esta copropiedad. Solicita acceso al administrador.»*

### Crítico desafía

- Better Auth + multi-tenant por organización puede quedar corto si un **administrador externo** gestiona N copropiedades en una sola sesión sin cambiar de contexto explícito.
- RLS con `SET LOCAL` por request falla silenciosamente si un job en background olvida el `SET` o usa pool sin aislamiento por conexión.
- Duplicar control (middleware + RLS) aumenta latencia de revisión y riesgo de políticas divergentes entre tablas nuevas.

### Decisión

| Ítem | Elección |
| --- | --- |
| Auth | **Better Auth** (stack-catalog) integrado en Elysia; [ADR-001 versionado](../../architecture/adr/ADR-001-multi-tenant-rls.md) + espelho opcional en `brain/` |
| Tenant context | Header obligatorio `X-Coproperty-Id` + validación de membresía antes de `SET LOCAL` |
| RLS | **Activado en E0** en tablas con `coproperty_id`; excepciones solo `auth` / catálogos globales |
| Switch de copropiedad | Endpoint `POST /v1/session/active-coproperty` con auditoría; UI: selector «Copropiedad activa» |
| Jobs async | Conexión dedicada con `SET` explícito o rol de servicio por tenant — prohibido pool genérico sin contexto |

**Spike E0:** prueba de fuga cross-tenant con dos usuarios y dos `coproperty_id` en CI (test de integración).

---

## Rodada 2 — Monólito modular vs microservicios

### CTO propone

- **Monólito modular** en `apps/api`: módulos por bounded context (`porteria`, `pqrs`, `comunicaciones`, `reservas`, `cartera` futuro).
- Límites físicos: carpetas `src/modules/<name>/` con `routes`, `service`, `repository`, `events` — sin imports cruzados de implementación (solo contratos públicos).
- Un despliegue en Compose/K8s futuro; escala horizontal replicando el mismo contenedor API.
- Microservicios solo cuando un módulo tenga SLA, equipo o escala **demostrada** incompatible con el monolito (umbral: >30% CPU sostenido de un solo módulo o ciclo de release independiente contractual).

### Crítico desafía

- El monolito suele mezclar módulos bajo presión de fecha (*portería* + MQTT + PQRS en el mismo sprint).
- Sin red de servicios, un bug en MQTT puede tumbar PQRS en el mismo proceso Bun.
- Inversores y RFPs a veces piden «arquitectura de microservicios» aunque el equipo sea <10 devs.

### Decisión

| Ítem | Elección |
| --- | --- |
| Estilo | **Monólito modular** hasta post-PMF en Colombia |
| Aislamiento de fallos | Timeouts estrictos en clientes MQTT/Redis; circuit breaker en integraciones externas |
| Contratos | OpenAPI por módulo (`/v1/porteria/*`, `/v1/pqrs/*`) preparado para extraer después |
| Revisión | Graphify + regla de lint de imports entre módulos (no depender de `../../` fuera del módulo) |

---

## Rodada 3 — Event bus: Redis vs in-process

### CTO propone

- **Híbrido pragmático:** dominio publica eventos tipados (`VisitorCheckedIn`, `PqrsRadicado`) vía interfaz `EventBus`.
- **Fase 1–2 (90 días):** implementación **in-process** async (cola en memoria con backpressure) para reacciones síncronas livianas (notificaciones, auditoría).
- **Fase 2+:** misma interfaz, backend **Redis Streams** (`XADD` / consumer groups) para workers separados y reintentos — Redis ya está en Compose.
- Evitar Kafka/RabbitMQ hasta volumen >50k eventos/día o requisito multi-región.

### Crítico desafía

- In-process pierde eventos si el proceso API muere antes de persistir efectos secundarios.
- Redis Streams sin idempotencia genera correos/WhatsApp duplicados en reintentos.
- Dos implementaciones del bus aumentan superficie de bugs si no hay tests de contrato compartidos.

### Decisión

| Ítem | Elección |
| --- | --- |
| Contrato | Paquete interno `packages/events` con tipos Zod por evento |
| E0–E1 | In-process + **outbox table** en PostgreSQL para side effects críticos (PQRS plazos, auditoría Ley 675) |
| E2 (día 60+) | Redis Streams consumer en el mismo repo (`apps/worker` opcional) leyendo outbox o stream |
| Idempotencia | `event_id` UUID + unique constraint en tabla `processed_events` |

---

## Rodada 4 — MQTT edge vs cloud-only (acceso / portería)

### CTO propone

- **Modelo híbrido:** broker Mosquitto en stack cloud por copropiedad lógica (topics namespaced); **edge opcional** en conjuntos con red inestable o requisito de apertura local <500 ms.
- Topics: `gestiaph/{coproperty_id}/porteria/{gate_id}/cmd|evt` — ACL por certificado o usuario MQTT por conjunto.
- API como orquestador: visitante con QR validado en cloud publica comando MQTT; portería confirma en UI es-CO.
- Cloud-only viable para MVP si el hardware soporta solo HTTP webhook hacia la API (sin MQTT local).

### Crítico desafía

- Edge duplica operaciones: parches Mosquitto, certificados y backups en cientos de conjuntos.
- Cloud-only con internet caído deja portería sin abrir puerta — riesgo reputacional alto en Bogotá/mediana ciudad.
- ACL MQTT mal configurada expone todos los conjuntos si un dispositivo es clonado.

### Decisión

| Ítem | Elección |
| --- | --- |
| MVP Colombia | **Cloud broker** (Mosquitto gestionado) + cola offline en tablet portería (PWA, ver rodada 6) |
| Edge | Opt-in **fase 2:** gateway ARM + Mosquitto local que sincroniza con cloud cuando hay enlace |
| Seguridad | mTLS por `coproperty_id`; rotación de credenciales vía API; sin topics wildcard globales en producción |
| Prioridad producto | Alinear con módulo 1 [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md): portería antes que asambleas |

---

## Rodada 5 — Stack frontend SPA

> **Atualização CEO 2026-12-08:** marketing público migrou para **Astro** (`apps/marketing`). Esta rodada aplica-se só ao **SaaS autenticado** (`apps/web`). Ver [ADR-009](../../architecture/adr/ADR-009-astro-public-saas-spa.md) e [debate-stacks-fullstack.md](debate-stacks-fullstack.md).

### CTO propone

- Evolucionar `apps/web` de estático nginx a **SPA** con **Vite + TypeScript + React** (última estable verificada en stack-catalog al implementar).
- UI: componentes accesibles (WCAG 2.2 AA objetivo); design tokens alineados a [marca-gestiaph.md](../../product/marca-gestiaph.md).
- Data: TanStack Query contra API REST `/v1`; validación de formularios con Zod compartido vía `packages/contracts` cuando exista.
- i18n: un locale **es-CO** en E0; estructura preparada para `es-*` LATAM sin reescribir keys.
- Auth: cookies de sesión Better Auth; sin tokens en `localStorage`.

Ejemplo UI: botón *«Registrar visitante»* en pantalla Portería.

### Crítico desafía

- Añadir React aumenta bundle y tiempo de build respecto al placeholder estático actual.
- Sin SSR, SEO del marketing landing sufre si todo vive en la misma SPA.
- Compartir Zod API↔front exige disciplina de versión en monorepo npm workspaces.

### Decisión

| Ítem | Elección |
| --- | --- |
| Framework | **Vite + React + TypeScript** para portal autenticado |
| Marketing | **`apps/marketing` Astro** (ADR-009); ya no dentro de `apps/web` |
| Estado servidor | TanStack Query; mutaciones optimistas solo donde UX lo exija (reservas) |
| Paquetes | Monorepo npm; `packages/contracts` con schemas Zod exportados |
| Entrega | Build → artefacto nginx (imagen actual en Compose) |

---

## Rodada 6 — Mobile: PWA vs nativo (Apple Pay / Google Pay)

### CTO propone

- **PWA instalable** como canal móvil E0–E1: copropietarios y portería (cámara QR, notificaciones web donde el SO lo permita).
- **Pagos de cuota (cartera fase posterior):** checkout **web** con pasarela colombiana (ej. integración futura tipo Wompi/PSE) — no depender de Apple Pay/Google Pay en día 1.
- Apps nativas solo si métricas muestran >40% usuarios recurrentes en móvil **y** rechazo PWA en portería (cámara/Bluetooth).
- Apple Pay / Google Pay como **fast-follow** vía Web Payments API donde aplique + capa nativa mínima si la tienda exige binary para NFC.

### Crítico desafía

- Portería en iOS tiene historial de límites en push web y background MQTT.
- Administradores comparan con apps de competencia 100% nativas en App Store.
- Cartera sin wallet nativo percibe «menos profesional» frente a Propi/PH Fácil.

### Decisión

| Ítem | Elección |
| --- | --- |
| Canal día 90 | **PWA** responsive + instalación; módulos portería y PQRS mobile-first |
| Nativo | Backlog post-90d; spike de **Capacitor** envolviendo el mismo build Vite antes de Kotlin/Swift puro |
| Pagos | Diseño API de pagos agnóstico (`payment_provider`); UI es-CO *«Pagar cuota»* sin hardcode de un solo PSP |
| Tiendas | No bloquear lanzamiento Colombia por revisión App Store |

---

## Rodada 7 — Observabilidad y seguridad

### CTO propone

- **Logs estructurados JSON** (nivel, `trace_id`, `coproperty_id` hasheado en logs públicos, `user_id` interno).
- **Métricas:** RED por ruta (`rate`, `errors`, `duration`); health `/health` ya existente; ampliar con checks DB/Redis/MQTT.
- **Trazas:** OpenTelemetry SDK en API; exporter OTLP a collector (Jaeger/Tempo en staging).
- **Seguridad:** OWASP API Top 10; rate limit en nginx + API; secrets solo en vault/CI — no `.env` plano en prod ([overview](../../architecture/overview.md)).
- **Compliance CO:** cifrado TLS extremo a extremo; PQRS y datos personales con retención documentada; pentest externo antes de escala comercial.
- Dependabot/Renovate + `npm run verify` en CI obligatorio.

### Crítico desafía

- OTel en Bun/Elysia puede estar menos maduro que en Node clásico — riesgo de tiempo perdido.
- Hashear `coproperty_id` en logs dificulta soporte L1 cuando el cliente reporta incidente.
- Multi-tenant: un scan de vulnerabilidades en dependencias no detecta fuga lógica entre tenants.

### Decisión

| Ítem | Elección |
| --- | --- |
| Logs | Pino o equivalente JSON; `trace_id` en cabecera `X-Request-Id` |
| Métricas | Prometheus formato en `/metrics` protegido (red interna) |
| Trazas | OTel **staging primero**; producción cuando overhead <5% p95 |
| Soporte | Logs internos con `coproperty_id` completo en sistema restringido (no en agregadores públicos) |
| Seguridad tenant | Tests de fuga + RLS (rodada 1) como control primario |
| Alertas | SLO: p95 API <800 ms, error rate <1% en rutas críticas portería/PQRS |

---

## Rodada 8 — Síntesis y roadmap técnico 90 días

### CTO propone

Consolidar decisiones 1–7 en tres olas alineadas al valor de mercado (portería → PQRS → comunicaciones/reservas).

```mermaid
gantt
  title Roadmap técnico 90 días (GestiaPH)
  dateFormat YYYY-MM-DD
  section E0 Fundación
  ADR-001 Auth + RLS + Drizzle migrations     :e0a, 2026-12-08, 21d
  Elysia modular shell + contracts Zod         :e0b, 2026-12-08, 14d
  CI verify + test fuga tenant                 :e0c, 2026-12-15, 7d
  section E1 Portería y PQRS
  SPA Vite React es-CO                         :e1a, 2026-12-29, 28d
  MQTT cloud topics + API orquestación         :e1b, 2027-01-05, 21d
  Outbox + eventos PQRS/portería               :e1c, 2027-01-12, 14d
  section E2 Endurecimiento
  Redis Streams worker (opcional)              :e2a, 2027-02-02, 14d
  OTel staging + /metrics                      :e2b, 2027-02-09, 14d
  PWA portería + spike Capacitor               :e2c, 2027-02-16, 14d
```

**Entregables día 90 (mínimo):**

1. Login multi-copropiedad, RLS activo, módulos `porteria` y `pqrs` en monolito.
2. SPA con flujos es-CO: registro visitante, radicado PQRS con plazo visible.
3. MQTT comando apertura en entorno demo + PWA portería usable en tablet.
4. Observabilidad básica (logs JSON, health extendido, métricas internas).
5. Sin microservicios, sin app store, sin cartera/Apple Pay en este horizonte.

### Crítico desafía

- 90 días con equipo pequeño sobrestima paralelismo (SPA + MQTT + RLS + outbox a la vez).
- Falta ADR explícito para pasarela de pagos y facturación electrónica CO — deuda invisible para mes 4.
- Sin staging dedicado, OTel y MQTT se prueban en producción temprana.

### Decisión

| Ítem | Elección |
| --- | --- |
| Roadmap | Aprobar olas E0→E1→E2 según diagrama; **secuencia:** auth/RLS antes de MQTT en prod |
| Scope día 90 | Portería + PQRS + PWA; **excluido:** cartera, asambleas, edge MQTT masivo |
| Spikes acordados (sin prod) | (1) Capacitor wrap PWA 2d; (2) Redis Streams consumer 3d; (3) script fuga tenant en CI permanente |
| Infra | Ambiente **staging** en Compose clonado antes del día 45 |
| Deuda documentada | ADR pendiente: facturación electrónica + PSP Colombia (mes 4) |
| Implementación código | **No iniciar** features fuera de spikes hasta cierre formal del programa CEO (este documento + ADR-001 en brain) |

---

## Registro de conformidad (CTO)

| Rodada | Tema | Estado |
| --- | --- | --- |
| 1 | E0 auth + RLS (ADR-001) | Decidido |
| 2 | Monólito modular | Decidido |
| 3 | Event bus híbrido | Decidido |
| 4 | MQTT cloud-first + edge opt-in | Decidido |
| 5 | SPA Vite React | Decidido |
| 6 | PWA first; nativo/pagos después | Decidido |
| 7 | OTel staging + seguridad tenant | Decidido |
| 8 | Roadmap 90d + spikes | Decidido |

**Nota:** ADR-001 y blueprint están en `docs/architecture/`; OpenKnowledge (`brain/`) es copia opcional para pesquisa. Implementación E0 permanece **bloqueada** por mandato CEO hasta checklist en [ceo-orquestracao.md](../ceo-orquestracao.md).

---

---
title: Debates técnicos — CTO GestiaPH (rodadas 1–8)
status: draft
locale_debate: es-CO
locale_engineering: en
last_updated: 2026-12-07
references:
  - docs/programa/ceo-orquestracao.md
  - docs/architecture/overview.md
  - docs/architecture/blueprint-desenvolvimento.md
  - docs/architecture/adr/ADR-001-multi-tenant-rls.md
  - docs/engineering/stack-catalog.md
  - docs/product/mercado-inicial-colombia.md
---

# Debates simulados — CTO vs Crítico de arquitectura

> **Mandato CEO:** nenhuma implementação em `apps/` ou migrations até gate em [ceo-orquestracao.md](../ceo-orquestracao.md). Este documento é decisão, não entrega de código.

**Contexto:** SaaS multi-tenant para copropiedades (Colombia). Stack objetivo: Bun + Elysia (`apps/api`), SPA (`apps/web`), PostgreSQL, Redis, Mosquitto. Identificadores de dominio en inglés; copy de UI en **es-CO** (ej. *Portería*, *copropiedad*, *cuota de administración*).

**Formato por rodada:** propuesta CTO → desafío del Crítico (3 puntos) → decisión registrada.

---

## Rodada 1 — E0: autenticación + RLS (ADR-001)

### CTO propone

- **ADR-001:** Better Auth en la API (Elysia), sesiones HTTP-only + refresh rotativo; organización = `coproperty_id` (tenant).
- Modelo de membresía: usuario global; roles por copropiedad (`admin_ph`, `porteria`, `copropietario`, `residente`).
- **PostgreSQL RLS** en tablas de dominio: política `USING (coproperty_id = current_setting('app.coproperty_id')::uuid)` establecida por transacción vía `SET LOCAL` en middleware Drizzle.
- La API nunca confía solo en filtros ORM; RLS es segunda barrera ante bugs o queries crudas.
- Migraciones Drizzle; seeds mínimos para un conjunto demo en `docker compose`.

Ejemplo de mensaje UI (es-CO): *«No tienes permiso para ver esta copropiedad. Solicita acceso al administrador.»*

### Crítico desafía

- Better Auth + multi-tenant por organización puede quedar corto si un **administrador externo** gestiona N copropiedades en una sola sesión sin cambiar de contexto explícito.
- RLS con `SET LOCAL` por request falla silenciosamente si un job en background olvida el `SET` o usa pool sin aislamiento por conexión.
- Duplicar control (middleware + RLS) aumenta latencia de revisión y riesgo de políticas divergentes entre tablas nuevas.

### Decisión

| Ítem | Elección |
| --- | --- |
| Auth | **Better Auth** (stack-catalog) integrado en Elysia; [ADR-001 versionado](../../architecture/adr/ADR-001-multi-tenant-rls.md) + espelho opcional en `brain/` |
| Tenant context | Header obligatorio `X-Coproperty-Id` + validación de membresía antes de `SET LOCAL` |
| RLS | **Activado en E0** en tablas con `coproperty_id`; excepciones solo `auth` / catálogos globales |
| Switch de copropiedad | Endpoint `POST /v1/session/active-coproperty` con auditoría; UI: selector «Copropiedad activa» |
| Jobs async | Conexión dedicada con `SET` explícito o rol de servicio por tenant — prohibido pool genérico sin contexto |

**Spike E0:** prueba de fuga cross-tenant con dos usuarios y dos `coproperty_id` en CI (test de integración).

---

## Rodada 2 — Monólito modular vs microservicios

### CTO propone

- **Monólito modular** en `apps/api`: módulos por bounded context (`porteria`, `pqrs`, `comunicaciones`, `reservas`, `cartera` futuro).
- Límites físicos: carpetas `src/modules/<name>/` con `routes`, `service`, `repository`, `events` — sin imports cruzados de implementación (solo contratos públicos).
- Un despliegue en Compose/K8s futuro; escala horizontal replicando el mismo contenedor API.
- Microservicios solo cuando un módulo tenga SLA, equipo o escala **demostrada** incompatible con el monolito (umbral: >30% CPU sostenido de un solo módulo o ciclo de release independiente contractual).

### Crítico desafía

- El monolito suele mezclar módulos bajo presión de fecha (*portería* + MQTT + PQRS en el mismo sprint).
- Sin red de servicios, un bug en MQTT puede tumbar PQRS en el mismo proceso Bun.
- Inversores y RFPs a veces piden «arquitectura de microservicios» aunque el equipo sea <10 devs.

### Decisión

| Ítem | Elección |
| --- | --- |
| Estilo | **Monólito modular** hasta post-PMF en Colombia |
| Aislamiento de fallos | Timeouts estrictos en clientes MQTT/Redis; circuit breaker en integraciones externas |
| Contratos | OpenAPI por módulo (`/v1/porteria/*`, `/v1/pqrs/*`) preparado para extraer después |
| Revisión | Graphify + regla de lint de imports entre módulos (no depender de `../../` fuera del módulo) |

---

## Rodada 3 — Event bus: Redis vs in-process

### CTO propone

- **Híbrido pragmático:** dominio publica eventos tipados (`VisitorCheckedIn`, `PqrsRadicado`) vía interfaz `EventBus`.
- **Fase 1–2 (90 días):** implementación **in-process** async (cola en memoria con backpressure) para reacciones síncronas livianas (notificaciones, auditoría).
- **Fase 2+:** misma interfaz, backend **Redis Streams** (`XADD` / consumer groups) para workers separados y reintentos — Redis ya está en Compose.
- Evitar Kafka/RabbitMQ hasta volumen >50k eventos/día o requisito multi-región.

### Crítico desafía

- In-process pierde eventos si el proceso API muere antes de persistir efectos secundarios.
- Redis Streams sin idempotencia genera correos/WhatsApp duplicados en reintentos.
- Dos implementaciones del bus aumentan superficie de bugs si no hay tests de contrato compartidos.

### Decisión

| Ítem | Elección |
| --- | --- |
| Contrato | Paquete interno `packages/events` con tipos Zod por evento |
| E0–E1 | In-process + **outbox table** en PostgreSQL para side effects críticos (PQRS plazos, auditoría Ley 675) |
| E2 (día 60+) | Redis Streams consumer en el mismo repo (`apps/worker` opcional) leyendo outbox o stream |
| Idempotencia | `event_id` UUID + unique constraint en tabla `processed_events` |

---

## Rodada 4 — MQTT edge vs cloud-only (acceso / portería)

### CTO propone

- **Modelo híbrido:** broker Mosquitto en stack cloud por copropiedad lógica (topics namespaced); **edge opcional** en conjuntos con red inestable o requisito de apertura local <500 ms.
- Topics: `gestiaph/{coproperty_id}/porteria/{gate_id}/cmd|evt` — ACL por certificado o usuario MQTT por conjunto.
- API como orquestador: visitante con QR validado en cloud publica comando MQTT; portería confirma en UI es-CO.
- Cloud-only viable para MVP si el hardware soporta solo HTTP webhook hacia la API (sin MQTT local).

### Crítico desafía

- Edge duplica operaciones: parches Mosquitto, certificados y backups en cientos de conjuntos.
- Cloud-only con internet caído deja portería sin abrir puerta — riesgo reputacional alto en Bogotá/mediana ciudad.
- ACL MQTT mal configurada expone todos los conjuntos si un dispositivo es clonado.

### Decisión

| Ítem | Elección |
| --- | --- |
| MVP Colombia | **Cloud broker** (Mosquitto gestionado) + cola offline en tablet portería (PWA, ver rodada 6) |
| Edge | Opt-in **fase 2:** gateway ARM + Mosquitto local que sincroniza con cloud cuando hay enlace |
| Seguridad | mTLS por `coproperty_id`; rotación de credenciales vía API; sin topics wildcard globales en producción |
| Prioridad producto | Alinear con módulo 1 [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md): portería antes que asambleas |

---

## Rodada 5 — Stack frontend SPA

### CTO propone

- Evolucionar `apps/web` de estático nginx a **SPA** con **Vite + TypeScript + React** (última estable verificada en stack-catalog al implementar).
- UI: componentes accesibles (WCAG 2.2 AA objetivo); design tokens alineados a [marca-gestiaph.md](../../product/marca-gestiaph.md).
- Data: TanStack Query contra API REST `/v1`; validación de formularios con Zod compartido vía `packages/contracts` cuando exista.
- i18n: un locale **es-CO** en E0; estructura preparada para `es-*` LATAM sin reescribir keys.
- Auth: cookies de sesión Better Auth; sin tokens en `localStorage`.

Ejemplo UI: botón *«Registrar visitante»* en pantalla Portería.

### Crítico desafía

- Añadir React aumenta bundle y tiempo de build respecto al placeholder estático actual.
- Sin SSR, SEO del marketing landing sufre si todo vive en la misma SPA.
- Compartir Zod API↔front exige disciplina de versión en monorepo npm workspaces.

### Decisión

| Ítem | Elección |
| --- | --- |
| Framework | **Vite + React + TypeScript** para portal autenticado |
| Marketing | Mantener landing estática o subruta prerender hasta decisión de CMS |
| Estado servidor | TanStack Query; mutaciones optimistas solo donde UX lo exija (reservas) |
| Paquetes | Monorepo npm; `packages/contracts` con schemas Zod exportados |
| Entrega | Build → artefacto nginx (imagen actual en Compose) |

---

## Rodada 6 — Mobile: PWA vs nativo (Apple Pay / Google Pay)

### CTO propone

- **PWA instalable** como canal móvil E0–E1: copropietarios y portería (cámara QR, notificaciones web donde el SO lo permita).
- **Pagos de cuota (cartera fase posterior):** checkout **web** con pasarela colombiana (ej. integración futura tipo Wompi/PSE) — no depender de Apple Pay/Google Pay en día 1.
- Apps nativas solo si métricas muestran >40% usuarios recurrentes en móvil **y** rechazo PWA en portería (cámara/Bluetooth).
- Apple Pay / Google Pay como **fast-follow** vía Web Payments API donde aplique + capa nativa mínima si la tienda exige binary para NFC.

### Crítico desafía

- Portería en iOS tiene historial de límites en push web y background MQTT.
- Administradores comparan con apps de competencia 100% nativas en App Store.
- Cartera sin wallet nativo percibe «menos profesional» frente a Propi/PH Fácil.

### Decisión

| Ítem | Elección |
| --- | --- |
| Canal día 90 | **PWA** responsive + instalación; módulos portería y PQRS mobile-first |
| Nativo | Backlog post-90d; spike de **Capacitor** envolviendo el mismo build Vite antes de Kotlin/Swift puro |
| Pagos | Diseño API de pagos agnóstico (`payment_provider`); UI es-CO *«Pagar cuota»* sin hardcode de un solo PSP |
| Tiendas | No bloquear lanzamiento Colombia por revisión App Store |

---

## Rodada 7 — Observabilidad y seguridad

### CTO propone

- **Logs estructurados JSON** (nivel, `trace_id`, `coproperty_id` hasheado en logs públicos, `user_id` interno).
- **Métricas:** RED por ruta (`rate`, `errors`, `duration`); health `/health` ya existente; ampliar con checks DB/Redis/MQTT.
- **Trazas:** OpenTelemetry SDK en API; exporter OTLP a collector (Jaeger/Tempo en staging).
- **Seguridad:** OWASP API Top 10; rate limit en nginx + API; secrets solo en vault/CI — no `.env` plano en prod ([overview](../../architecture/overview.md)).
- **Compliance CO:** cifrado TLS extremo a extremo; PQRS y datos personales con retención documentada; pentest externo antes de escala comercial.
- Dependabot/Renovate + `npm run verify` en CI obligatorio.

### Crítico desafía

- OTel en Bun/Elysia puede estar menos maduro que en Node clásico — riesgo de tiempo perdido.
- Hashear `coproperty_id` en logs dificulta soporte L1 cuando el cliente reporta incidente.
- Multi-tenant: un scan de vulnerabilidades en dependencias no detecta fuga lógica entre tenants.

### Decisión

| Ítem | Elección |
| --- | --- |
| Logs | Pino o equivalente JSON; `trace_id` en cabecera `X-Request-Id` |
| Métricas | Prometheus formato en `/metrics` protegido (red interna) |
| Trazas | OTel **staging primero**; producción cuando overhead <5% p95 |
| Soporte | Logs internos con `coproperty_id` completo en sistema restringido (no en agregadores públicos) |
| Seguridad tenant | Tests de fuga + RLS (rodada 1) como control primario |
| Alertas | SLO: p95 API <800 ms, error rate <1% en rutas críticas portería/PQRS |

---

## Rodada 8 — Síntesis y roadmap técnico 90 días

### CTO propone

Consolidar decisiones 1–7 en tres olas alineadas al valor de mercado (portería → PQRS → comunicaciones/reservas).

```mermaid
gantt
  title Roadmap técnico 90 días (GestiaPH)
  dateFormat YYYY-MM-DD
  section E0 Fundación
  ADR-001 Auth + RLS + Drizzle migrations     :e0a, 2026-12-08, 21d
  Elysia modular shell + contracts Zod         :e0b, 2026-12-08, 14d
  CI verify + test fuga tenant                 :e0c, 2026-12-15, 7d
  section E1 Portería y PQRS
  SPA Vite React es-CO                         :e1a, 2026-12-29, 28d
  MQTT cloud topics + API orquestación         :e1b, 2027-01-05, 21d
  Outbox + eventos PQRS/portería               :e1c, 2027-01-12, 14d
  section E2 Endurecimiento
  Redis Streams worker (opcional)              :e2a, 2027-02-02, 14d
  OTel staging + /metrics                      :e2b, 2027-02-09, 14d
  PWA portería + spike Capacitor               :e2c, 2027-02-16, 14d
```

**Entregables día 90 (mínimo):**

1. Login multi-copropiedad, RLS activo, módulos `porteria` y `pqrs` en monolito.
2. SPA con flujos es-CO: registro visitante, radicado PQRS con plazo visible.
3. MQTT comando apertura en entorno demo + PWA portería usable en tablet.
4. Observabilidad básica (logs JSON, health extendido, métricas internas).
5. Sin microservicios, sin app store, sin cartera/Apple Pay en este horizonte.

### Crítico desafía

- 90 días con equipo pequeño sobrestima paralelismo (SPA + MQTT + RLS + outbox a la vez).
- Falta ADR explícito para pasarela de pagos y facturación electrónica CO — deuda invisible para mes 4.
- Sin staging dedicado, OTel y MQTT se prueban en producción temprana.

### Decisión

| Ítem | Elección |
| --- | --- |
| Roadmap | Aprobar olas E0→E1→E2 según diagrama; **secuencia:** auth/RLS antes de MQTT en prod |
| Scope día 90 | Portería + PQRS + PWA; **excluido:** cartera, asambleas, edge MQTT masivo |
| Spikes acordados (sin prod) | (1) Capacitor wrap PWA 2d; (2) Redis Streams consumer 3d; (3) script fuga tenant en CI permanente |
| Infra | Ambiente **staging** en Compose clonado antes del día 45 |
| Deuda documentada | ADR pendiente: facturación electrónica + PSP Colombia (mes 4) |
| Implementación código | **No iniciar** features fuera de spikes hasta cierre formal del programa CEO (este documento + ADR-001 en brain) |

---

## Registro de conformidad (CTO)

| Rodada | Tema | Estado |
| --- | --- | --- |
| 1 | E0 auth + RLS (ADR-001) | Decidido |
| 2 | Monólito modular | Decidido |
| 3 | Event bus híbrido | Decidido |
| 4 | MQTT cloud-first + edge opt-in | Decidido |
| 5 | SPA Vite React | Decidido |
| 6 | PWA first; nativo/pagos después | Decidido |
| 7 | OTel staging + seguridad tenant | Decidido |
| 8 | Roadmap 90d + spikes | Decidido |

**Nota:** ADR-001 y blueprint están en `docs/architecture/`; OpenKnowledge (`brain/`) es copia opcional para pesquisa. Implementación E0 permanece **bloqueada** por mandato CEO hasta checklist en [ceo-orquestracao.md](../ceo-orquestracao.md).