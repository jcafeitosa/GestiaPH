# M2 Acceso y roles: especificación técnica

**Estado de evidencia:** `parcial`. Auth, roles, guard y RLS existen en el repo; la prueba de RLS depende de `TEST_DATABASE_URL`; el tenant de desarrollo es `fixture`.
**Estado de preparação:** `bloqueado` (G-STAGING definido pero sin provisionar; G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT abiertos o en progreso). Las preguntas Q-2 a Q-5 y la matriz de roles de plataforma quedaron decididas como provisorias (D-M2-1 a D-M2-5, orden del CEO 2026-12-11); la confirmación de cada una sigue con su dueño (sección 11).
**Épica:** E0 (Auth multi-tenant, RBAC por copropiedad). Catálogo: [catalogo-modulos.md](../../programa/catalogo-modulos.md) (M2, P0, E0).
**Arquitetura multi-país:** [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) (núcleo neutro, pacote de país, adaptadores).
**Fuentes de producto:** [personas-consejo-roles-rbac.md](../../product/personas-consejo-roles-rbac.md) (status accepted, module_id M2).

## 1. Escopo
**Países:** qualquer país da América Latina, exceto Brasil (fora do sistema, D-O1), via `country pack` (`country_code`); nenhum país é constante do núcleo ([multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md)). Colômbia é o primeiro pacote (`CO`).

**Entra (escopo completo; itens já implementados têm evidência em `real`):**
- Login e-mail + contraseña con Better Auth (`apps/api/src/auth/auth.ts:48-70`).
- Sesión de 7 días (`auth.ts:85`) y resolución de sesión por macro (`apps/api/src/auth/session.ts:4-12`).
- Catálogo de roles de copropiedad (`apps/api/src/auth/roles.ts:6-25`, 18 ids).
- Guard de tenant: membership por copropiedad antes de abrir transacción con RLS (`apps/api/src/tenant/guard.ts:10-47`).
- Cambio de copropiedad activa (`apps/api/src/tenant/routes.ts:122-190`).
- RLS em `management_companies`, `coproperties` y `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql`).

**Entra (backlog, sem código hoje):**
- Convites e remoção de membership com auditoría (`POST /v1/memberships/invitations`, `DELETE /v1/memberships/:user_id`; M2-5; G-COMPLIANCE-AUDIT).
- Roles L0 y `/v1/platform/*` (M2-6; G-PLATFORM-ADMIN; D-4).
- Mapa P-* → roles por `country_code` (M2-4; D-5).
- Trilha de auditoría de acceso (`access_audit_log`; `country_code` obrigatório).
- MFA/2FA, condicionado a D-2.

**Não entra:** OAuth Google (M38); login de escritorio (M40); SSO corporativo (D-7, `pendente CEO`). MFA/2FA entra somente se D-2 for aceita (seção 11).

**Público:** administradora (`admin_ph`, `director`, `accountant`), consejo, residente/copropietario, porteria/staff y operador de plataforma (`platform_operator`, sin rota).

## 2. Bloqueios

| Gate / ADR | Estado (fuente) | Impacto en M2 | Liberación |
| --- | --- | --- | --- |
| G-TENANT (RLS en dominio, test de fuga como merge blocker, prefijo tenant Redis/MQTT) | `cumplido` (CEO, 2026-12-10), ver [critico-consolidado.md:21](../../programa/critico-consolidado.md). PRs #101, #103, #104, #105, #106, #107, #108, #109 y #127 en `main`. CI verde en head `64a0dce` (API tests, Tenant RLS, MQTT cross-tenant, Contracts). Suite API en Postgres 16 como dueño no superusuario: 455 pass, 0 fail, 7 skip | Cumplido; no bloquea. Divergencia residual: el registro canónico lista como pendientes TLS y test cross-tenant en vivo de MQTT y test A a B en `event_store` | CEO (D-1, cerrada) |
| G-STAGING | `decidido` (definição, 2026-12-10; provisionamento é tarefa PLAT-7 a PLAT-10) en [critico-consolidado.md:26](../../programa/critico-consolidado.md), `:81`, `:128` | Bloquea E0 con datos reales | CTO |
| G-PLATFORM-ADMIN | `abierto` en [critico-consolidado.md:63](../../programa/critico-consolidado.md); detalle en [gates/cluster-plataforma.md](../../programa/gates/cluster-plataforma.md) | Bloquea roles L0 y `/v1/platform/*` | CEO (D-4) |
| G-COMPLIANCE-AUDIT | `en progreso` en [critico-consolidado.md:79](../../programa/critico-consolidado.md) | Bloquea trilha de auditoría de acceso | CSO + Legal |
| G-OBS-DASHBOARD | `abierto` en [gates/cluster-plataforma.md](../../programa/gates/cluster-plataforma.md). **Divergencia de registro:** el gate no aparece en [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md) (ausencia verificada 2026-12-11) | Bloquea métricas de acceso | CTO |
| ADR-001 (Better Auth + RLS) | `accepted`; implementación en E0 + CI ([ADR-001-multi-tenant-rls.md](../../architecture/adr/ADR-001-multi-tenant-rls.md)) | Marco de arquitectura | aceito |

Gates: [gates/README.md](../../programa/gates/README.md). Blueprint: [blueprint-tenant-rls.md](../../architecture/blueprint-tenant-rls.md).

## 3. Atores y permisos

Matriz de papel × acción. `✔` permitido, `✖` negado, `✔ propia` solo sobre la propia unidad/membership. Papeles de `roles.ts:6-25` (18 ids; `supervisor_seguridad` no tiene acciones en esta matriz y no accede a rutas M2, ver D-M2-6). Estado: **real** = enforcement en código; **planeado** = no existe.

| Acción | platform_operator | director | admin_ph | accountant | consejo (presidente, consejero, tesorero, secretario) | revisor_fiscal | porteria | staff | residente | copropietario |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Login y sesión propia | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Listar memberships propias (`GET /v1/session/memberships`) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ propia |
| Cambiar copropiedad activa (`POST /v1/session/active-coproperty`) | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership |
| Ping de tenant con RLS (`GET /v1/tenant/ping`) | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership |
| Dashboard consejo (`GET /v1/council/dashboard-summary`, real: `apps/api/src/modules/council/handlers.ts:21-26`) | ✖ | ✖ | ✔ | ✔ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Invitar/remover membership (planeado) | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Rutas `/v1/platform/*` (planeado, G-PLATFORM-ADMIN) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

**Decisiones CEO 2026-12-10** (revocables por Julio; registradas aquí y en el PR de RBAC):

| Acción | director | accountant | staff | platform_operator |
| --- | --- | --- | --- | --- |
| Leer unidades (`GET /v1/units`) | ✔ | ✖ | ✔ | ✖ |
| Crear/editar unidades y importar (`POST/PATCH /v1/units`, import) | ✔ | ✖ | ✖ | ✖ |
| Leer zonas comunes, reservas (`GET /v1/common-areas`, `GET /v1/reservations`) | ✔ | ✖ | ✔ | ✖ |
| Crear reservas (`POST /v1/reservations`) | ✔ | ✖ | ✖ | ✖ |
| Leer y actualizar tareas de personal (`GET /v1/workforce/tasks`, `PATCH …/:id`) | ✔ | ✖ | ✔ solo estado de las tareas asignadas a sí mismo | ✖ |
| Leer aprobaciones y rendición (`GET /v1/governance/approvals`, `rendicion-status`) | ✖ | ✔ solo lectura | ✖ | ✖ |
| Votar aprobaciones | ✖ | ✖ | ✖ | ✖ |
| Asignar tareas (`assignee_user_id`) | ✔ | ✖ | ✖ | ✖ |
| Rutas `/v1/platform/*` y `/plataforma` | ✖ | ✖ | ✖ | ✔ solo con 2FA activo (D-2) |

