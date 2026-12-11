# M2 Acceso y roles: especificación técnica

**Estado de evidencia:** `parcial`. Auth, roles, guard y RLS existen en el repo; la prueba de RLS depende de `TEST_DATABASE_URL`; el tenant de desarrollo es `fixture`.
**Estado de preparação:** `bloqueado` (G-STAGING definido pero sin provisionar; G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT abiertos o en progreso). Las preguntas Q-2 a Q-5 y la matriz de roles de plataforma quedaron decididas como provisorias (D-M2-1 a D-M2-5, orden del CEO 2026-12-11); la confirmación de cada una sigue con su dueño (sección 11).
**Épica:** E0 (Auth multi-tenant, RBAC por copropiedad). Catálogo: [catalogo-modulos.md](../../programa/catalogo-modulos.md) (M2, P0, E0).
**Arquitetura multi-país:** [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) (núcleo neutro, pacote de país, adaptadores).
**Fuentes de producto:** [personas-consejo-roles-rbac.md](../../product/personas-consejo-roles-rbac.md) (status accepted, module_id M2).

## 1. Escopo
**Países:** qualquer país da América Latina, exceto Brasil (fora do sistema, D-O1), via `country pack` (`country_code`); nenhum país é constante do núcleo ([multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md)). Colômbia é o primeiro pacote (`CO`).

**Entra (escopo completo; itens já implementados têm evidência em `real`):**
- Login e-mail + contraseña con Better Auth (`apps/api/src/auth/auth.ts:7-15`).
- Sesión de 7 días (`auth.ts:17`) y resolución de sesión por macro (`apps/api/src/auth/session.ts:4-12`).
- Catálogo de roles de copropiedad (`apps/api/src/auth/roles.ts:6-20`).
- Guard de tenant: membership por copropiedad antes de abrir transacción con RLS (`apps/api/src/tenant/guard.ts:10-59`).
- Cambio de copropiedad activa (`apps/api/src/tenant/routes.ts:28-46`).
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
| G-TENANT (RLS en dominio, test de fuga como merge blocker, prefijo tenant Redis/MQTT) | `cumplido` (CEO, 2026-12-10), ver [critico-consolidado.md:21](../../programa/critico-consolidado.md). PRs #101, #103, #104, #105, #106, #107, #108, #109 y #127 en `main`. CI verde en head `64a0dce` (API tests, Tenant RLS, MQTT cross-tenant, Contracts). Suite API en Postgres 16 como dueño no superusuario: 455 pass, 0 fail, 7 skip | Bloquea producción y E1+ | CTO + CEO (D-1) |
| G-STAGING | `decidido` (definição, 2026-12-10; provisionamento é tarefa PLAT-7 a PLAT-10) en [critico-consolidado.md:26](../../programa/critico-consolidado.md), `:81`, `:128` | Bloquea E0 con datos reales | CTO |
| G-PLATFORM-ADMIN | `abierto` en [critico-consolidado.md:63](../../programa/critico-consolidado.md); detalle en [gates/cluster-plataforma.md](../../programa/gates/cluster-plataforma.md) | Bloquea roles L0 y `/v1/platform/*` | CEO (D-4) |
| G-COMPLIANCE-AUDIT | `en progreso` en [critico-consolidado.md:79](../../programa/critico-consolidado.md) | Bloquea trilha de auditoría de acceso | CSO + Legal |
| G-OBS-DASHBOARD | `abierto` en [gates/cluster-plataforma.md](../../programa/gates/cluster-plataforma.md) | Bloquea métricas de acceso | CTO |
| ADR-001 (Better Auth + RLS) | `accepted`; implementación en E0 + CI ([ADR-001-multi-tenant-rls.md](../../architecture/adr/ADR-001-multi-tenant-rls.md)) | Marco de arquitectura | aceito |

Gates: [gates/README.md](../../programa/gates/README.md). Blueprint: [blueprint-tenant-rls.md](../../architecture/blueprint-tenant-rls.md).

## 3. Atores y permisos

Matriz de papel × acción. `✔` permitido, `✖` negado, `✔ propia` solo sobre la propia unidad/membership. Papeles de `roles.ts:6-20`. Estado: **real** = enforcement en código; **planeado** = no existe.

| Acción | platform_operator | director | admin_ph | accountant | consejo (presidente, consejero, tesorero, secretario) | revisor_fiscal | porteria | staff | residente | copropietario |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Login y sesión propia | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Listar memberships propias (`GET /v1/session/memberships`) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ propia |
| Cambiar copropiedad activa (`POST /v1/session/active-coproperty`) | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership |
| Ping de tenant con RLS (`GET /v1/tenant/ping`) | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership |
| Dashboard consejo (`GET /v1/council/dashboard-summary`, real: `handlers.ts:25-31`) | ✖ | ✖ | ✔ | ✔ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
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

**Matriz de papeles de plataforma (D-M2-5, provisório, confirmar com CPO).** Derivada de `roles` por ruta en `apps/api/src/openapi/catalog.ts` (líneas 1084-1333) y de `apps/api/src/auth/roles.ts:7-11`. Ningún rol hereda otro (`apps/api/src/modules/platform/guard.ts:45-47`); todos exigen MFA (RN-10). `superadmin` (D-4) no existe en código ni en la constraint `platform_role_grant_role_check` (`apps/api/db/migrations/0041_platform_sales_crm.sql`) y no se crea sin decisión nueva; `platform_sales` existe en código y entra en la matriz.

