# apps/api (@gestiaph/api): spec técnica
Status: `parcial`. Auth Better Auth, guard de tenant y rutas de dominio existen. Tablas con RLS: tenant/auth (`coproperties`, `memberships`, `management_companies`), M1 (`unit`, `person`, `unit_membership`, `coefficient_version`, `coefficient_value`, `coproperty_management`), `platform_role_grant` y `event_store`. Los demás módulos de dominio son fixture en memoria (sin tablas). Ninguna capacidad de módulo está en `real`.

Gates:
- G-TENANT: abierto (decisión del dueño, `docs/programa/decisoes-do-dono-2026-12-09.md`). Bloquea merge/GA. RLS de dominio pendiente; test de fuga corre en CI sólo con `TEST_DATABASE_URL` (`apps/api/src/tenant/tenant-rls.test.ts`, `.github/workflows/ci.yml`).
- G-OPENBOT-PLUGIN: abierto. Bloquea GA de la integración OpenBot. OAuth/PAT no funcional (ver Estado real).
- G-AGENT-OS: abierto. Bloquea GA de M42. Sin colas, jobs ni `AiRun`.
- G-LEGAL-PQRS: en progreso / abierto (las dos tablas divergen). Bloquea GA E2 de M5. Afecta `POST /v1/pqrs`.
- G-SAC-TIER: en progreso. Bloquea GA de M33. Afecta `GET /v1/sac/tickets` (fixture).
- G-DPA-BIO: abierto. Afecta visitantes M3 (`GET /v1/porteria/visitors`).
- G-COUNCIL-SHELL: doc cumplido. Bloquea GA UI `/consejo`. Sin evidencia de implementación productiva.
- G-OBS-DASHBOARD: abierto. Afecta M37 (no implementado).
- G-COMPLIANCE-AUDIT: en progreso. Afecta M34 (audit log no implementado).
- G-STAGING: abierto. Bloquea prod (ver `infra-ci-deploy.md`).
- Fuente de estado: `docs/programa/critico-consolidado.md` (tabla "actualizada 2026-12-09"). Las demás tablas del mismo archivo tienen estados distintos; no se usan como prueba.

Fuentes:
- [catálogo de módulos](../archive/2026-12/programa/catalogo-modulos.md) (Tabla maestra M1–M39; extensiones M40+)
- [gates](../archive/2026-12/programa/critico-consolidado.md)
- [ADR-001 multi-tenant RLS](../architecture/adr/ADR-001-multi-tenant-rls.md) (referencia)
- [personas y RBAC del consejo](../product/personas-consejo-roles-rbac.md) (referencia para `roles.ts`)

## Escopo
Entra: servidor Elysia en `apps/api/src/app.ts`, autenticación (`src/auth/`), contexto de tenant (`src/tenant/`), acceso a datos (`src/db/`), pagos Wompi (`src/payments/`, `src/wompi/`), MCP y metadatos de agentes (`src/integrations/agents/`), integración OpenBot (`src/integrations/openbot/`) y handlers de módulos (`src/modules/*`).

No entra: frontend (`apps/web`), sitio público (`apps/marketing`), esquema de datos detallado (ver `data-model.md`), CI/CD (ver `infra-ci-deploy.md`).

Público: según la columna "Superficie" del catálogo, las rutas de API sirven a Web admin, Web consejo (shell DB-D), Portería (Campo) y agentes. El código no tiene códigos de público `P-XXX`.

## Atores e permissões
Roles definidos en `apps/api/src/auth/roles.ts:6-47`: `platform_operator`, `director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`.