- **Staff y tareas:** `work_task.assignee_user_id` (migración 0030) asigna cada tarea. Staff actualiza solo las tareas con su id (`ownOnly`); una tarea ajena responde 404.
- **Operador de plataforma:** aterriza en `/plataforma`. La web lee `platform_roles` y `two_factor_enabled` de `/v1/session/memberships` (sin sonda a `/v1/platform`). Sin 2FA, `/plataforma` y el inicio redirigen a `/cuenta/seguridad`, donde se inscribe el TOTP (QR, código de verificación y códigos de respaldo) con Better Auth `twoFactor`.
- **Usuarios de desarrollo:** `dev-staff@` y `dev-accountant@` en la semilla; `DEV_USER_THETA` (staff) y `DEV_USER_IOTA` (accountant) en el almacén de desarrollo. Sin credenciales reales.

**Matriz de papeles de plataforma (D-M2-5, provisório, confirmar com CPO).** Derivada de `roles` por ruta en `apps/api/src/openapi/catalog.ts` (líneas 1084-1340) y de `apps/api/src/auth/roles.ts:7-11`. Ningún rol hereda otro (`apps/api/src/modules/platform/guard.ts:45-47`); todos exigen MFA (RN-10), comprobado después del grant: un papel sin grant recibe 403 `forbidden_role`, no `mfa_required` (`guard.ts:82-84`). `superadmin` (D-4) no existe en código ni en la constraint `platform_role_grant_role_check` (`apps/api/db/migrations/0041_platform_sales_crm.sql`) y no se crea sin decisión nueva; `platform_sales` existe en código y entra en la matriz.

| Grupo de rutas `/v1/platform/*` | operator | support | finance | compliance | sales |
| --- | --- | --- | --- | --- | --- |
| `coproperties` (listado) | ✔ | ✔ | ✖ | ✔ | ✖ |
| `finance/*`: facturas (lectura) | ✔ | ✖ | ✔ | ✔ | ✖ |
| `finance/*`: crear facturas y notas crédito, listado de coproperties | ✖ | ✖ | ✔ | ✖ | ✖ |
| `finance/mrr` | ✔ | ✖ | ✔ | ✖ | ✖ |
| `clients` (lectura) | ✔ | ✔ | ✔ | ✔ | ✖ |
| `clients/:id/suspend` y `reactivate` | ✔ | ✖ | ✖ | ✖ | ✖ |
| `POST sales/leads` | ✔ | ✖ | ✖ | ✖ | ✔ |
| `GET sales/pipeline` y `GET sales/leads/:id/proposals` | ✔ | ✖ | ✔ | ✖ | ✔ |
| `PATCH sales/leads/:id/stage`, `POST sales/leads/:id/won`, `POST sales/leads/:id/proposals`, `PATCH sales/proposals/:id/status` | ✖ | ✖ | ✖ | ✖ | ✔ |
| `POST sales/leads/:id/contact-reveal` (dato personal del lead) | ✖ | ✖ | ✖ | ✖ | ✔ |
| `onboarding/runs` (lectura) | ✔ | ✔ | ✖ | ✖ | ✖ |
| `onboarding/runs` (crear, reintentar, checklist, ready) | ✔ | ✖ | ✖ | ✖ | ✖ |
| `ops/health` | ✔ | ✔ | ✖ | ✔ | ✖ |
| `ops/incidents` | ✔ | ✔ | ✖ | ✖ | ✖ |
| `ops/flags`, `ops/jobs/retry` | ✔ | ✖ | ✖ | ✖ | ✖ |
| `compliance/support-sessions` (lectura) | ✖ | ✖ | ✖ | ✔ | ✖ |
| `POST support-sessions` | ✔ | ✔ | ✖ | ✖ | ✖ |

Regla de producto: el catálogo de OpenAPI es la fuente de verdad; esta tabla es un resumen, y un cambio de rol por ruta exige un PR que actualice ambos. Ruta nueva nace sin acceso para roles no listados (negar por defecto).

**Nota:** la matriz de consejo (council ∪ revisor_fiscal ∪ accountant ∪ admin_ph) viene de [personas-consejo-roles-rbac.md](../../product/personas-consejo-roles-rbac.md) y de `apps/api/src/modules/council/handlers.ts:21-26`. La verificación es por handler, no en el guard (`guard.ts`). Un usuario puede tener varios roles en `memberships.roles[]` (`schema.ts`).

## 4. Historias y reglas de negocio

**US-1** Como residente, quiero iniciar sesión con mi e-mail y contraseña, para acceder a mis copropiedades.
**US-2** Como administrador, quiero que un usuario solo vea las copropiedades donde tiene membership, para que no haya fuga de datos entre conjuntos.
**US-3** Como miembro del consejo, quiero cambiar la copropiedad activa, para revisar otra copropiedad sin cerrar sesión.
**US-4** Como administrador PH, quiero invitar y remover miembros con auditoría, para controlar el acceso (planeado).
**US-5** Como operador de plataforma, quiero acceder a la vista global con sesión de soporte auditada (planeado, G-PLATFORM-ADMIN).