| Grupo de rutas `/v1/platform/*` | operator | support | finance | compliance | sales |
| --- | --- | --- | --- | --- | --- |
| `coproperties` (listado) | ✔ | ✔ | ✖ | ✔ | ✖ |
| `finance/*`: facturas (lectura) | ✔ | ✖ | ✔ | ✔ | ✖ |
| `finance/*`: crear facturas y notas crédito, listado de coproperties | ✖ | ✖ | ✔ | ✖ | ✖ |
| `finance/mrr` | ✔ | ✖ | ✔ | ✖ | ✖ |
| `clients` (lectura) | ✔ | ✔ | ✔ | ✔ | ✖ |
| `clients/:id/suspend` y `reactivate` | ✔ | ✖ | ✖ | ✖ | ✖ |
| `sales/*` (crear lead; pipeline y propuestas en lectura) | crear lead y pipeline | ✖ | pipeline y propuestas (lectura) | ✖ | ✔ |
| `onboarding/runs` (lectura) | ✔ | ✔ | ✖ | ✖ | ✖ |
| `onboarding/runs` (crear, reintentar, checklist, ready) | ✔ | ✖ | ✖ | ✖ | ✖ |
| `ops/health` | ✔ | ✔ | ✖ | ✔ | ✖ |
| `ops/incidents` | ✔ | ✔ | ✖ | ✖ | ✖ |
| `ops/flags`, `ops/jobs/retry` | ✔ | ✖ | ✖ | ✖ | ✖ |
| `compliance/support-sessions` (lectura) | ✖ | ✖ | ✖ | ✔ | ✖ |
| `POST support-sessions` | ✔ | ✔ | ✖ | ✖ | ✖ |

Regla de producto: el catálogo de OpenAPI es la fuente de verdad; esta tabla es un resumen, y un cambio de rol por ruta exige un PR que actualice ambos. Ruta nueva nace sin acceso para roles no listados (negar por defecto).

**Nota:** la matriz de consejo (council ∪ revisor_fiscal ∪ accountant ∪ admin_ph) viene de [personas-consejo-roles-rbac.md](../../product/personas-consejo-roles-rbac.md) y de `handlers.ts:25-31`. La verificación es por handler, no en el guard (`guard.ts`). Un usuario puede tener varios roles en `memberships.roles[]` (`schema.ts`).

## 4. Historias y reglas de negocio

**US-1** Como residente, quiero iniciar sesión con mi e-mail y contraseña, para acceder a mis copropiedades.
**US-2** Como administrador, quiero que un usuario solo vea las copropiedades donde tiene membership, para que no haya fuga de datos entre conjuntos.
**US-3** Como miembro del consejo, quiero cambiar la copropiedad activa, para revisar otra copropiedad sin cerrar sesión.
**US-4** Como administrador PH, quiero invitar y remover miembros con auditoría, para controlar el acceso (planeado).
**US-5** Como operador de plataforma, quiero acceder a la vista global con sesión de soporte auditada (planeado, G-PLATFORM-ADMIN).