RBAC real (verificado en handlers, `if (!ctxOrErr.roles.some((r) => allowed.includes(r)))`):
- Obligations (`operations/handlers.ts:30`): council, fiscal o admin_ph (`:37-39`).
- PQRS GET (`:46`): admin_ph, staff, residente, copropietario, presidente_consejo, consejero. PQRS POST (`:65`): admin_ph, residente, copropietario.
- Common areas GET (`:110`): admin_ph, residente, copropietario, porteria, staff.
- Reservations GET (`:130`) / POST (`:149`): GET admin_ph, residente, copropietario, porteria; POST admin_ph, residente, copropietario.
- Workforce tasks GET (`:216`): admin_ph, staff, porteria. PATCH (`:230`): admin_ph o staff (`:237`).
- Security incidents GET (`:280`): admin_ph, porteria, staff, presidente, consejero. POST (`:300`): admin_ph, porteria, staff.
- SAC tickets (`:355`): admin_ph, director, staff. Visitors (`:369`) y parcels (`:382`): porteria o admin_ph.
- Council dashboard (`council/handlers.ts:19-50`): council, fiscal o admin_ph.
- Governance: approvals y rendicion (`governance/handlers.ts:13`, `:54`): council, admin_ph o revisor_fiscal. Vote (`:29`): sólo council shell.
- Finance month-close (`finance/handlers.ts:11`): council, fiscal, admin_ph, director o accountant.

Planejado y no implementado: RBAC por copropiedad persistido en DB (la tabla `memberships` existe pero el RBAC de dominio usa fixtures); autorización de agentes por token (ver Estado real).

## Capacidades (numeradas, testables)
1. `GET /health` responde `{status:"ok", service:"gestiaph-api", version}` (`apps/api/src/health.ts:1-7`).
2. Autenticación por email/contraseña vía Better Auth montada en `/api/auth/*` (`app.ts:177`; `auth/auth.ts:7-33`). Sesión 7 días, `requireEmailVerification:true` (`auth/auth.ts:16`), `revokeSessionsOnPasswordReset:true` (`auth/auth.ts:18`). Diseño en [ADR-025](../architecture/adr/ADR-025-better-auth-ponta-a-ponta.md).
3. Macro `auth` devuelve 401 sin sesión (`auth/session.ts:4-12`); `GET /v1/me` la usa (`app.ts:178`).
4. Contexto de tenant: en dev, `X-Dev-User-Id` + `X-Coproperty-Id` contra `dev-store` (`tenant/guard.ts:10-59`, `tenant/auth-dev.ts:3-21`); en prod, sesión Better Auth + `withUserContext` sobre `memberships`.
5. Errores de tenant con códigos fijos: `missing_coproperty_id` 400, `invalid_coproperty_id` 400, `unauthenticated` 401, `forbidden_coproperty` 403, `forbidden_role` 403 (`tenant/errors.ts:1-40`).
6. Cambio de copropiedad activa (`POST /v1/session/active-coproperty`, `tenant/routes.ts:98-135`) validado con `activeCopropertyBodySchema` (`packages/contracts/src/tenant.ts:3-5`). Dev: store en memoria. Producción: sesión Better Auth, comprobación de membresía (403 sin fila) y fila `coproperty.switch` en `access_audit_log` (`tenant/routes.ts:122-135`). El servidor no guarda estado activo: el cliente envía `X-Coproperty-Id`.
7. Listado de membresías (`GET /v1/session/memberships`, `tenant/routes.ts:40`). Dev: store en memoria. Producción: sesión Better Auth y sólo las membresías del usuario, leídas con `withUserContext` (`tenant/routes.ts:58`).
8. Ping de tenant con sesión RLS en prod (`GET /v1/tenant/ping`, `tenant/routes.ts:48-94`); en dev `rls_session` es null.
9. Dashboard del consejo, shell DB-D (`GET /v1/council/dashboard-summary`) — fixture.
10. Aprobaciones: lista (`GET /v1/governance/approvals`) y voto (`POST /v1/governance/approvals/:id/vote`, 404 `approval_not_found`) — Postgres (`governance/store.ts`).
11. Rendición (`GET /v1/governance/rendicion-status`) y cierre de mes (`GET /v1/finance/month-close?period=`) — fixture.
12. Obligaciones (`GET /v1/obligations`) — fixture.
13. PQRS: `GET /v1/pqrs`, `POST /v1/pqrs` (400 `invalid_subject` si asunto < 3; 201). Routing a M5/M11/M21/M25/M33 en `modules/operations/routing.ts:3-39` (función pura, real). Persistencia: fixture.
14. SAC tickets (`GET /v1/sac/tickets`) — fixture.
15. Portería: visitantes (`GET /v1/porteria/visitors`) y paquetes pendientes (`GET /v1/parcels/pending`) — fixture.
16. Zonas comunes (`GET /v1/common-areas`) y reservas (`GET|POST /v1/reservations`). POST devuelve 400 `invalid_payload`, 409 de overlap/capacity/unknown_area, 201 — fixture.
17. Tareas de personal (`GET /v1/workforce/tasks`, `PATCH /v1/workforce/tasks/:id`): status válido {todo, in_progress, in_review, done, blocked} o 400 `invalid_status`; 404 `not_found` — fixture.
18. Incidentes de seguridad (`GET|POST /v1/security/incidents`): summary ≥ 5 o 400 `invalid_summary`; 201 — fixture.
19. Portal de proveedor (`GET /v1/public/vendor-bids/:token`, sin sesión): 404 `bid_not_found`; `_note: "Stub E1"` (`modules/procurement/handlers.ts:4`) — fixture/stub.
20. Pagos Wompi: merchant config (`GET /v1/payments/wompi/merchant-config`, 503 `wompi_not_configured`, 502 `wompi_merchant_error`); firma de checkout (`POST /v1/payments/wompi/checkout-signature`, 400 `invalid_input`) — real contra Wompi sandbox/production (`payments/wompi-routes.ts:22-78`).
21. Webhook Wompi (`POST /v1/webhooks/wompi`): 400 `invalid_event_shape`, 403 `invalid_checksum`; el evento válido se persiste idempotente en `wompi_webhook_events` (`checksum` único; duplicado → `duplicate: true`), luego `{received:true}`. Falta el mapeo de `transaction` a PaymentIntent y ledger (`payments/wompi-routes.ts`, `TODO(cartera)`).
22. Metadatos RFC 9728/8414, CIMD y A2A card (`/.well-known/*`, `integrations/agents/well-known.ts:5-47`, `agent-card.ts:10-66`).
23. MCP (`POST|GET /v1/agents/mcp` y alias `/v1/integrations/openbot/mcp`): `initialize` (protocolo 2025-06-18), `tools/list` (5 tools), `tools/call` (`integrations/agents/mcp-http.ts:59-140`).
24. Invocación de tools (`POST /v1/agents/tool/:toolId` y `/v1/integrations/openbot/tool/:toolId`): allowlist `OPENBOT_TOOL_IDS` → 404 `unknown_tool`; requiere tenant (`integrations/agents/handlers.ts:103-137`); 422 si falla.
25. OAuth de agentes (`/v1/agents/oauth/*` y `/v1/integrations/openbot/oauth/*`): 501 `oauth_not_configured` (`handlers.ts:139-149`).