**RN-1** Toda ruta de dominio exige sesión válida; sin sesión responde 401 `unauthenticated` (`apps/api/src/tenant/errors.ts:13-17`; `guard.ts:60`).
**RN-2** Toda ruta de dominio exige header de copropiedad; ausente responde 400 `missing_coproperty_id` (`errors.ts:2-7`; `guard.ts:18`, `:64`). Inválido: `invalid_coproperty_id` 400 (`errors.ts:8-12`; `guard.ts:19`).
**RN-3** Sin membership en la copropiedad solicitada responde 403 `forbidden_coproperty` (`errors.ts:18-23`; `guard.ts:22`, `:39`). No revela si la copropiedad existe.
**RN-4** Antes de cualquier consulta de dominio se fija el contexto RLS con `app.user_id`, `app.coproperty_id` y `app.management_company_id` (`apps/api/src/tenant/rls.ts:21-47`; ADR-001 "Tenant context").
**RN-5** Cada tabla de dominio tiene RLS con `coproperty_id` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`; `schema.ts`, `39-46`, `67-79`). Tabla nueva sin RLS es defecto de PR (ADR-001 Consecuencias).
**RN-6** Rol sin permiso por handler responde 403 `forbidden_role` (`errors.ts:139-143`; `modules/council/handlers.ts:21-26`). Un rol que no está en la lista de un handler no gana acceso por estar en `memberships`.
**RN-7** Login exige e-mail verificado: `requireEmailVerification: true` (`apps/api/src/auth/auth.ts:50`, verificado 2026-12-11). A versão anterior desta spec dizia `false`, e estava errada. Sem exceção por `country_code` e sem modo de aviso: conta sem e-mail verificado é bloqueada (D-M2-1, provisório, confirmar com CTO).
**RN-8** Retención de logs de acceso y sesión por `country_code` (pacote): [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-3). Valor padrão do produto e regra de purga em D-M2-2 (provisório, confirmar com asesor legal; não é parecer jurídico).
**RN-14** (D-M2-3, provisório, confirmar com CTO) Atributos de cookie de sessão explícitos em produção e teste que os verifica; ver seção 8 (Sessão).
**RN-15** (US-4, parcial) Convite de membership: só `admin_ph` cria; o token vale 7 dias e só o hash SHA-256 é guardado; aceite exige e-mail verificado e o mesmo e-mail do convite; `410 invitation_expired`, `409 membership_exists`; convite e aceite gravam `access_audit_log` com `country_code`. Remoção de membership (`DELETE /v1/memberships/:user_id`) segue pendente (M2-5). Testes: T-6, T-7.
**RN-16** (US-5) Sessão de suporte: só `platform_operator` e `platform_support`, com MFA, informam `coproperty_id` e motivo; a sessão e o evento `access.support_session.started.v1` gravam na mesma transação; só então o operador lê dados do tenant. Testes: T-9, T-17.
**RN-9** Mapeamento P-* → roles: decidido pelo CPO em [decisoes-cpo-2026-12-09.md](../../programa/decisoes-cpo-2026-12-09.md) (DC-1). Perfil P-* não é role; a autorização é por role em `memberships.roles[]` por copropiedad.

**RN-10** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) MFA por TOTP com códigos de backup, via plugin `two-factor` do Better Auth 1.7.30. Configurado em `apps/api/src/auth/auth.ts:94` (`twoFactor({ issuer: "GestiaPH" })`, `TWO_FACTOR_ISSUER` em `auth.ts:11`); endpoints do plugin em `/api/auth/two-factor/*` (`enable`, `verify-totp`, `verify-backup-code`, `disable`, `generate-backup-codes`, `get-totp-uri`). A ativação só vale depois de um código TOTP válido (`skipVerificationOnEnable` padrão `false`). Obligatorio para papeles de plataforma: `runAsPlatformOperator` responde 403 `mfa_required` se `user.two_factor_enabled` não for `true` (`apps/api/src/modules/platform/guard.ts:83-84`, depois da checagem do grant; erro em `apps/api/src/tenant/errors.ts:95-99`); vale também com dev auth. Opcional para papeles de tenant (sem checagem). Estado: implementado no backend; UI web pendente.
**RN-13** Recuperação de senha por e-mail: `sendResetPassword` em `apps/api/src/auth/auth.ts:53-68` usa o mesmo `EmailSender` da verificação (`sendPasswordResetEmail`, `apps/api/src/auth/email-sender.ts:20`, outbox `:32-39`, SMTP `:53-60`). Endpoints do Better Auth: `POST /api/auth/request-password-reset` (`email`, `redirectTo`), `GET /api/auth/reset-password/:token?callbackURL=` (redireciona ao web com `?token=`), `POST /api/auth/reset-password` (`newPassword`, `token`). Expiração do token: padrão da biblioteca (`resetPasswordTokenExpiresIn`, 3600 s na 1.7.30); token de uso único. O envio não é aguardado (recomendação da doc oficial contra timing attack) e a falha é registrada sem URL nem token. `revokeSessionsOnPasswordReset: true` (`auth.ts:69`) encerra as outras sessões. **Pendente:** política de recuperação (prazos, canais alternativos, conta sem acesso ao e-mail) e texto definitivo es-CO do e-mail (o texto atual é provisório e não cita prazo).
**RN-11** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) SSO em duas fatias: (1) OIDC com `generic-oauth`, instalado e não configurado; (2) SAML sob demanda, que exige `@better-auth/sso`. Esse pacote **não está instalado**, e precisa de linha no [stack-catalog](../../engineering/stack-catalog.md) antes do uso. Estado: planejado.
**RN-12** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) Papéis de plataforma: `superadmin`, `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`. Hoje só `platform_operator` existe (`apps/api/src/auth/roles.ts`, constraint `memberships_roles_check`). Incluir os novos exige migration. Atualização (verificada 2026-12-11): `platform_support`, `platform_finance`, `platform_compliance` e `platform_sales` já estão em `roles.ts:7-11` e na constraint de `0041_platform_sales_crm.sql`; `superadmin` não existe em código. A matriz por papel está na seção 3 (D-M2-5, provisório, confirmar com CPO). Estado: implementado, exceto `superadmin`.

## 5. Modelo de datos

Tablas existentes (evidencia en repo). Todas con RLS salvo auth.

| Tabla | Columnas clave | Nulo | PII | Chave de tenant | Índices / unicidad | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| `management_companies` | id, legal_name, **country_code** (text, nulo não, valor cadastrado em `country pack`), created_at | no en claves | não | `management_company_id` (propia) | PK | `apps/api/src/db/schema.ts:73` (sem `country_code` hoje; planejado) |
| `coproperties` | id, management_company_id, nombre, **country_code** (text, nulo não, regra de jurisdição: moeda, documento, fiscal, retenção), created_at | no en claves | não | `coproperty_id` (propia), FK a administradora | PK | `schema.ts:91-100` (`country_code` char(2) not null, real) |
| `memberships` | user_id, coproperty_id, roles text[] | no en claves | não (ligado a user) | `coproperty_id` (herda `country_code` de `coproperties`, sem coluna duplicada) | PK (user_id, coproperty_id) `schema.ts` | `schema.ts` |
| `user` | id, email, name | no en claves | sim (email, nombre) | global (auth) | email único (verificar) | `apps/api/src/db/auth-schema.ts` |
| `session` | id, user_id, token, expires_at, ip_address, user_agent | no en claves | sim (IP, userAgent) | global (auth) | token único | `auth-schema.ts` (IP/UA l.26-27) |
| `account` | user_id, provider, password hash | no en claves | sim (credencial, hash) | global (auth) | — | `auth-schema.ts` |
| `verification` | identifier, value, expires_at | no en claves | sim (token de verificación y de reset de contraseña) | global (auth) | — | `auth-schema.ts` |
| `two_factor` | id, user_id, secret, backup_codes, verified, failed_verification_count, locked_until | no en claves | sim (secreto TOTP y códigos, cifrados por el plugin) | global (auth) | índices `secret`, `user_id`; FK `user` cascade | `auth-schema.ts:90-104`; `0019_two_factor.sql` |

Migrations: `apps/api/db/migrations/0000_better_auth_core.sql` y `0001_tenant_rls.sql` (role `gestiaph_app` `0001:13-17`, grants `0001:18-19`); `meta/_journal.json` lista 68 migrations (2026-12-11); las dos citadas son las de base del tenant.

**Implementado (`0019`):** `user.two_factor_enabled` y tabla `two_factor` (`apps/api/db/migrations/0019_two_factor.sql`), columnas del schema del plugin (`better-auth/dist/plugins/two-factor/schema.mjs`). Tablas de auth sin grant a `gestiaph_app`.

**Implementado (`0010`, `0011`):** `membership_invitation` (copropiedad, e-mail, roles, `expires_at`, estado; solo hash del token; RLS; transiciones `pending -> accepted|expired` protegidas por trigger) y `access_audit_log` (user, copropiedad, acción, IP, timestamp; `country_code` obligatorio; append-only por grants y trigger; sin FK en `user_id`). Retención [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-3).

**Regra multi-país:** o núcleo não contém constantes de país. Campos de jurisdição (`country_code`, moeda, documento, fiscal, retenção) vêm do `country pack` ([multi-pais §4](../../architecture/multi-pais-nucleo-y-adaptadores.md)); adicionar país não altera este modelo.

## 6. API

**Existente:**

| Método | Ruta | Papel | Entrada | Respuesta | Errores | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| ALL | `/api/auth/*` | público (Better Auth) | cuerpo Better Auth | sesión | 401 | `apps/api/src/app.ts:623` |
| GET | `/v1/me` | sesión | — | `{auth: true}` | 401 `unauthenticated` | `app.ts:624` |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 | `app.ts:376`; `tenant/routes.ts:64-120`; `integrations/openbot/memberships.ts:7-26` |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` (`packages/contracts/src/tenant.ts:3-5`) | copropiedad activa | 400 `invalid_coproperty_id`, 403 `forbidden_coproperty`, 401 | `app.ts:379`; `tenant/routes.ts:122-190` |
| GET | `/v1/tenant/ping` | sesión + membership | header de copropiedad | readback RLS (`routes.ts:192-220`) | 400, 401, 403 | `app.ts:384`; `routes.ts:192-220` |
| GET | `/v1/dev/auth-status` | público en dev | — | `better_auth: "e0_2_scaffold"` (`routes.ts:232-238`) | — | `app.ts:368` |
| GET | `/v1/council/dashboard-summary` | consejo, fiscal, accountant, admin_ph | header de copropiedad | resumen | 403 `forbidden_role`, 400, 401, 403 | `app.ts:385`; `modules/council/handlers.ts:15-42` |

Todas las rutas de dominio pasan por `requireTenantContext` (`apps/api/src/tenant/guard.ts:10-47`). Ninguna escritura financiera ni de pago en este módulo; `Idempotency-Key` no aplica.

**Implementado:** `POST /v1/memberships/invitations` y `POST /v1/memberships/invitations/accept` (admin_ph; 410 `invitation_expired`; 409 `membership_exists`; identidad divergente responde 404 `invitation_not_found`, igual que un token desconocido). Sigue planeado: `DELETE /v1/memberships/:user_id`, `GET /v1/platform/*` (platform_operator, G-PLATFORM-ADMIN).

## 7. Eventos

**Existente:** `access.support_session.started.v1` (`SUPPORT_SESSION_STARTED`, `apps/api/src/modules/platform/handlers.ts:18`). Productor: `POST /v1/platform/support-sessions` (`handlers.ts:112-160`), que escribe el evento en `event_store` en la misma transacción que la sesión de soporte (ADR-024). Consumidor: auditoría de plataforma, lectura por `GET /v1/platform/compliance/support-sessions` (rol `platform_compliance`). Prueba: `modules/platform/platform.test.ts:140` (201, operador enmascarado y evento escrito) y `:86` (sin MFA no deja evento). Invitaciones y cambio de copropiedad no emiten eventos: auditan en `access_audit_log` (T-6, T-7).

**Planeado:** `membership.granted`, `membership.revoked`, `session.coproperty_switched`, `auth.login_failed`. Productor: API. Consumidor: `access_audit_log` (outbox). Payload mínimo: `user_id`, `coproperty_id`, `actor_id`, `occurred_at`, `request_id`; sin e-mail ni IP en el payload (ver NFR). Entrega: outbox (sin MQTT en este módulo).

## 8. Requisitos no funcionales

- **Núcleo reaproveitável (qualquer país LATAM, exceto Brasil (fora do sistema, D-O1)):** timestamps em UTC; apresentação na zona horaria e no locale do `country pack` (campos `timezone` e `locale`, [multi-pais §4](../../architecture/multi-pais-nucleo-y-adaptadores.md)); textos ao usuário com chave de tradução, sem texto fixo de país; retenção, autoridade de proteção de dados e regras de verificação de identidade lidas do pacote por `country_code`.
- **Específico Colômbia (pacote `CO`, `status` `ativo` ou `planejado`):** zona `America/Bogota`; locale `es-CO`; mensagem de exemplo «No tienes permiso para ver esta copropiedad. Solicita acceso al administrador.» (ADR-001); Habeas Data e retenção de logs `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-3); autoridade de proteção de dados `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Nenhum desses valores fica no código do núcleo.
- **Sessão:** duração 7 días (`auth.ts:85`); cookie com prefixo `gestiaph` (`auth.ts:110`) (nome de produto, não de país). Cookies HTTP-only e rotação de refresh (ADR-001): verificado em 2026-12-11 contra `auth.ts`, resultado em D-M2-3. Existe: `cookiePrefix` (`auth.ts:110`), `crossSubDomainCookies.enabled: false` (`auth.ts:111-113`), `disableOriginCheck: false` e `disableCSRFCheck: false` (`auth.ts:116-117`), `requireTrustedOrigin` (`auth.ts:25-32`), renovação por `updateAge` de 1 dia (`auth.ts:86`) e `cookieCache` de 5 min (`auth.ts:87-90`). **Falta** (backlog M2-11): (a) `advanced.useSecureCookies` e `advanced.defaultCookieAttributes` (`httpOnly: true`, `sameSite: "lax"`, `secure` em produção) explícitos; hoje valem os padrões da biblioteca, não verificados no repo; (b) `auth/http-flows.test.ts:70-77` já verifica `HttpOnly` e `SameSite=Lax` no `Set-Cookie` do login; falta a verificação de `Secure` em produção e o teste da configuração explícita; (c) o `updateAge` estende a expiração, mas o token da sessão não é rotacionado: a rotação de token fica fora desta fase, e `revokeSessionsOnPasswordReset` (`auth.ts:69`) cobre a troca de credencial; (d) o `cookieCache` de 5 min atrasa em até 5 min o efeito de uma revogação de sessão, limite aceito e documentado.
- **Auditoria:** trilha de acesso imutável (planejada, G-COMPLIANCE-AUDIT); cada registro com `country_code` da copropiedade.
- **Segurança:** segredos e tokens fora de logs; sem tokens em `localStorage` (blueprint, seção de web).
- **Rate limit:** no aplica mientras la API no sea pública (hoy no lo es); si se abre API pública, el límite de tasa se especifica en nueva versión de esta sección.
- **Vazamento entre tenants:** teste de fuga cross-tenant como merge blocker (G-TENANT). Estado: job de CI existe (job `Tenant RLS (Postgres)`, `.github/workflows/ci.yml:199-262`; job `API tests` em `ci.yml:52`, `TEST_DATABASE_URL` em `ci.yml:84`). O registro canônico diz que o job é exigido pela branch protection de `main` ([decisoes-autonomas.md:19](../../programa/gates/decisoes-autonomas.md)); o repo não mostra a configuração (D-M2-4).

## 9. Estado real en el repo (evidencia)

**Real:**
- Recuperação de senha e MFA (TOTP + backup codes): `apps/api/src/auth/auth.ts:53-69`, `:94`; tabela `two_factor` (`0019_two_factor.sql`); MFA obrigatório para `platform_operator` em `apps/api/src/modules/platform/guard.ts:83-84`.
- Better Auth con Drizzle/pg, email+contraseña, verificación de e-mail obligatoria (`apps/api/src/auth/auth.ts:50`) y revocación de sesiones al restablecer la contraseña (`auth.ts:69`). Diseño en [ADR-025](../../architecture/adr/ADR-025-better-auth-ponta-a-ponta.md).
- Macro de sesión: `apps/api/src/auth/session.ts:4-12`.
- Roles (18 ids): `apps/api/src/auth/roles.ts:6-25`; `COUNCIL_SHELL_ROLES` `:51-56`; `FISCAL_OVERSIGHT_ROLES` `:58-61`; `hasAnyRole` `:63-69`; `hasCouncilShellAccess` `:71-73`.
- Guard: `apps/api/src/tenant/guard.ts:10-47` (dev `:13-30`; producción `:32-47`); `resolveSessionCaller` `:52-67`.
- Errores: `apps/api/src/tenant/errors.ts:2-23` (cabecera, sesión y copropiedad), `:139-149` (`forbidden_role`, `mfa_required`).
- RLS: `apps/api/src/tenant/rls.ts:21-47`; migrations `0001_tenant_rls.sql`.
- Esquema con RLS: `apps/api/src/db/schema.ts`.
- Rutas: `apps/api/src/app.ts:368-385`, `:623-624`; `apps/api/src/tenant/routes.ts:64-238`.
- Handler consejo: `apps/api/src/modules/council/handlers.ts:15-42`.
- Seed: punto de entrada `apps/api/src/db/seed.ts:1-3`, registro en `apps/api/src/db/seed/index.ts` y un archivo por módulo en `apps/api/src/db/seed/modules/` (`memberships.ts`, `users.ts`, `tenants.ts`, `residents.ts`); exige `SEED_DEV_PASSWORD` (`apps/api/src/db/seed/context.ts:12-14`), sin credenciales en el código.

**Fixture (no es producto):**
- `apps/api/src/tenant/dev-store.ts:1-121`: IDs DEV (`:4-18`), usuarios ALPHA a KAPPA, memberships en memoria (`:20-82`), `activeSessions` (`:84`).
- Dev auth por header `x-dev-user-id` solo con `GESTIAPH_E0_DEV_AUTH === "1"` (`apps/api/src/tenant/auth-dev.ts:1-24`).

**Parcial:**
- RLS probada solo con `TEST_DATABASE_URL`: `apps/api/src/tenant/tenant-rls.test.ts:62` (`describe.skipIf(!enabled)`). Sin variable, la suite no corre.
- `apps/api/src/tenant/tenant-guard.test.ts` corre con dev auth; cubre 403 cross-tenant (`:24-37`), ping (`:39-51`), active-coproperty (`:53-77`, `:79-93`).

**Ausente:**
- 2FA/MFA no cliente web: o plugin cliente `twoFactorClient` (`better-auth/client/plugins`) não está em `apps/web`; não há telas de ativação nem de segundo fator. O backend não tem cliente de auth.
- Recuperação de senha no web: página `redirectTo` (ex. `/restablecer`) que lê `?token=` e chama `POST /api/auth/reset-password` ainda não existe.
- Convites, remoção de membership, rutas `/v1/platform/*`, roles L0.
- Skeleton: `apps/api/db/migrations/0001_tenant_rls_skeleton.sql` foi removido pelo commit `602c6c5` (M2-8 concluído).

## 10. Testes

| ID | Verifica | Liga a | Defeito plausível que falharia | Arquivo |
| --- | --- | --- | --- | --- |
| T-1 | Contexto A no lê filas de B; insert en B falla; sin contexto, cero filas | RN-4, RN-5, US-2 | Tabla sin RLS o policy mal escrita | `tenant-rls.test.ts` (skip sin `TEST_DATABASE_URL`) |
| T-2 | Header B con membership solo en A devuelve 403 sin fugar datos | RN-3, US-2 | Guard que confía en header | `tenant/tenant-guard.test.ts:24-37` |
| T-3 | Login sin e-mail verificado se rechaza | RN-7 | Cuenta falsa con membership | Config `auth/auth.ts:50`; test en `auth/auth.test.ts:101-108` (`EMAIL_NOT_VERIFIED`), con `describe.skipIf(!TEST_DATABASE_URL)` (`auth.test.ts:68`): sin base de datos no corre y no hay guard de CI que exija la variable |
| T-4 | Cada handler com dados por papel responde 403 `forbidden_role` aos papéis negados na seção 3. **Cobertos (arquivo:linha):** `GET /v1/council/dashboard-summary` negado a `residente` (`modules/council/council-routes.test.ts:86`) e `porteria` (`:99`); `director` não vota aprovação (`modules/ceo-decisions-2026-12-10.test.ts:42`); `porteria` não atualiza tarefa (`:50`); `residente` não lista tarefas (`:57`); `staff` não cria unidade (`:64`), não cria reserva (`:71`) e não atribui tarefa (`:84`); `accountant` não vota (`:92`), não atualiza tarefa (`:99`) e não escreve unidades (`:106`); `porteria` não cria nem edita unidade, `consejo` não cria pessoa nem coeficiente (`modules/directorio/read-roles.test.ts:69`, `:78`, `:93`, `:106`). **Sem teste (spec-only):** `platform_operator`, `director`, `staff` e `copropietario` no dashboard do consejo; `accountant` e `platform_operator` na leitura de `GET /v1/units`, `/v1/common-areas`, `/v1/reservations` e `/v1/workforce/tasks`; `platform_operator` na escrita dessas rotas; `accountant` em `POST /v1/reservations`; `copropietario` e `residente` na escrita de unidades. Cobertura dos faltantes: backlog M2-16 | RN-6 | Handler sem checagem de papel | Parcialmente com arquivo (lista acima); o restante é spec-only até M2-16 |
| T-5 | Sin `GESTIAPH_E0_DEV_AUTH=1`, header `x-dev-user-id` no autentica | RN-1 | Fixture activa en producción | `dev-auth.test.ts` (401 con flag ausente, `0`, `true`) |
| T-6 | Cambio de copropiedad activa exige membership y registra auditoría (`coproperty.switch`, `access_audit_log`, append-only) | US-3, RN-3 | Cambio sin membership; auditoría faltante | `tenant/invitations.test.ts` (403 sin fila de auditoría; fila con país y actor). Gap: ruta dev (`GESTIAPH_E0_DEV_AUTH=1`) no audita; web no llama `/v1/session/active-coproperty`; retención [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-3) |
| T-7 | Invitación expirada/usada/de otro e-mail/sin e-mail verificado no crea membership; creación solo `admin_ph`; token solo como hash SHA-256 | US-4, RN-7 | Invitación reusable; token en claro | `tenant/invitations.test.ts`; `tenant/contracts-parity.test.ts`. Envío de e-mail en `tenant/invitations.ts:106` (`sendInvitationEmail`); TTL 7 días provisional |
| T-8 | 2FA: activar exige TOTP válido; login con MFA activo pide segundo factor (`twoFactorRedirect`); código de respaldo vale una vez; desactivar | RN-10 (D-2) | Activación sin verificación; código de respaldo reutilizable | `auth/recovery-mfa.test.ts:142` (`MFA: enabling needs a valid TOTP, ...`) |
| T-9 | Papel de plataforma com grant e sem MFA recebe 403 `mfa_required` e a sessão de suporte não deixa evento. **Cobertos:** `platform_operator` na listagem (`modules/platform/platform.test.ts:80`) e na sessão de suporte (`:86`); `platform_finance` em toda rota `finance/*` (`modules/platform/finance-routes-http.test.ts:131`). **Sem teste (spec-only):** `platform_support`, `platform_compliance` e `platform_sales` sem MFA; cobertura em M2-13 (T-14 inclui a verificação de MFA por rota e papel, então T-9 fica como evidência do que já existe e T-14 como critério de aceite dos faltantes) | RN-10 (D-2) | Rota de plataforma sem segundo fator | Ver coberturas na coluna anterior; faltantes em M2-13 |
| T-10 | Reset de contraseña: e-mail con enlace; token válido cambia la contraseña; token reusado → 400 `INVALID_TOKEN` sin eco del token; e-mail desconocido responde igual y no envía | RN-13 | Token reutilizable; enumeración de cuentas | `auth/recovery-mfa.test.ts:102`, `:133`; `auth/email-sender.test.ts` (SMTP) |
| T-11 | Login sem e-mail verificado é bloqueado (`EMAIL_NOT_VERIFIED`), sem modo de aviso | RN-7 (D-M2-1) | Conta falsa com acesso | Existe: `auth/auth.test.ts:101-108` (mesmo teste de T-3), com `describe.skipIf(!TEST_DATABASE_URL)` (`auth.test.ts:68`); sem variável não roda e não há guard de CI que a exija |
| T-12 | `Set-Cookie` do login traz `HttpOnly` e `SameSite=Lax` | RN-14 (D-M2-3) | Cookie legível por script | Existe: `auth/http-flows.test.ts:70-77` |
| T-13 | Checks obrigatórios em `main`: `Repo + Graphify`, `API tests`, `Tenant RLS (Postgres)`, `Docker build` | RN-5 (D-M2-4) | Merge com RLS quebrado | Verificação manual: `gh api repos/jcafeitosa/GestiaPH/branches/main/protection` (M2-12) |
| T-14 | Cada rota de `/v1/platform/*` responde 403 `forbidden_role` para cada papel fora da matriz da seção 3, **por rota e por papel**, incluindo `contact-reveal` (só `platform_sales`); com grant e sem MFA, 403 `mfa_required`; sem grant, 403 `forbidden_role` | D-M2-5, RN-10 | Papel de plataforma herda acesso ou ordem grant/MFA invertida | Parcial: `modules/platform/platform-roles-db.test.ts:53-67` (finance, support e compliance negados em rotas do operador, `skipIf` sem base) e `finance-routes-http.test.ts:131`; falta a matriz completa rota por papel (M2-13) |
| T-15 | Rota de domínio sem sessão responde 401 `unauthenticated`; sem header de copropiedad, 400 `missing_coproperty_id`; header inválido, 400 `invalid_coproperty_id` | RN-1, RN-2 | Rota sem guard | `openapi/route-cross-tenant.test.ts:87`, `:118` (400 por rota); 401: `tenant/tenant-guard.test.ts:97` e `modules/platform/platform.test.ts:59` |
| T-16 | Prazos de retenção: `access_auth_log` 12 meses, `security_audit` 5 anos; registro sob `legal hold` não vence | RN-8, D-M2-2 | Purga que apaga registro retido | Prazos: `compliance/compliance.test.ts:9`, `:16`; `legal hold`: pendente (M2-14) |
| T-17 | Sessão de suporte: 201 com operador mascarado e evento escrito; sem MFA não deixa evento; `platform_support` inicia; `platform_finance` e `platform_compliance` não | RN-16, US-5 | Sessão sem auditoria | `modules/platform/platform.test.ts:86`, `:140`; `platform-roles-db.test.ts:53`, `:62` |
| T-18 | Mapa P-* para roles: cada perfil P-* resolve só os papéis do DC-1 e nenhum perfil vira papel | RN-9, D-5 | Residente e copropietario confundidos | Pendente (M2-4) |
| T-19 | SSO (RN-11): sem `@better-auth/sso` instalado e sem `generic-oauth` configurado, as rotas de SSO e OAuth genérico não respondem 200 | RN-11 | SSO ativo sem decisão | Pendente (M2-15) |
| T-20 | Com `NODE_ENV=production`, `Set-Cookie` do login traz `Secure`, `HttpOnly` e `SameSite=Lax`, e `auth.ts` declara `advanced.useSecureCookies` e `advanced.defaultCookieAttributes` | RN-14 (D-M2-3) | Cookie de sessão trafegando sem TLS | spec-only até M2-11 |

## 11. Debate y decisiones

**Debate simulado con la equipe completa.** Una línea por papel. Debate no es decisión del CEO.

| Papel | Posición | Objeción o condición |
| --- | --- | --- |
| CEO | Autoridad del programa; no decide solo. Pide que G-TENANT tenga un estado único (D-1). | Decisiones D-1, D-2, D-4 pendientes CEO. |
| CTO | Test de fuga RLS como merge blocker; nada en producción sin G-TENANT. | Dev-store no sale de dev; verificación de e-mail (D-3). |
| SD | Contexto de identidad y tenant en una sola capa (guard + RLS). | Handlers no deben repetir la lógica de membership. |
| SA | Caminho único de escrita de membership. | Invitaciones y remoción pasan por servicio único. |
| DP | Autorización centralizada, no por handler. | Matriz de rol × ruta en un solo lugar (hoy `modules/council/handlers.ts:21-26`). |
| CPO | Mapeo P-* → roles antes de E1. | Sin mapeo, residente y copropietario se confunden (Q-1). |
| CFO | Sin impacto directo; el acceso de tesorero y revisor fiscal a finanzas depende de M9/M32. | Acceso financiero debe citar el módulo dueño. |
| COO | Provisionamiento de admin_ph y contador es operación, no autoservicio. | Invitación con aprobación del admin_ph (planeado). |
| CMO | Sin impacto: el acceso no genera campaña ni dato de marketing. | — |
| CHRO | Sin impacto directo: roles porteria/staff solo se provisionan; no hay datos de RH. | — |
| CCO | Administradora consolidada depende de G-TENANT y RLS por `management_company_id`. | Reportes consolidados solo con `SECURITY DEFINER` o vistas (ADR-001). |
| CCS | Acceso al SAC según rol; sin impacto en el flujo de atención. | — |
| CSO | PII de sesión (IP, userAgent, `auth-schema.ts`); trilha de acceso; secretos fuera de logs. | C-1 y C-3 abajo. |
| Legal | Retención y consentimiento de datos (Habeas Data) sin fuente: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. | Q-3. |
| Crítico | G-TENANT, fixture confundible (`dev-store.ts`), suite RLS saltada por defecto (`tenant-rls.test.ts:62`). | C-1, C-2, C-3, C-4. |

**Decisiones (D-n):**

| ID | Decisión | Fuente | Estado |
| --- | --- | --- | --- |
| D-1 | Estado canónico de G-TENANT: `en progreso` (`critico-consolidado.md:21`) vs `abierto` (`:327`). Elegir uno. | critico-consolidado.md | `aceita` (CEO, 2026-12-10) con `en progreso`; **superada** por el registro canónico: G-TENANT = `cumplido` ([decisoes-autonomas.md:19](../../programa/gates/decisoes-autonomas.md), igual a la sección 2) |
| D-2 | Entra MFA/2FA en M2 o queda fuera. Hoy no existe; M8 lo cita como migration inexistente. | M8-cartera.md; [analise-oficial](../../engineering/analise-oficial-bun-elysia-better-auth.md) (2FA backlog pós-E1) | CEO 2026-12-10: MFA/2FA entra no M2; aceita (delegada, 2026-12-10) · **Delegada 2026-12-10:** MFA via plugin `two-factor` do Better Auth; obrigatório para papéis de plataforma, opcional para os de tenant ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-3 | Verificación de e-mail obligatoria antes de membership. Decisión del dueño: exigir. Implementado en `59e4c37` (`EMAIL_NOT_VERIFIED`); adaptador de proveedor pendiente (ADR-018). | ADR-001; backlog M2-3 | decidido (dueño); proveedor pendiente CTO |
| D-4 | Roles de plataforma: `superadmin` (docs) vs `platform_operator` (`roles.ts:7`) vs `platform_support/finance/compliance` (`dashboard-plataforma-saas.md:40-46`). | [mapa-dashboards-completo.md:42](../../programa/mapa-dashboards-completo.md), [dashboards-personas.md:26](../../programa/dashboards-personas.md) | CEO 2026-12-10: `superadmin` mais `platform_support`, `platform_finance` e `platform_compliance`; aceita (delegada, 2026-12-10); dono separou em `support`, `finance`, `compliance` (`decisoes-do-dono-2026-12-09.md:54`); matriz pendente do dono · **Delegada 2026-12-10:** matriz de cinco papéis (`superadmin`, `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`); mantém `platform_operator` ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-5 | Mapeo P-* → roles. | personas-consejo-roles-rbac.md | decidido (CPO): [DC-1](../../programa/decisoes-cpo-2026-12-09.md) |
| D-6 | Brasil (`BR`) fora do sistema (D-O1). Nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |
| D-7 | SSO corporativo (SAML/OIDC) para administradoras e consejos: não há requisito nas fontes; corte explícito deste módulo. | sem fonte nas fontes do programa [INFERÊNCIA] | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): SSO em duas fatias, OIDC primeiro e SAML depois |

**Decisões novas (ordem do CEO 2026-12-11: decidir as perguntas abertas, padrão mais conservador e reversível). Todas provisórias. Não são parecer jurídico.**

| ID | Decisão | Evidência | Estado |
| --- | --- | --- | --- |
| D-M2-1 (fecha Q-2) | Conta sem e-mail verificado é **bloqueada**, não avisada: sem sessão e sem membership. Sem exceção por país. Relaxar exige nova decisão. | `apps/api/src/auth/auth.ts:50` (`requireEmailVerification: true`); `auth.ts:73` (`autoSignInAfterVerification: false`); invitação exige e-mail verificado (T-7) | provisório, confirmar com CTO |
| D-M2-2 (fecha Q-3) | **Estado real:** `apps/api/src/compliance/retention.ts:14-15` fija `access_auth_log` en 12 meses y `security_audit` en 5 años (decisión del coordinador 2026-12-10, PA-31; pruebas `compliance/compliance.test.ts:9`, `:16`); la resolución jurídica registra el mismo 12 meses. **No existe** purga (`schema.ts:799` y `0010_m2_invitations_audit.sql:3` dicen "No purge job exists"; `retention_purge` es solo un código en `JOB_CODES`, `modules/platform/ops.ts:28`), **ni** `legal hold`, **ni** parámetro por país. **Decisión (patrón conservador):** vale el valor del código, 12 meses para registro de acceso y sesión (IP, user-agent) y 5 años para auditoría de seguridad; reemplaza el 365 días propuesto antes y no crea un segundo estándar. Regla de producto: registro ligado a incidente o reclamación se retiene hasta el cierre más la prescripción (5 o 10 años, Ley 791/2002 art. 8, [resolucoes-juridicas-retencao-2026-12-10.md:15](../../programa/resolucoes-juridicas-retencao-2026-12-10.md)). **Diferencia con el código (backlog M2-14):** (a) mover `RETENTION_MONTHS` a parámetro del `country pack`; (b) `legal hold` que impida purgar registros retenidos; (c) job de purga detrás de flag apagada, que solo se habilita con el `legal hold` y la revisión jurídica. Mientras M2-14 no exista, nada se purga. | `apps/api/src/compliance/retention.ts:14-15`; `compliance/compliance.test.ts:9,16`; `apps/api/src/db/schema.ts:799`; `apps/api/db/migrations/0010_m2_invitations_audit.sql:3`; `apps/api/src/modules/platform/ops.ts:28` | provisório, confirmar com asesor legal |
| D-M2-3 (fecha Q-4) | Atributos de cookie explícitos em produção (`httpOnly`, `sameSite: lax`, `secure`) com teste de `Set-Cookie` (já existe para `HttpOnly` e `SameSite=Lax`: `auth/http-flows.test.ts:70-77`; falta `Secure` em produção); rotação de token da sessão **fora desta fase**; `cookieCache` de 5 min aceito como limite de revogação. Detalhe na seção 8. | `apps/api/src/auth/auth.ts:84-91` (sessão), `:109-120` (cookies, CSRF, origem) | provisório, confirmar com CTO |
| D-M2-4 (fecha Q-5) | O registro canônico dá G-TENANT como `cumplido` e o job de RLS como exigido pela proteção de `main` ([decisoes-autonomas.md:19](../../programa/gates/decisoes-autonomas.md)); esta spec adota esse estado. O repo não mostra a configuração (`docs/specs/infra-ci-deploy.md:93` pede a verificação). Lista completa de checks obrigatórios, conforme `docs/ops/merge-queue.md:14`: `Repo + Graphify`, `API tests`, `Tenant RLS (Postgres)`, `Docker build` e, quando existir, `migration-queue` (o job existe em `ci.yml:489`); todos devem rodar também em `merge_group`. `Contracts tests` e `mqtt-tenant` (`ci.yml:135`, `:395`) rodam no CI mas não constam da lista de `merge-queue.md`: fora do recorte desta decisão. O nome do job é `Tenant RLS (Postgres)` (`ci.yml:199-200`), não `tenant-rls`. Evidência pendente: saída de `gh api repos/jcafeitosa/GestiaPH/branches/main/protection`, a cargo do admin do repo. | `.github/workflows/ci.yml:52,199-200,489`; `docs/ops/merge-queue.md:14`; `docs/programa/gates/decisoes-autonomas.md:19` | provisório, confirmar com CTO (evidência de proteção pelo admin do repo) |
| D-M2-5 (fecha a matriz de D-4) | Matriz de papéis de plataforma da seção 3, derivada do catálogo de rotas; negar por padrão; `superadmin` não é criado; `platform_sales` entra. | `apps/api/src/openapi/catalog.ts:1084-1340`; `apps/api/src/auth/roles.ts:7-11`; `apps/api/db/migrations/0041_platform_sales_crm.sql`; `apps/api/src/modules/platform/guard.ts:45-47` | provisório, confirmar com CPO (e com o CEO sobre `superadmin`) |
| D-M2-6 (papel sem rota M2) | `supervisor_seguridad` (`roles.ts:21`) existe entre os 18 papéis e não tem ação própria na matriz da seção 3: não acessa rota do M2; o acesso dele vem das rotas dos módulos donos (M21). Negar por padrão neste módulo. | `apps/api/src/auth/roles.ts:21` | provisório, confirmar com CPO |

**Objeciones del Crítico (C-n):**

| ID | Objeción | Estado |
| --- | --- | --- |
| C-1 | Fixture `dev-store.ts` puede confundirse con datos reales si `GESTIAPH_E0_DEV_AUTH` se activa fuera de dev. | abierto (T-5) |
| C-2 | M8 citava `0002_two_factor.sql` que não existe no repo. | resolvido (M8 corrigido) |
| C-3 | Suite RLS salta sin `TEST_DATABASE_URL` (`tenant-rls.test.ts:62`); la protección depende de CI. | abierto (M2-1) |
| C-4 | Handlers sin test 403 por rol además de consejo. | cerrado (T-4) |

## 12. Preguntas abiertas

| ID | Pregunta | Dueño | Plazo |
| --- | --- | --- | --- |
| Q-1 | ¿Cuál es la tabla P-* → role oficial? | CPO | antes de E1; resolvido (CPO): [DC-1](../../programa/decisoes-cpo-2026-12-09.md) |
| Q-2 | ¿Qué pasa con cuentas sin e-mail verificado: bloqueo o aviso? Resuelto por D-M2-1: bloqueo. | CTO | provisório, confirmar com CTO antes de E1 |
| Q-3 | Retención de logs de acceso y sesión; base legal de la trilha. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]; padrón de 365 días y purga desligada en D-M2-2. | asesor legal | provisório, confirmar com asesor legal antes de E1 |
| Q-4 | ¿Cookies HTTP-only y refresh rotativo (ADR-001) están implementados? Resuelto por D-M2-3: atributos explícitos y test pendientes (M2-11); rotación de token fuera de fase. | CTO | provisório, confirmar com CTO antes de staging |
| Q-5 | ¿El job `Tenant RLS (Postgres)` de CI es merge blocker en branch protection? Resuelto por D-M2-4: el registro canónico lo da como exigido; falta la evidencia de `gh api .../branches/main/protection` (M2-12). | CTO | provisório, confirmar com CTO antes de producción |

## 13. Riesgos y dependencias (máx. 5)

1. **G-TENANT inconsistente entre docs:** fuga cross-tenant si hay endpoint sin RLS (ADR-001).
2. **Fixture dev confundible con producto:** `dev-store.ts` y `x-dev-user-id` (C-1).
3. **E-mail no verificado:** **fechado** (verificado 2026-12-10: `requireEmailVerification: true` em `auth.ts:50`). Mantido aqui como registro do risco.
4. **Mapeo P-* y roles L0 sin código:** acceso mal asignado en E1 (D-4, D-5).
5. **Divergencia entre docs:** estado de G-TENANT y migrations citadas en otros docs (C-2, D-1).

## 14. Fuera de alcance

- Brasil (`BR`) fora do sistema (D-O1): nenhum módulo, dado, rota ou campo brasileiro entra no sistema. Dono: CEO. Estado: `aceita` (D-6).

## 15. Backlog (IDs `M2-<n>`)

| ID | Épica | Entrega | Dependencia de gate | Estado |
| --- | --- | --- | --- | --- |
| M2-1 | E0 | Correr `tenant-rls.test.ts` en CI con Postgres y `TEST_DATABASE_URL` como blocker | G-TENANT | hecho: job `Tenant RLS (Postgres)` en CI como dueño no superusuario (PR #127) |
| M2-2 | E0 | Reemplazar `dev-store.ts` por memberships reales en dev/staging | G-STAGING | pendiente |
| M2-3 | E0 | Verificación de e-mail (`auth.ts`). Implementado en `59e4c37`. Falta adaptador de proveedor; sin él, producción no inicia. | D-3 (CTO: proveedor) | parcial |
| M2-4 | E0 | Documentar y probar mapa P-* → roles | G-TENANT, D-5 | documentado (CPO, [DC-1](../../programa/decisoes-cpo-2026-12-09.md)); prueba pendiente |
| M2-5 | E1 | Invitación con auditoría (`membership_invitation`, `access_audit_log`); remoción de membership pendiente | G-TENANT, G-COMPLIANCE-AUDIT | parcial: invitación y auditoría implementadas (`0010`); remoción y entrega de e-mail pendientes |
| M2-6 | E1+ | Roles L0 y `/v1/platform/*`: guard `platform_operator`, `GET /v1/platform/coproperties` (sin evento), `POST /v1/platform/support-sessions` con auditoría en `event_store` (`6f873ae`). Pendiente: otorgar grant por endpoint, auditar listado, y roles L0 restantes (D-4). | G-PLATFORM-ADMIN, G-COMPLIANCE-AUDIT, D-4 | parcial |
| M2-7 | E0 | Prefijo tenant en Redis y MQTT | G-TENANT | pendiente |
| M2-8 | E0 | Remover `0001_tenant_rls_skeleton.sql` | — | **concluído** (`602c6c5`) |
| M2-9 | E0 | Parametrizar zona horaria, locale, retención y autoridad de protección de datos por `country pack` (núcleo neutro, sin constantes de país) | multi-país §4; G-TENANT | pendiente |
| M2-10 | E0 | Recuperación de contraseña (RN-13) y MFA TOTP + respaldo (RN-10) en backend; MFA obligatorio en `/v1/platform/*` | D-2 | parcial: backend implementado; pendiente política de recuperación, texto es-CO definitivo y UI web (`twoFactorClient`, páginas de reset y segundo factor) |
| M2-11 | E0 | Declarar em `apps/api/src/auth/auth.ts` `advanced.useSecureCookies` e `advanced.defaultCookieAttributes` (`httpOnly: true`, `sameSite: "lax"`, `secure` em produção) e criar T-20. **Critério de aceite:** (1) a config está explícita no código; (2) teste com `NODE_ENV=production` lê `Set-Cookie` do `POST /api/auth/sign-in/email` e falha se faltar `Secure`, `HttpOnly` ou `SameSite=Lax`; (3) T-12 continua verde; (4) fora de produção o login em HTTP local continua funcionando | D-M2-3 | pendente |
| M2-12 | E0 | Registrar la evidencia de que `Repo + Graphify`, `API tests`, `Tenant RLS (Postgres)`, `Docker build` (y `migration-queue`) son checks obligatorios en `main` (salida de `gh api repos/jcafeitosa/GestiaPH/branches/main/protection`, D-M2-4, T-13); acción del admin del repo | G-TENANT (`cumplido`) | pendiente: evidencia |
| M2-13 | E1+ | Teste 403 por papel de plataforma e rota (D-M2-5, T-14) e teste de MFA sem grant para `platform_support`, `platform_compliance` e `platform_sales` (T-9). **Critério de aceite:** matriz completa rota por papel verde, incluindo `contact-reveal`, e a ordem grant antes de MFA fixada | G-PLATFORM-ADMIN | pendente |
| M2-14 | E1 | Retención por `country pack` (hoy `RETENTION_MONTHS`, `retention.ts:14`), `legal hold` y job de purga detrás de flag apagada (D-M2-2, T-16) | G-COMPLIANCE-AUDIT | pendiente |
| M2-15 | E1+ | Teste de ausência de SSO e do pacote `@better-auth/sso` (RN-11, T-19) até a linha no stack-catalog | RN-11 | pendente |
| M2-16 | E0 | Testes 403 `forbidden_role` dos papéis marcados spec-only em T-4 (lista completa na célula de T-4), um por rota e papel. **Critério de aceite:** cada papel negado na seção 3 tem teste com `arquivo:linha` citado em T-4 e o texto spec-only some | RN-6 | pendente |