**RN-1** Toda ruta de dominio exige sesión válida; sin sesión responde 401 `unauthenticated` (`apps/api/src/tenant/errors.ts:13-17`; `guard.ts:35`).
**RN-2** Toda ruta de dominio exige header de copropiedad; ausente responde 400 `missing_coproperty_id` (`errors.ts:2-7`; `guard.ts:38-40`). Inválido: `invalid_coproperty_id` 400 (`errors.ts:8-12`).
**RN-3** Sin membership en la copropiedad solicitada responde 403 `forbidden_coproperty` (`errors.ts:18-23`; `guard.ts:43-52`). No revela si la copropiedad existe.
**RN-4** Antes de cualquier consulta de dominio se fija el contexto RLS con `app.user_id`, `app.coproperty_id` y `app.management_company_id` (`apps/api/src/tenant/rls.ts:20-46`; ADR-001 "Tenant context").
**RN-5** Cada tabla de dominio tiene RLS con `coproperty_id` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`; `schema.ts`, `39-46`, `67-79`). Tabla nueva sin RLS es defecto de PR (ADR-001 Consecuencias).
**RN-6** Rol sin permiso por handler responde 403 `forbidden_role` (`errors.ts:24-29`; `council/handlers.ts:29-31`). Un rol que no está en la lista de un handler no gana acceso por estar en `memberships`.
**RN-7** Login exige e-mail verificado: `requireEmailVerification: true` (`apps/api/src/auth/auth.ts:16`, verificado 2026-12-10). A versão anterior desta spec dizia `false`, e estava errada. Sem exceção por `country_code` e sem modo de aviso: conta sem e-mail verificado é bloqueada (D-M2-1, provisório, confirmar com CTO).
**RN-8** Retención de logs de acceso y sesión por `country_code` (pacote): [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-3). Valor padrão do produto e regra de purga em D-M2-2 (provisório, confirmar com asesor legal; não é parecer jurídico).
**RN-14** (D-M2-3, provisório, confirmar com CTO) Atributos de cookie de sessão explícitos em produção e teste que os verifica; ver seção 8 (Sessão).
**RN-9** Mapeamento P-* → roles: decidido pelo CPO em [decisoes-cpo-2026-12-09.md](../../programa/decisoes-cpo-2026-12-09.md) (DC-1). Perfil P-* não é role; a autorização é por role em `memberships.roles[]` por copropiedad.

**RN-10** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) MFA por TOTP com códigos de backup, via plugin `two-factor` do Better Auth 1.7.30. Configurado em `apps/api/src/auth/auth.ts:65` (`twoFactor({ issuer: "GestiaPH" })`, `TWO_FACTOR_ISSUER` em `auth.ts:10`); endpoints do plugin em `/api/auth/two-factor/*` (`enable`, `verify-totp`, `verify-backup-code`, `disable`, `generate-backup-codes`, `get-totp-uri`). A ativação só vale depois de um código TOTP válido (`skipVerificationOnEnable` padrão `false`). Obligatorio para papeles de plataforma: `runAsPlatformOperator` responde 403 `mfa_required` se `user.two_factor_enabled` não for `true` (`apps/api/src/modules/platform/guard.ts:69-70`; erro em `apps/api/src/tenant/errors.ts:95-99`); vale também com dev auth. Opcional para papeles de tenant (sem checagem). Estado: implementado no backend; UI web pendente.
**RN-13** Recuperação de senha por e-mail: `sendResetPassword` em `apps/api/src/auth/auth.ts:24-39` usa o mesmo `EmailSender` da verificação (`sendPasswordResetEmail`, `apps/api/src/auth/email-sender.ts:22`, outbox `:40`, SMTP `:58`). Endpoints do Better Auth: `POST /api/auth/request-password-reset` (`email`, `redirectTo`), `GET /api/auth/reset-password/:token?callbackURL=` (redireciona ao web com `?token=`), `POST /api/auth/reset-password` (`newPassword`, `token`). Expiração do token: padrão da biblioteca (`resetPasswordTokenExpiresIn`, 3600 s na 1.7.30); token de uso único. O envio não é aguardado (recomendação da doc oficial contra timing attack) e a falha é registrada sem URL nem token. `revokeSessionsOnPasswordReset: true` (`auth.ts:40`) encerra as outras sessões. **Pendente:** política de recuperação (prazos, canais alternativos, conta sem acesso ao e-mail) e texto definitivo es-CO do e-mail (o texto atual é provisório e não cita prazo).
**RN-11** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) SSO em duas fatias: (1) OIDC com `generic-oauth`, instalado e não configurado; (2) SAML sob demanda, que exige `@better-auth/sso`. Esse pacote **não está instalado**, e precisa de linha no [stack-catalog](../../engineering/stack-catalog.md) antes do uso. Estado: planejado.
**RN-12** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) Papéis de plataforma: `superadmin`, `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`. Hoje só `platform_operator` existe (`apps/api/src/auth/roles.ts`, constraint `memberships_roles_check`). Incluir os novos exige migration. Atualização (verificada 2026-12-11): `platform_support`, `platform_finance`, `platform_compliance` e `platform_sales` já estão em `roles.ts:7-11` e na constraint de `0041_platform_sales_crm.sql`; `superadmin` não existe em código. A matriz por papel está na seção 3 (D-M2-5, provisório, confirmar com CPO). Estado: implementado, exceto `superadmin`.

## 5. Modelo de datos

Tablas existentes (evidencia en repo). Todas con RLS salvo auth.

| Tabla | Columnas clave | Nulo | PII | Chave de tenant | Índices / unicidad | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| `management_companies` | id, legal_name, **country_code** (text, nulo não, valor cadastrado em `country pack`), created_at | no en claves | não | `management_company_id` (propia) | PK | `apps/api/src/db/schema.ts` (`country_code` planejado, ausente hoje) |
| `coproperties` | id, management_company_id, nombre, **country_code** (text, nulo não, regra de jurisdição: moeda, documento, fiscal, retenção), created_at | no en claves | não | `coproperty_id` (propia), FK a administradora | PK | `schema.ts` (`country_code` planejado) |
| `memberships` | user_id, coproperty_id, roles text[] | no en claves | não (ligado a user) | `coproperty_id` (herda `country_code` de `coproperties`, sem coluna duplicada) | PK (user_id, coproperty_id) `schema.ts` | `schema.ts` |
| `user` | id, email, name | no en claves | sim (email, nombre) | global (auth) | email único (verificar) | `apps/api/src/db/auth-schema.ts` |
| `session` | id, user_id, token, expires_at, ip_address, user_agent | no en claves | sim (IP, userAgent) | global (auth) | token único | `auth-schema.ts` (IP/UA l.26-27) |
| `account` | user_id, provider, password hash | no en claves | sim (credencial, hash) | global (auth) | — | `auth-schema.ts` |
| `verification` | identifier, value, expires_at | no en claves | sim (token de verificación y de reset de contraseña) | global (auth) | — | `auth-schema.ts` |
| `two_factor` | id, user_id, secret, backup_codes, verified, failed_verification_count, locked_until | no en claves | sim (secreto TOTP y códigos, cifrados por el plugin) | global (auth) | índices `secret`, `user_id`; FK `user` cascade | `auth-schema.ts:76-91`; `0019_two_factor.sql` |

Migrations: `apps/api/db/migrations/0000_better_auth_core.sql` y `0001_tenant_rls.sql` (role `gestiaph_app` `0001:13-17`, grants `0001:18-19`); `meta/_journal.json` lista solo estas dos.

**Implementado (`0019`):** `user.two_factor_enabled` y tabla `two_factor` (`apps/api/db/migrations/0019_two_factor.sql`), columnas del schema del plugin (`better-auth/dist/plugins/two-factor/schema.mjs`). Tablas de auth sin grant a `gestiaph_app`.

**Implementado (`0010`, `0011`):** `membership_invitation` (copropiedad, e-mail, roles, `expires_at`, estado; solo hash del token; RLS; transiciones `pending -> accepted|expired` protegidas por trigger) y `access_audit_log` (user, copropiedad, acción, IP, timestamp; `country_code` obligatorio; append-only por grants y trigger; sin FK en `user_id`). Retención [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-3).

**Regra multi-país:** o núcleo não contém constantes de país. Campos de jurisdição (`country_code`, moeda, documento, fiscal, retenção) vêm do `country pack` ([multi-pais §4](../../architecture/multi-pais-nucleo-y-adaptadores.md)); adicionar país não altera este modelo.

## 6. API

**Existente:**

| Método | Ruta | Papel | Entrada | Respuesta | Errores | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| ALL | `/api/auth/*` | público (Better Auth) | cuerpo Better Auth | sesión | 401 | `apps/api/src/app.ts:177` |
| GET | `/v1/me` | sesión | — | `{auth: true}` | 401 `unauthenticated` | `app.ts:178` |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 | `app.ts:117`; `integrations/openbot/memberships.ts:7-26` |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` (`packages/contracts/src/tenant.ts:3-5`) | copropiedad activa | 400 `invalid_coproperty_id`, 403 `forbidden_coproperty`, 401 | `app.ts:120`; `tenant/routes.ts:28-46` |
| GET | `/v1/tenant/ping` | sesión + membership | header de copropiedad | readback RLS (`routes.ts:70-84`) | 400, 401, 403 | `app.ts:123`; `routes.ts:48-94` |
| GET | `/v1/dev/auth-status` | público en dev | — | `better_auth: "e0_2_scaffold"` (`routes.ts:96-101`) | — | `app.ts:61` |
| GET | `/v1/council/dashboard-summary` | consejo, fiscal, accountant, admin_ph | header de copropiedad | resumen | 403 `forbidden_role`, 400, 401, 403 | `app.ts:124`; `council/handlers.ts:19-31` |

Todas las rutas de dominio pasan por `requireTenantContext` (`guard.ts:10-59`). Ninguna escritura financiera ni de pago en este módulo; `Idempotency-Key` no aplica.

**Implementado:** `POST /v1/memberships/invitations` y `POST /v1/memberships/invitations/accept` (admin_ph; 410 `invitation_expired`; 409 `membership_exists`; identidad divergente responde 404 `invitation_not_found`, igual que un token desconocido). Sigue planeado: `DELETE /v1/memberships/:user_id`, `GET /v1/platform/*` (platform_operator, G-PLATFORM-ADMIN).

## 7. Eventos

Ningún evento emitido hoy. Búsqueda de auditoría en `apps/api/src/auth` y `apps/api/src/tenant` sin resultados (evidencia de ausencia).

Planeado: `membership.granted`, `membership.revoked`, `session.coproperty_switched`, `auth.login_failed`. Productor: API. Consumidor: `access_audit_log` (outbox). Payload mínimo: `user_id`, `coproperty_id`, `actor_id`, `occurred_at`, `request_id`; sin e-mail ni IP en el payload (ver NFR). Entrega: outbox (sin MQTT en este módulo).

## 8. Requisitos no funcionales

- **Núcleo reaproveitável (qualquer país LATAM, exceto Brasil (fora do sistema, D-O1)):** timestamps em UTC; apresentação na zona horaria e no locale do `country pack` (campos `timezone` e `locale`, [multi-pais §4](../../architecture/multi-pais-nucleo-y-adaptadores.md)); textos ao usuário com chave de tradução, sem texto fixo de país; retenção, autoridade de proteção de dados e regras de verificação de identidade lidas do pacote por `country_code`.
- **Específico Colômbia (pacote `CO`, `status` `ativo` ou `planejado`):** zona `America/Bogota`; locale `es-CO`; mensagem de exemplo «No tienes permiso para ver esta copropiedad. Solicita acceso al administrador.» (ADR-001); Habeas Data e retenção de logs `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-3); autoridade de proteção de dados `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Nenhum desses valores fica no código do núcleo.
- **Sessão:** duração 7 días (`auth.ts:17`); cookie com prefixo `gestiaph` (`auth.ts:28`) (nome de produto, não de país). Cookies HTTP-only e rotação de refresh (ADR-001): verificado em 2026-12-11 contra `auth.ts`, resultado em D-M2-3. Existe: `cookiePrefix` (`auth.ts:110`), `crossSubDomainCookies.enabled: false` (`auth.ts:111-113`), `disableOriginCheck: false` e `disableCSRFCheck: false` (`auth.ts:116-117`), `requireTrustedOrigin` (`auth.ts:25-32`), renovação por `updateAge` de 1 dia (`auth.ts:86`) e `cookieCache` de 5 min (`auth.ts:87-90`). **Falta** (backlog M2-11): (a) `advanced.useSecureCookies` e `advanced.defaultCookieAttributes` (`httpOnly: true`, `sameSite: "lax"`, `secure` em produção) explícitos; hoje valem os padrões da biblioteca, não verificados no repo; (b) teste que lê `Set-Cookie` do login e falha se faltar `HttpOnly`, `Secure` (produção) ou `SameSite`; (c) o `updateAge` estende a expiração, mas o token da sessão não é rotacionado: a rotação de token fica fora desta fase, e `revokeSessionsOnPasswordReset` (`auth.ts:69`) cobre a troca de credencial; (d) o `cookieCache` de 5 min atrasa em até 5 min o efeito de uma revogação de sessão, limite aceito e documentado.
- **Auditoria:** trilha de acesso imutável (planejada, G-COMPLIANCE-AUDIT); cada registro com `country_code` da copropiedade.
- **Segurança:** segredos e tokens fora de logs; sem tokens em `localStorage` (blueprint, seção de web).
- **Rate limit:** no aplica mientras la API no sea pública (hoy no lo es); si se abre API pública, el límite de tasa se especifica en nueva versión de esta sección.
- **Vazamento entre tenants:** teste de fuga cross-tenant como merge blocker (G-TENANT). Estado: job de CI existe (`.github/workflows/ci.yml:63-99`, `TEST_DATABASE_URL` em `ci.yml:82`); se é merge blocker depende de branch protection, não verificável no repo.

## 9. Estado real en el repo (evidencia)

**Real:**
- Recuperação de senha e MFA (TOTP + backup codes): `apps/api/src/auth/auth.ts:24-40`, `:65`; tabela `two_factor` (`0019_two_factor.sql`); MFA obrigatório para `platform_operator` em `apps/api/src/modules/platform/guard.ts:69-70`.
- Better Auth con Drizzle/pg, email+contraseña, verificación de e-mail obligatoria (`apps/api/src/auth/auth.ts:16`) y revocación de sesiones al restablecer la contraseña (`auth.ts:18`). Diseño en [ADR-025](../../architecture/adr/ADR-025-better-auth-ponta-a-ponta.md).
- Macro de sesión: `apps/api/src/auth/session.ts:4-12`.
- Roles (13 ids): `apps/api/src/auth/roles.ts:6-20`; `COUNCIL_SHELL_ROLES` `:25-30`; `FISCAL_OVERSIGHT_ROLES` `:32-35`; `hasAnyRole` `:37`; `hasCouncilShellAccess` `:45`.
- Guard: `apps/api/src/tenant/guard.ts:10-59` (dev `:13-30`; producción `:32-58`).
- Errores: `apps/api/src/tenant/errors.ts:1-30`.
- RLS: `apps/api/src/tenant/rls.ts:20-46`; migrations `0001_tenant_rls.sql`.
- Esquema con RLS: `apps/api/src/db/schema.ts`.
- Rutas: `apps/api/src/app.ts:55-178`; `apps/api/src/tenant/routes.ts:15-104`.
- Handler consejo: `apps/api/src/modules/council/handlers.ts:19-31`.
- Seed: `apps/api/src/db/seed.ts:16-18`, `20-25`, `46-47`; exige `SEED_DEV_PASSWORD` (`seed.ts:9-11`).

**Fixture (no es producto):**
- `apps/api/src/tenant/dev-store.ts:1-91`: IDs DEV (`:4-12`), usuarios ALPHA/BETA/GAMMA/DELTA/EPSILON/ZETA, memberships en memoria (`:14-51`), `activeSessions` (`:53`).
- Dev auth por header `x-dev-user-id` solo con `GESTIAPH_E0_DEV_AUTH === "1"` (`apps/api/src/tenant/auth-dev.ts:5-21`).

**Parcial:**
- RLS probada solo con `TEST_DATABASE_URL`: `apps/api/src/tenant/tenant-rls.test.ts:9-11` (`describe.skipIf`). Sin variable, la suite no corre.
- `apps/api/src/tenant/tenant-guard.test.ts` corre con dev auth; cubre 403 cross-tenant (`:30-43`), ping (`:45-57`), active-coproperty (`:59+`).

**Ausente:**
- 2FA/MFA no cliente web: o plugin cliente `twoFactorClient` (`better-auth/client/plugins`) não está em `apps/web`; não há telas de ativação nem de segundo fator. O backend não tem cliente de auth.
- Recuperação de senha no web: página `redirectTo` (ex. `/restablecer`) que lê `?token=` e chama `POST /api/auth/reset-password` ainda não existe.
- Convites, remoção de membership, rutas `/v1/platform/*`, roles L0.
- Skeleton: `apps/api/db/migrations/0001_tenant_rls_skeleton.sql` foi removido pelo commit `602c6c5` (M2-8 concluído).

## 10. Testes

| ID | Verifica | Liga a | Defeito plausível que falharia | Arquivo |
| --- | --- | --- | --- | --- |
| T-1 | Contexto A no lê filas de B; insert en B falla; sin contexto, cero filas | RN-4, RN-5, US-2 | Tabla sin RLS o policy mal escrita | `tenant-rls.test.ts` (skip sin `TEST_DATABASE_URL`) |
| T-2 | Header B con membership solo en A devuelve 403 sin fugar datos | RN-3, US-2 | Guard que confía en header | `tenant-guard.test.ts:30-43` |
| T-3 | Login sin e-mail verificado se rechaza | RN-7 | Cuenta falsa con membership | Config `auth/auth.ts:16`; test de login sin verificar pendiente |
| T-4 | Cada handler con datos por rol tiene test 403 (hoy solo consejo) | RN-6 | Handler sin check de rol | Implementado (D-5 mapping P-* sigue pendiente CPO) |
| T-5 | Sin `GESTIAPH_E0_DEV_AUTH=1`, header `x-dev-user-id` no autentica | RN-1 | Fixture activa en producción | `dev-auth.test.ts` (401 con flag ausente, `0`, `true`) |
| T-6 | Cambio de copropiedad activa exige membership y registra auditoría (`coproperty.switch`, `access_audit_log`, append-only) | US-3, RN-3 | Cambio sin membership; auditoría faltante | `tenant/invitations.test.ts` (403 sin fila de auditoría; fila con país y actor). Gap: ruta dev (`GESTIAPH_E0_DEV_AUTH=1`) no audita; web no llama `/v1/session/active-coproperty`; retención [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-3) |
| T-7 | Invitación expirada/usada/de otro e-mail/sin e-mail verificado no crea membership; creación solo `admin_ph`; token solo como hash SHA-256 | US-4, RN-7 | Invitación reusable; token en claro | `tenant/invitations.test.ts`; `tenant/contracts-parity.test.ts`. Envío de e-mail en `tenant/invitations.ts:105` (`sendInvitationEmail`); TTL 7 días provisional |
| T-8 | 2FA: activar exige TOTP válido; login con MFA activo pide segundo factor (`twoFactorRedirect`); código de respaldo vale una vez; desactivar | RN-10 (D-2) | Activación sin verificación; código de respaldo reutilizable | `auth/recovery-mfa.test.ts:142` (`MFA: enabling needs a valid TOTP, ...`) |
| T-9 | `platform_operator` sin MFA recibe 403 `mfa_required` en listado y en sesión de soporte (sin evento) | RN-10 (D-2) | Ruta de plataforma sin segundo factor | `modules/platform/platform.test.ts:78`, `:84` |
| T-11 | Login sem e-mail verificado é bloqueado (`EMAIL_NOT_VERIFIED`), sem modo de aviso | RN-7 (D-M2-1) | Conta falsa com acesso | Pendente: teste de login sem verificar (cobre T-3) |
| T-12 | `Set-Cookie` do login traz `HttpOnly`, `SameSite` e, em produção, `Secure` | RN-14 (D-M2-3) | Cookie legível por script | Pendente (M2-11) |
| T-13 | `Tenant RLS (Postgres)` e `API tests` são status checks obrigatórios em `main` | RN-5 (D-M2-4) | Merge com RLS quebrado | Verificação manual: `gh api repos/jcafeitosa/GestiaPH/branches/main/protection` (M2-12) |
| T-14 | Rota `/v1/platform/*` responde 403 `forbidden_role` para papel fora da matriz da seção 3 | D-M2-5 | Papel de plataforma herda acesso | Pendente: teste por papel e grupo de rotas (M2-13) |
| T-10 | Reset de contraseña: e-mail con enlace; token válido cambia la contraseña; token reusado → 400 `INVALID_TOKEN` sin eco del token; e-mail desconocido responde igual y no envía | RN-13 | Token reutilizable; enumeración de cuentas | `auth/recovery-mfa.test.ts:102`, `:133`; `auth/email-sender.test.ts` (SMTP) |

## 11. Debate y decisiones

**Debate simulado con la equipe completa.** Una línea por papel. Debate no es decisión del CEO.

| Papel | Posición | Objeción o condición |
| --- | --- | --- |
| CEO | Autoridad del programa; no decide solo. Pide que G-TENANT tenga un estado único (D-1). | Decisiones D-1, D-2, D-4 pendientes CEO. |
| CTO | Test de fuga RLS como merge blocker; nada en producción sin G-TENANT. | Dev-store no sale de dev; verificación de e-mail (D-3). |
| SD | Contexto de identidad y tenant en una sola capa (guard + RLS). | Handlers no deben repetir la lógica de membership. |
| SA | Caminho único de escrita de membership. | Invitaciones y remoción pasan por servicio único. |
| DP | Autorización centralizada, no por handler. | Matriz de rol × ruta en un solo lugar (hoy `council/handlers.ts:29-31`). |
| CPO | Mapeo P-* → roles antes de E1. | Sin mapeo, residente y copropietario se confunden (Q-1). |
| CFO | Sin impacto directo; el acceso de tesorero y revisor fiscal a finanzas depende de M9/M32. | Acceso financiero debe citar el módulo dueño. |
| COO | Provisionamiento de admin_ph y contador es operación, no autoservicio. | Invitación con aprobación del admin_ph (planeado). |
| CMO | Sin impacto: el acceso no genera campaña ni dato de marketing. | — |
| CHRO | Sin impacto directo: roles porteria/staff solo se provisionan; no hay datos de RH. | — |
| CCO | Administradora consolidada depende de G-TENANT y RLS por `management_company_id`. | Reportes consolidados solo con `SECURITY DEFINER` o vistas (ADR-001). |
| CCS | Acceso al SAC según rol; sin impacto en el flujo de atención. | — |
| CSO | PII de sesión (IP, userAgent, `auth-schema.ts`); trilha de acceso; secretos fuera de logs. | C-1 y C-3 abajo. |
| Legal | Retención y consentimiento de datos (Habeas Data) sin fuente: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. | Q-3. |
| Crítico | G-TENANT, fixture confundible (`dev-store.ts`), suite RLS saltada por defecto (`tenant-rls.test.ts:9`). | C-1, C-2, C-3, C-4. |

**Decisiones (D-n):**

| ID | Decisión | Fuente | Estado |
| --- | --- | --- | --- |
| D-1 | Estado canónico de G-TENANT: `en progreso` (`critico-consolidado.md:21`) vs `abierto` (`:327`). Elegir uno. | critico-consolidado.md | `aceita` (CEO, 2026-12-10): G-TENANT = `en progreso` |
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
| D-M2-2 (fecha Q-3) | Retenção de `access_audit_log` e de IP/user-agent de sessão: parâmetro `access_log_retention_days` no `country pack`, padrão de produto **365 dias** (escolha de produto, sem prazo legal numérico conhecido; mesma linha de [resolucoes-juridicas-retencao-2026-12-10.md](../../programa/resolucoes-juridicas-retencao-2026-12-10.md), princípio de temporalidade do Decreto 1377/2013 art. 11). Registro ligado a incidente ou reclamação fica até o encerramento mais a prescrição (5 ou 10 anos, Ley 791/2002 art. 8). A purga fica atrás de feature flag **desligada** até revisão jurídica; enquanto isso nada é apagado. | `apps/api/db/migrations/0010_m2_invitations_audit.sql` (`access_audit_log`, append-only); purga atrás de flag em `docs/programa/resolucoes-juridicas-retencao-2026-12-10.md:5` | provisório, confirmar com asesor legal |
| D-M2-3 (fecha Q-4) | Atributos de cookie explícitos em produção (`httpOnly`, `sameSite: lax`, `secure`) com teste de `Set-Cookie`; rotação de token da sessão **fora desta fase**; `cookieCache` de 5 min aceito como limite de revogação. Detalhe na seção 8. | `apps/api/src/auth/auth.ts:84-91` (sessão), `:109-120` (cookies, CSRF, origem) | provisório, confirmar com CTO |
| D-M2-4 (fecha Q-5) | `Tenant RLS (Postgres)` e `API tests` devem ser status checks obrigatórios na branch protection e no `merge_group`. O repo não permite verificar nem aplicar (sessões de agente sem permissão de ruleset): ação de admin do repo. O job hoje se chama `Tenant RLS (Postgres)`, não `tenant-rls`. | `.github/workflows/ci.yml:200`; `docs/ops/merge-queue.md:14`; `docs/specs/infra-ci-deploy.md:93` | provisório, confirmar com CTO (aplicação pelo admin do repo) |
| D-M2-5 (fecha a matriz de D-4) | Matriz de papéis de plataforma da seção 3, derivada do catálogo de rotas; negar por padrão; `superadmin` não é criado; `platform_sales` entra. | `apps/api/src/openapi/catalog.ts:1084-1333`; `apps/api/src/auth/roles.ts:7-11`; `apps/api/db/migrations/0041_platform_sales_crm.sql`; `apps/api/src/modules/platform/guard.ts:45-47` | provisório, confirmar com CPO (e com o CEO sobre `superadmin`) |

**Objeciones del Crítico (C-n):**

| ID | Objeción | Estado |
| --- | --- | --- |
| C-1 | Fixture `dev-store.ts` puede confundirse con datos reales si `GESTIAPH_E0_DEV_AUTH` se activa fuera de dev. | abierto (T-5) |
| C-2 | M8 citava `0002_two_factor.sql` que não existe no repo. | resolvido (M8 corrigido) |
| C-3 | Suite RLS salta sin `TEST_DATABASE_URL` (`tenant-rls.test.ts:9`); la protección depende de CI. | abierto (M2-1) |
| C-4 | Handlers sin test 403 por rol además de consejo. | cerrado (T-4) |

## 12. Preguntas abiertas

| ID | Pregunta | Dueño | Plazo |
| --- | --- | --- | --- |
| Q-1 | ¿Cuál es la tabla P-* → role oficial? | CPO | antes de E1; resolvido (CPO): [DC-1](../../programa/decisoes-cpo-2026-12-09.md) |
| Q-2 | ¿Qué pasa con cuentas sin e-mail verificado: bloqueo o aviso? Resuelto por D-M2-1: bloqueo. | CTO | provisório, confirmar com CTO antes de E1 |
| Q-3 | Retención de logs de acceso y sesión; base legal de la trilha. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]; padrón de 365 días y purga desligada en D-M2-2. | asesor legal | provisório, confirmar com asesor legal antes de E1 |
| Q-4 | ¿Cookies HTTP-only y refresh rotativo (ADR-001) están implementados? Resuelto por D-M2-3: atributos explícitos y test pendientes (M2-11); rotación de token fuera de fase. | CTO | provisório, confirmar com CTO antes de staging |
| Q-5 | ¿El job `Tenant RLS (Postgres)` de CI es merge blocker en branch protection? Resuelto por D-M2-4: debe serlo; aplicación y verificación por admin del repo (M2-12). | CTO | provisório, confirmar com CTO antes de producción |

## 13. Riesgos y dependencias (máx. 5)

1. **G-TENANT abierto o inconsistente:** fuga cross-tenant si hay endpoint sin RLS (ADR-001).
2. **Fixture dev confundible con producto:** `dev-store.ts` y `x-dev-user-id` (C-1).
3. **E-mail no verificado:** **fechado** (verificado 2026-12-10: `requireEmailVerification: true` em `auth.ts:16`). Mantido aqui como registro do risco.
4. **Mapeo P-* y roles L0 sin código:** acceso mal asignado en E1 (D-4, D-5).
5. **Divergencia entre docs:** estado de G-TENANT y migrations citadas en otros docs (C-2, D-1).

## 14. Fuera de alcance

- Brasil (`BR`) fora do sistema (D-O1): nenhum módulo, dado, rota ou campo brasileiro entra no sistema. Dono: CEO. Estado: `aceita` (D-6).

## 15. Backlog (IDs `M2-<n>`)

| ID | Épica | Entrega | Dependencia de gate | Estado |
| --- | --- | --- | --- | --- |
| M2-1 | E0 | Correr `tenant-rls.test.ts` en CI con Postgres y `TEST_DATABASE_URL` como blocker | G-TENANT | hecho: job `tenant-rls` en CI como dueño no superusuario (PR #127) |
| M2-2 | E0 | Reemplazar `dev-store.ts` por memberships reales en dev/staging | G-STAGING | pendiente |
| M2-3 | E0 | Verificación de e-mail (`auth.ts`). Implementado en `59e4c37`. Falta adaptador de proveedor; sin él, producción no inicia. | D-3 (CTO: proveedor) | parcial |
| M2-4 | E0 | Documentar y probar mapa P-* → roles | G-TENANT, D-5 | documentado (CPO, [DC-1](../../programa/decisoes-cpo-2026-12-09.md)); prueba pendiente |
| M2-5 | E1 | Invitación con auditoría (`membership_invitation`, `access_audit_log`); remoción de membership pendiente | G-TENANT, G-COMPLIANCE-AUDIT | parcial: invitación y auditoría implementadas (`0010`); remoción y entrega de e-mail pendientes |
| M2-6 | E1+ | Roles L0 y `/v1/platform/*`: guard `platform_operator`, `GET /v1/platform/coproperties` (sin evento), `POST /v1/platform/support-sessions` con auditoría en `event_store` (`6f873ae`). Pendiente: otorgar grant por endpoint, auditar listado, y roles L0 restantes (D-4). | G-PLATFORM-ADMIN, G-COMPLIANCE-AUDIT, D-4 | parcial |
| M2-7 | E0 | Prefijo tenant en Redis y MQTT | G-TENANT | pendiente |
| M2-8 | E0 | Remover `0001_tenant_rls_skeleton.sql` | — | **concluído** (`602c6c5`) |
| M2-10 | E0 | Recuperación de contraseña (RN-13) y MFA TOTP + respaldo (RN-10) en backend; MFA obligatorio en `/v1/platform/*` | D-2 | parcial: backend implementado; pendiente política de recuperación, texto es-CO definitivo y UI web (`twoFactorClient`, páginas de reset y segundo factor) |
| M2-11 | E0 | Atributos de cookie explícitos em `auth.ts` e teste de `Set-Cookie` (D-M2-3, T-12) | D-M2-3 | pendente |
| M2-12 | E0 | Marcar `Tenant RLS (Postgres)` e `API tests` como checks obrigatórios (D-M2-4, T-13); ação do admin do repo | G-TENANT | pendente |
| M2-13 | E1+ | Teste 403 por papel de plataforma e grupo de rotas (D-M2-5, T-14) | G-PLATFORM-ADMIN | pendente |
| M2-14 | E1 | Parâmetro `access_log_retention_days` no `country pack` e purga atrás de flag desligada (D-M2-2) | G-COMPLIANCE-AUDIT | pendente |
| M2-9 | E0 | Parametrizar zona horaria, locale, retención y autoridad de protección de datos por `country pack` (núcleo neutro, sin constantes de país) | multi-país §4; G-TENANT | pendiente |