## Modelo de dados
Tablas reales en `apps/api/src/db/schema.ts`: `management_companies`, `coproperties`, `memberships` (PK `user_id`+`coproperty_id`; `roles text[]`), `platform_role_grant`, `unit`, `person`, `unit_membership`, `coefficient_version`, `coefficient_value`, `coproperty_management`, `jurisdiction_rule` (sin RLS; sólo `GRANT SELECT`), `wompi_webhook_events` (sin RLS) y `event_store`. RLS (`pgPolicy` + `enableRLS()`) en todas excepto `jurisdiction_rule` y `wompi_webhook_events`. Tablas de auth en `db/auth-schema.ts`: `user`, `session`, `account`, `verification`.

Sin tabla: PQRS, reservas, áreas comunes, visitantes, paquetes, incidentes, tareas, obligaciones, aprobaciones, rendiciones, cierres, tickets SAC, pujas de proveedor. Transacciones Wompi: sólo se persisten los eventos crudos en `wompi_webhook_events`. Estos datos viven en `apps/api/src/modules/domain/dev-fixtures.ts` (`resetDomainFixtures`): fixture en memoria, sem tabela.

Migrations: ver `data-model.md`.

## API e contratos
Rutas registradas en `apps/api/src/app.ts` (verificadas):

| Método | Ruta | Estado |
| --- | --- | --- |
| GET | /health | real |
| GET | /v1/dev/auth-status | real (scaffold: `better_auth: "e0_2_scaffold"`, `tenant/routes.ts`) |
| GET | /v1 | real (índice) |
| GET | /v1/session/memberships | real dev y prod |
| POST | /v1/session/active-coproperty | real dev y prod |
| GET | /v1/tenant/ping | real (prod con RLS) |
| GET | /v1/council/dashboard-summary | fixture |
| GET | /v1/governance/approvals | Postgres |
| POST | /v1/governance/approvals/:id/vote | Postgres |
| GET | /v1/governance/rendicion-status | fixture |
| GET | /v1/finance/month-close | fixture |
| GET | /v1/obligations | fixture |
| GET, POST | /v1/pqrs | fixture |
| GET | /v1/sac/tickets | fixture |
| GET | /v1/porteria/visitors | fixture |
| GET | /v1/parcels/pending | fixture |
| GET | /v1/common-areas | fixture |
| GET, POST | /v1/reservations | fixture |
| GET | /v1/workforce/tasks | fixture |
| PATCH | /v1/workforce/tasks/:id | fixture |
| GET, POST | /v1/security/incidents | fixture |
| GET | /v1/public/vendor-bids/:token | stub |
| GET, POST | /v1/units; PATCH /v1/units/:id | real (tabla `unit`, RLS; M1 parcial) |
| GET, POST | /v1/persons | real (tabla `person`, RLS; M1 parcial) |
| GET | /v1/coefficients/current | real (tablas `coefficient_version`/`coefficient_value`; M1 parcial) |
| POST | /v1/coefficients/versions; POST /v1/coefficients/versions/:id/publish | real (mismas tablas; M1 parcial) |
| POST | /v1/onboarding/imports | real (tablas M1; M1 parcial) |
| GET | /v1/platform/coproperties | real (`platform_role_grant`; M2-6) |
| POST | /v1/platform/support-sessions | real (M2-6) |
| ALL | /api/auth/* | real (Better Auth) |
| GET | /v1/me | real (auth) |
| GET | /v1/payments/wompi/merchant-config | parcial (real si hay claves) |
| POST | /v1/payments/wompi/checkout-signature | real |
| POST | /v1/webhooks/wompi | parcial (persiste idempotente en `wompi_webhook_events`; mapeo a cartera pendiente) |
| GET | /.well-known/oauth-protected-resource/mcp | real |
| GET | /.well-known/oauth-authorization-server | real |
| GET | /.well-known/gestiaph-mcp-client.json | real |
| GET | /.well-known/agent-card.json | real |
| POST, GET | /v1/agents/mcp | parcial (auth débil, ver riesgos) |
| POST | /v1/agents/oauth/{authorize,token,register} | 501 |
| POST | /v1/agents/tool/:toolId | parcial (stubs) |
| POST, GET | /v1/integrations/openbot/mcp | parcial (alias) |
| POST | /v1/integrations/openbot/oauth/{authorize,token,register} | 501 |
| POST | /v1/integrations/openbot/tool/:toolId | parcial (stubs) |


No existe `POST /v1/public/contact` ni webhook de cartera: "não implementado".

Contratos en `packages/contracts/src/` (`@gestiaph/contracts/*`). Sólo `tenant.ts` lo importa la API (`tenant/routes.ts:12`). Los demás los consume `apps/web/src/api/*.ts` con `.parse()`. Ver `packages-contracts.md`.

## Integrações e eventos
- Wompi: `wompi/config.ts:1-52` (env `WOMPI_*`; `WOMPI_ENV` obligatorio, lanza error si falta o es inválido, sin default sandbox: `:39–41`); `wompi/client.ts:30` (`WompiClient.getMerchantAcceptance` real; `createTransaction` y `POST /v1/payments/intents` no existen en `apps/api/src`); `wompi/integrity.ts:4–13` (SHA256 ref+amount+currency+secret); `wompi/webhook.ts:29–58` (checksum concatenado, `verifyWompiEventChecksum`) y `:61–68` (`timingSafeEqualHex`).
- Better Auth: `auth/auth.ts:7-33`, `trustedOrigins` = BETTER_AUTH_URL + WEB_ORIGIN. Sin plugin `bearer` (grep vacío en `apps/api/src`).
- MCP/OpenBot: `integrations/openbot/tools.ts:9-79` define 5 tools: `gestiaph_list_coproperties` (real vía membresías), `gestiaph_list_pqrs_open` (stub, items []), `gestiaph_portfolio_summary` (stub, delinquent_units 0), `gestiaph_draft_pqrs_reply` (422 `not_implemented`), `gestiaph_open_portal_pin` (URL = PUBLIC_APP_URL + módulo).
- Redis, MQTT, NATS: declarados en `compose.yaml` y `.env.example`; sin lectura en `apps/api/src` (grep vacío). Planejado.
- Eventos: existe event store append-only por `coproperty_id` (`apps/api/db/migrations/0004_event_store.sql`, `apps/api/src/events/event-store.ts`, RLS). No hay bus de eventos ni outbox. "não implementado".

## Estado real no repo (evidência)
Arranque: `apps/api/src/index.ts:3-9` (PORT 3000, `0.0.0.0`); `apps/api/Dockerfile` (`oven/bun:alpine`, `bun install --frozen-lockfile --ignore-scripts --production`, `CMD ["bun","src/index.ts"]`, healthcheck `/health`).

Entorno: `apps/api/src/env.ts:8-30` (getters perezosos; requeridos `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `WEB_ORIGIN`, `PUBLIC_SITE_URL`, `PUBLIC_APP_URL`; `GESTIAPH_E0_DEV_AUTH` activa dev).

Base de datos: `src/db/client.ts:5-15` (Bun SQL, max 10); `src/db/migrate.ts:5`; `src/db/seed.ts` (requiere `SEED_DEV_PASSWORD` ≥ 12). `drizzle.config.ts` apunta a `./src/db/schema.ts` y `./db/migrations`.

Tenant y RLS: `src/tenant/rls.ts:20-46` (`withUserContext`: `set_config app.user_id` + `SET LOCAL ROLE gestiaph_app`; `withTenantContext` añade `app.coproperty_id` y `app.management_company_id`). Fail-closed sin contexto.

Módulos (estado):

| Módulo | Estado | Evidencia |
| --- | --- | --- |
| M1 Directorio y onboarding | parcial | tablas `unit`, `person`, `unit_membership`, `coefficient_*`, `coproperty_management` con RLS; rutas `/v1/units`, `/v1/persons`, `/v1/coefficients/*`, `/v1/onboarding/imports`; regla de coeficiente pendiente de asesor |
| M2 Acceso y roles | parcial | Better Auth real (`auth/auth.ts`); RBAC de dominio sobre fixtures; `/v1/platform/*` con `platform_role_grant` (M2-6) |
| M3 Portería | fixture | `operations/handlers.ts:369`; `dev-fixtures.ts` |
| M4 Paquetería | fixture | `operations/handlers.ts:382` |
| M5 PQRS | fixture | `operations/handlers.ts:46-65`; routing real `routing.ts:3-39` |
| M6 Comunicaciones | spec-only | sin código |
| M7 Reservas | fixture | `operations/handlers.ts:110-216` |
| M8 Cartera | spec-only | sólo stub de tool `openbot/tools.ts` |
| M9 Pagos en línea (Wompi) | parcial | `payments/wompi-routes.ts`; webhook persiste idempotente en `wompi_webhook_events` (checksum único); mapeo a PaymentIntent pendiente (sin código) |
| M10 Asambleas | spec-only | `contracts/governance.ts:12` sólo enum `module_ref` |
| M11 Mantenimiento | fixture | routing a M11 (`routing.ts`); tareas en `operations/handlers.ts:216-278` [INFERENCE: mapeo M11↔tareas] |
| M12 IoT/MQTT | spec-only | MQTT en compose; sin código |
| M13 Fiscal/DIAN | spec-only | sin código |
| M14 Dashboards | fixture | `council/handlers.ts:19-50` (shell DB-D) |
| M15–M20 | spec-only | sin código |
| M21 Seguridad | fixture | `operations/handlers.ts:280-353` |
| M22–M31 | spec-only | sin código (M25 sólo como destino de routing) |
| M32 Rendición | fixture | `governance/handlers.ts:54` |
| M33 SAC | fixture | `operations/handlers.ts:355` |
| M34 Compliance/auditoría | spec-only | sin audit log en schema |
| M35 Finanzas/conciliación | fixture | `finance/handlers.ts:11-49` |
| M36 Aprobaciones/firma | fixture | `governance/handlers.ts:13-40` (sin firma) |
| M37 Observabilidad | spec-only | sólo `/health` |
| M38 Google Workspace | spec-only | sin código |
| M39 Control de asistencia | spec-only | sin código |
| M40 Cliente escritorio | spec-only | sin código |
| M41 | no existe | registrado: no aparece en la Tabla maestra |
| M42 Agent OS (GAOS) | parcial | MCP real (`integrations/agents/mcp-http.ts`); sin colas, jobs ni `AiRun` |
| M43 Portal proveedor | fixture | `procurement/handlers.ts:4` (stub E1) |
| M44 Calendario obligaciones | fixture | `operations/handlers.ts:30`; web lo rotula "(M44)" |
| M45–M48 | spec-only | sin código |

Conteo: real 0; parcial 3 (M1, M2, M9); fixture 11 (M3, M4, M5, M7, M11, M14, M21, M32, M33, M35, M36); spec-only 25 (M6, M8, M10, M12, M13, M15–M20, M22–M31, M34, M37–M39). Extensiones: M40 spec-only; M42 parcial; M43 fixture; M44 fixture; M45–M48 spec-only.

Tests existentes (37 `test(`/`describe(`):
- `apps/api/src/index.test.ts`: createHealthBody.
- `integrations/agents/mcp-http.test.ts`: 5 casos (401 RFC 9728, initialize auth → 2025-06-18, tools/list).
- `modules/e2-operations-slice.test.ts`: 4 (PQRS maint→M11, overlap 409, PATCH tarea admin, incidente porteria).
- `modules/p0-p1-routes.test.ts`: 6 (council summary, vote, visitantes, PQRS residente, vendor bid, month close).
- `modules/council/council-routes.test.ts`: 4.
- `tenant/tenant-guard.test.ts`: 4.
- `tenant/tenant-rls.test.ts`: 5, con `describe.skipIf(!TEST_DATABASE_URL)` (Postgres real).
- `wompi/integrity.test.ts`: 1. `wompi/webhook.test.ts`: 1 (usa muestra de documentación; no fija un digest esperado de Wompi).
- `apps/api/test/preload.ts:4-9`: placeholders de env.

Problemas observados:
1. `tools/call` sin sesión responde 401 con `WWW-Authenticate` (`integrations/agents/mcp-http.ts:105`, `mcpUnauthorizedResponse`). No hay validación de token Bearer en el código: `isAuthorizedMcp` no existe en `apps/api/src`.
2. Auth de tools en prod: `requireTenantContext` lee sesión por cookie (`tenant/guard.ts`); Better Auth no tiene plugin `bearer` en `auth.ts`. [INFERENCE] Un PAT en `Authorization: Bearer` no autentica tools en prod.
3. `/v1/session/*` y el ping dependen de dev auth (`tenant/routes.ts:15-26`, `resolveUserIdFromRequest`); en prod devuelven 401 siempre.
4. Versiones inconsistentes: `apps/api/package.json` 0.1.0; default de `GESTIAPH_VERSION` 0.1.0 (`apps/api/src/env.ts:105`, leído por `health.ts:7`); MCP `serverInfo` 0.2.0 (`apps/api/src/integrations/agents/constants.ts`, `MCP_SERVER_VERSION`); `.release-please-manifest.json` ".": "0.3.0".
5. `GET /v1` índice (`app.ts:62-116`) anuncia rutas que son stubs sin persistir.

## Critérios de aceite para desenvolvimento
1. Sin sesión, toda ruta con macro `auth` o `requireTenantContext` responde 401 `unauthenticated` (test en `tenant-guard.test.ts`).
2. Con `GESTIAPH_E0_DEV_AUTH` no definido, `X-Dev-User-Id` no tiene efecto (`auth-dev.ts`); test nuevo.
3. `tenant-rls.test.ts` debe fallar si un usuario de CO_A lee filas de CO_B usando `withTenantContext` contra Postgres real (job `tenant-rls` de CI).
4. `POST /v1/agents/mcp` sin token válido devuelve 401 (hoy sólo valida formato). Criterio para cerrar G-OPENBOT-PLUGIN.
5. `POST /v1/webhooks/wompi` con evento válido y checksum correcto persiste un registro idempotente (hoy persiste por `checksum`); el mapeo a PaymentIntent/ledger queda pendiente (sin código).
6. Cada ruta de la tabla "API e contratos" tiene al menos un test de 401/403 y uno de 200/201 por rol de la tabla RBAC.
7. Respuestas de handlers validan contra el schema de `packages/contracts/src/` antes de devolverse (hoy sólo la web valida).
8. `GET /v1/payments/wompi/merchant-config` sin claves devuelve 503 `wompi_not_configured` (test).

## Riscos e dependências (máx 5)
1. Auth de MCP/OpenBot: presencia de Bearer sin validación; OAuth 501. Bloquea G-OPENBOT-PLUGIN y la publicación del catálogo.
2. Módulos como fixture en memoria: datos se pierden al reiniciar; `resetDomainFixtures` depende de `NODE_ENV`. Cambiar a tablas requiere migraciones (`data-model.md`).
3. RLS de dominio no existe en `schema.ts` para tablas de módulos; G-TENANT depende de ello.
4. Dev auth por header: si `GESTIAPH_E0_DEV_AUTH=1` llega a prod (compose lo activa por defecto, `compose.yaml:63`), cualquier cliente se hace pasar por un usuario.
5. Dependencia de Wompi (cuentas sandbox/prod, `WOMPI_*`) y de decisiones legales (G-LEGAL-PQRS, G-LEGAL-COBRANZA).

## Fora de escopo nesta fase
- Persistencia de módulos de dominio en tablas (sólo planeado en E1–E5).
- Colas, workers y AiRun (M42/G-AGENT-OS). Excepción: el host del job diario de integridad M43 (`apps/api/src/worker.ts`, servicio `worker` del compose, #556); no es una cola general.
- Bus de eventos, Redis, MQTT, NATS.
- Endpoint de contacto de marketing (`/v1/public/contact`): no existe.
- Firma electrónica (M36 GestiaPH Sign) y conciliación bancaria (M35).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- API-1: Quitar `GESTIAPH_E0_DEV_AUTH` de cualquier entorno no local; falla de arranque si `APP_ENV=production` y está activo. E0. G-TENANT.
- API-2: Validar bearer de MCP contra tabla de tokens o plugin Better Auth bearer; 401 real. E5. G-OPENBOT-PLUGIN.
- API-3: Implementar OAuth de agentes (authorize/token/register) reemplazando 501. E5. G-OPENBOT-PLUGIN.
- API-4: Mapear el webhook Wompi persistido (`wompi_webhook_events`) a PaymentIntent y ledger. E3. G-LEGAL-COBRANZA (cartera), G-FIN-RECON.
- API-5: Tablas de dominio M1, M5, M7, M3/M4 con RLS y tests de fuga. E1. G-TENANT, G-LEGAL-PQRS.
- API-6: Migrar handlers de operaciones desde `dev-fixtures.ts` a repositorios con `withTenantContext`. E1–E2. G-TENANT.
- API-7: Persistir PQRS con plazos configurables según matriz firmada. E2. G-LEGAL-PQRS.
- API-8: Ruta de sesión en prod para `/v1/session/memberships` y `active-coproperty` (hoy 401). E0. G-TENANT.
- API-9: Reemplazar stubs de `gestiaph_list_pqrs_open`, `gestiaph_portfolio_summary` y `gestiaph_draft_pqrs_reply`. E5. G-OPENBOT-PLUGIN, G-IA.
- API-10: Audit log append-only para acciones de consejo y votos. E4–E6. G-COMPLIANCE-AUDIT, G-COUNCIL-SHELL.
- API-11: Validación de respuestas con `packages/contracts`. E1. G-DOC-E0.
- API-12: Modelo de cola/AiRun para GAOS (M42). E5. G-AGENT-OS.
