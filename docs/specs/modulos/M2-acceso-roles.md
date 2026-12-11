# M2 Acceso y roles: especificación técnica

**Estado de evidencia:** `parcial`. Existem no repo: Better Auth (login, verificação de e-mail, recuperação de senha, TOTP e códigos de backup), rate limit de auth, guard de tenant, RLS, convites e aceite, `access_audit_log`, rotas `/v1/platform/*` com `platform_role_grant` e sessão de suporte, e a UI web de login, cadastro, recuperação, reset, segundo fator e segurança da conta (`apps/web/src/auth/client.ts:2,7`; `apps/web/src/features/auth/routes.ts`; `apps/web/src/features/cuenta/pages/SeguridadPage.tsx`). Faltam os itens do backlog da seção 15. As suítes de banco rodam em CI com `REQUIRE_DB=1` (`apps/api/test/preload.ts:20-27`, `.github/workflows/ci.yml:132`, `:257-258`) e pulam sem `TEST_DATABASE_URL` fora dele. O tenant de desenvolvimento é `fixture`.
**Estado de preparação:** `bloqueado` (G-STAGING definido mas sem provisionar; G-PLATFORM-ADMIN `abierto` com o código de `/v1/platform/*` já existente, risco registrado na seção 13; G-COMPLIANCE-AUDIT `en progreso`; G-COMMS-EMAIL-SMS `abierto`). D-M2-1 a D-M2-7 são provisórias, cada uma com dono de confirmação (seção 11); D-M2-7 aguarda o CEO.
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

**Entra (implementado, ver seção 9):**
- Convite e aceite de membership com auditoria: `POST /v1/memberships/invitations` e `POST /v1/memberships/invitations/accept` (`apps/api/src/app.ts:382-383`; `apps/api/src/tenant/invitations.ts`).
- Trilha de auditoria de acesso `access_audit_log`, com `country_code` obrigatório (`apps/api/src/db/schema.ts:843-865`).
- Rotas `/v1/platform/*` por papel de plataforma e sessão de suporte (`apps/api/src/openapi/catalog.ts:1084-1340`; `apps/api/src/modules/platform/handlers.ts:112-160`).
- MFA por TOTP com códigos de backup e recuperação de senha, backend e UI web (RN-10, RN-13).
- Limite de taxa nas rotas de autenticação (`apps/api/src/auth/auth.ts:13-19`, `:99-105`).

**Entra (backlog, sem código hoje):**
- Remoção de membership: `DELETE /v1/memberships/:user_id` com auditoria (M2-5).
- Concessão, revogação e auditoria de `platform_role_grant` (D-M2-7; M2-17).
- Teste do mapa P-* para roles (M2-4; D-5).
- Retenção por `country pack`, `legal hold` e job de purga (M2-14; D-M2-2).

**Não entra:** OAuth Google (M38); login de escritorio (M40); SSO corporativo (D-7, `pendente CEO`). MFA/2FA entra no M2: D-2 está aceita (seção 11).

**Público:** administradora (`admin_ph`, `director`, `accountant`), consejo, residente/copropietario, porteria/staff y operadores de plataforma (`platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`, `platform_sales`), que acessam `/v1/platform/*` por `platform_role_grant`, não por `memberships`.

## 2. Bloqueios

| Gate / ADR | Estado (fuente) | Impacto en M2 | Liberación |
| --- | --- | --- | --- |
| G-TENANT (RLS en dominio, test de fuga como merge blocker, prefijo tenant Redis/MQTT) | `cumplido` (CEO, 2026-12-10), ver [critico-consolidado.md:21](../../programa/critico-consolidado.md). PRs #101, #103, #104, #105, #106, #107, #108, #109 y #127 en `main`. CI verde en head `64a0dce` (API tests, Tenant RLS, MQTT cross-tenant, Contracts). Suite API en Postgres 16 como dueño no superusuario: 455 pass, 0 fail, 7 skip | Cumplido; no bloquea. El registro canónico ([decisoes-autonomas.md:19](../../programa/gates/decisoes-autonomas.md)) cumple G-TENANT por [ADR-036](../../architecture/adr/ADR-036-modelo-confianca-guc-tenant.md) y aún lista como faltantes TLS y test cross-tenant en vivo de MQTT, el test A a B en M1, M2 y `event_store` y el patrón único de transacción por request. **Divergencia en M2:** el repo ya tiene pruebas A a B de M2 (`tenant/tenant-guard.test.ts:24-37`, `tenant/invitations.test.ts:348` para `membership_invitation` y `access_audit_log`, `tenant/membership-scope-rls.test.ts:164-237` para `memberships`); el canónico no fue actualizado y el cierre es del CISO (T-1, T-2, T-21) | CEO (D-1, cerrada) |
| G-STAGING | `abierto` en [critico-consolidado.md:22](../../programa/critico-consolidado.md); `decidido` (definição, 2026-12-10) en el registro canónico [decisoes-autonomas.md:32](../../programa/gates/decisoes-autonomas.md): el canónico prevalece. El provisionamiento es tarea PLAT-7 a PLAT-10 | Bloquea E0 con datos reales | CTO |
| G-PLATFORM-ADMIN | `abierto` en [critico-consolidado.md:59](../../programa/critico-consolidado.md) y en [decisoes-autonomas.md:33](../../programa/gates/decisoes-autonomas.md); detalle en [gates/cluster-plataforma.md](../../programa/gates/cluster-plataforma.md). **El código de `/v1/platform/*` ya existe con el gate abierto** (30 rutas en `catalog.ts:1084-1340`): riesgo registrado en la sección 13 | Bloquea considerar L0 y `/v1/platform/*` como aceptados | CEO (D-4, D-M2-7) |
| G-COMPLIANCE-AUDIT | `en progreso` en [critico-consolidado.md:75](../../programa/critico-consolidado.md) y en [decisoes-autonomas.md:45](../../programa/gates/decisoes-autonomas.md) | Bloquea aceptar la trilha de auditoría de acceso (existe `access_audit_log`) y la purga | CSO + Legal |
| G-COMMS-EMAIL-SMS | `abierto` en [decisoes-autonomas.md:31](../../programa/gates/decisoes-autonomas.md) ("sem provedor no stack-catalog nem cliente no código"). Divergencia: el repo ya tiene Gmail SMTP detrás de `EmailSender` (`apps/api/src/auth/email-sender.ts:70-110`; [stack-catalog.md:122](../../engineering/stack-catalog.md)) para verificación y recuperación | Bloquea aceptar el proveedor de correo (M2-3) | CEO (orçamento) y CTO |
| G-OBS-DASHBOARD | `abierto` en [gates/cluster-plataforma.md](../../programa/gates/cluster-plataforma.md). **Divergencia de registro:** el gate no aparece en [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md) (ausencia verificada 2026-12-11) | Bloquea métricas de acceso | CTO |
| ADR-001 (Better Auth + RLS) | `accepted`; implementación en E0 + CI ([ADR-001-multi-tenant-rls.md](../../architecture/adr/ADR-001-multi-tenant-rls.md)) | Marco de arquitectura | aceito |

Gates: [gates/README.md](../../programa/gates/README.md). Blueprint: [blueprint-tenant-rls.md](../../architecture/blueprint-tenant-rls.md).

## 3. Atores y permisos

Matriz de papel × acción. `✔` permitido, `✖` negado, `✔ propia` solo sobre la propia unidad/membership. Papeles de `roles.ts:6-25` (18 ids; `supervisor_seguridad` no tiene acciones en esta matriz y no accede a rutas M2, ver D-M2-6). Estado: **real** = enforcement en código; **planeado** = no existe. `platform_operator` aparece en la tabla como columna de comparación: su acceso a `/v1/platform/*` viene de `platform_role_grant`, no de `memberships`; `memberships_roles_check` (migración 0008, `schema.ts:139-140`) lista 13 ids y rechaza `supervisor_seguridad`, y `INVITABLE_ROLES` excluye `platform_operator` (`tenant/contracts-parity.test.ts:1`).

| Acción | platform_operator | director | admin_ph | accountant | consejo (presidente, consejero, tesorero, secretario) | revisor_fiscal | porteria | staff | residente | copropietario |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Login y sesión propia | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Listar memberships propias (`GET /v1/session/memberships`) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ propia |
| Cambiar copropiedad activa (`POST /v1/session/active-coproperty`) | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership |
| Ping de tenant con RLS (`GET /v1/tenant/ping`) | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership | ✔ si membership |
| Dashboard consejo (`GET /v1/council/dashboard-summary`, real: `apps/api/src/modules/council/handlers.ts:21-26`) | ✖ | ✖ | ✔ | ✔ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Invitar membership (real: `POST /v1/memberships/invitations`, `app.ts:382`); remover (planeado, M2-5) | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Rutas `/v1/platform/*` (real, bajo G-PLATFORM-ADMIN abierto; permiso por `platform_role_grant`, matriz de plataforma abajo) | ✔ según la matriz de plataforma | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

**Decisiones CEO 2026-12-10** (revocables por Julio; registradas aquí y en el PR de RBAC):

| Acción | director | accountant | staff | platform_operator |
| --- | --- | --- | --- | --- |
| Leer unidades (`GET /v1/units`; el catálogo también permite `admin_ph` y los cuatro papeles de consejo, `catalog.ts:678-686`) | ✔ | ✖ | ✔ | ✖ |
| Crear/editar unidades y importar (`POST/PATCH /v1/units`, `POST /v1/onboarding/imports`, `app.ts:446`) | ✔ | ✖ | ✖ | ✖ |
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
**US-4** Como administrador PH, quiero invitar y remover miembros con auditoría, para controlar el acceso (invitar: implementado, RN-15; remover: backlog M2-5).
**US-5** Como operador de plataforma, quiero acceder a la vista global con sesión de soporte auditada (implementado bajo G-PLATFORM-ADMIN abierto, RN-16; concesión de papeles: D-M2-7).

**RN-1** Toda ruta de dominio exige sesión válida; sin sesión responde 401 `unauthenticated` (`apps/api/src/tenant/errors.ts:13-17`; `guard.ts:60`).
**RN-2** Toda ruta de dominio exige header de copropiedad; ausente responde 400 `missing_coproperty_id` (`errors.ts:2-7`; `guard.ts:18`, `:64`). Inválido: `invalid_coproperty_id` 400 (`errors.ts:8-12`; `guard.ts:19`).
**RN-3** Sin membership en la copropiedad solicitada responde 403 `forbidden_coproperty` (`errors.ts:18-23`; `guard.ts:22`, `:39`). No revela si la copropiedad existe. Con vínculo de administradora no ACTIVE responde igual (RN-18).
**RN-4** Antes de cualquier consulta de dominio se fija el contexto RLS con `app.user_id`, `app.coproperty_id` y `app.management_company_id` (`apps/api/src/tenant/rls.ts:21-47`; ADR-001 "Tenant context").
**RN-5** Cada tabla de dominio tiene RLS con `coproperty_id` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`; `schema.ts:34-42` (helper `copropertyIsolation`), `:46-68` (`platformRoleGrants`)). Tabla nueva sin RLS es defecto de PR (ADR-001 Consecuencias).
**RN-6** Rol sin permiso por handler responde 403 `forbidden_role` (`errors.ts:139-143`; `modules/council/handlers.ts:21-26`). Un rol que no está en la lista de un handler no gana acceso por estar en `memberships`.
**RN-7** Login exige e-mail verificado: `requireEmailVerification: true` (`apps/api/src/auth/auth.ts:50`, verificado 2026-12-11). A versão anterior desta spec dizia `false`, e estava errada. Sem exceção por `country_code` e sem modo de aviso: conta sem e-mail verificado é bloqueada (D-M2-1, provisório, confirmar com CTO).
**RN-8** Retención de logs de acceso y sesión por `country_code` (pacote): [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-3). Valor padrão do produto e regra de purga em D-M2-2 (provisório, confirmar com asesor legal; não é parecer jurídico).
**RN-9** Mapeamento P-* → roles: decidido pelo CPO em [decisoes-cpo-2026-12-09.md](../../programa/decisoes-cpo-2026-12-09.md) (DC-1). Perfil P-* não é role; a autorização é por role em `memberships.roles[]` por copropiedad.
**RN-10** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) MFA por TOTP com códigos de backup, via plugin `two-factor` do Better Auth 1.7.30. Configurado em `apps/api/src/auth/auth.ts:94` (`twoFactor({ issuer: "GestiaPH" })`, `TWO_FACTOR_ISSUER` em `auth.ts:11`); endpoints do plugin em `/api/auth/two-factor/*` (`enable`, `verify-totp`, `verify-backup-code`, `disable`, `generate-backup-codes`, `get-totp-uri`). A ativação só vale depois de um código TOTP válido (`skipVerificationOnEnable` padrão `false`). Obligatorio para papeles de plataforma: `runAsPlatformOperator` responde 403 `mfa_required` se `user.two_factor_enabled` não for `true` (`apps/api/src/modules/platform/guard.ts:83-84`, depois da checagem do grant; erro em `apps/api/src/tenant/errors.ts:145-149`); vale também com dev auth. Opcional para papeles de tenant (sem checagem). Estado: implementado no backend e na UI web (`apps/web/src/auth/client.ts:2,7` com `twoFactorClient()`; `features/auth/pages/MfaPage.tsx:35-36` verifica TOTP e código de backup; `features/cuenta/pages/SeguridadPage.tsx:64,79,94` gera códigos de backup, ativa e verifica o TOTP). Falta teste automatizado da UI (T-24, M2-10).
**RN-11** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) SSO em duas fatias: (1) OIDC com `generic-oauth`, instalado e não configurado; (2) SAML sob demanda, que exige `@better-auth/sso`. Esse pacote **não está instalado**, e precisa de linha no [stack-catalog](../../engineering/stack-catalog.md) antes do uso. Estado: planejado.
**RN-12** (delegada 2026-12-10, [detalle](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) Papéis de plataforma: `superadmin`, `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`. Atualização (verificada 2026-12-11): `platform_support`, `platform_finance`, `platform_compliance` e `platform_sales` já estão em `roles.ts:7-11` e na constraint de `0041_platform_sales_crm.sql`; `superadmin` não existe em código. A matriz por papel está na seção 3 (D-M2-5, provisório, confirmar com CPO). Testes: T-14. Estado: implementado, exceto `superadmin`.
**RN-13** Recuperação de senha por e-mail: `sendResetPassword` em `apps/api/src/auth/auth.ts:53-68` usa o mesmo `EmailSender` da verificação (`sendPasswordResetEmail`, `apps/api/src/auth/email-sender.ts:20`, outbox `:32-39`, SMTP `:53-60`). Endpoints do Better Auth: `POST /api/auth/request-password-reset` (`email`, `redirectTo`), `GET /api/auth/reset-password/:token?callbackURL=` (redireciona ao web com `?token=`), `POST /api/auth/reset-password` (`newPassword`, `token`). Expiração do token: padrão da biblioteca (`resetPasswordTokenExpiresIn`, 3600 s na 1.7.30); token de uso único. O envio não é aguardado (recomendação da doc oficial contra timing attack) e a falha é registrada sem URL nem token. `revokeSessionsOnPasswordReset: true` (`auth.ts:69`) encerra as outras sessões. UI web existente: `/recuperar` (`RecoverPage.tsx:24`, `requestPasswordReset`) e `/restablecer` (`ResetPasswordPage.tsx:39`, `resetPassword`), rotas em `apps/web/src/features/auth/routes.ts`. **O que falta (M2-10):** política de recuperação (prazos, canais alternativos, conta sem acesso ao e-mail) e texto definitivo es-CO do e-mail (o texto em `auth.ts:57-62` é provisório, não cita prazo).
**RN-14** (D-M2-3, provisório, confirmar com CTO) Atributos de cookie de sessão explícitos em produção e teste que os verifica; ver seção 8 (Sessão).
**RN-15** (US-4) Convite de membership: só `admin_ph` cria; o token vale 7 dias e só o hash SHA-256 é guardado; aceite exige e-mail verificado e o mesmo e-mail do convite; `410 invitation_expired`, `409 membership_exists`; convite e aceite gravam `access_audit_log` com `country_code`. Remoção de membership (`DELETE /v1/memberships/:user_id`) não existe (M2-5). Testes: T-6, T-7.
**RN-16** (US-5) Sessão de suporte: só `platform_operator` e `platform_support`, com MFA, informam `coproperty_id` e motivo; a sessão e o evento `access.support_session.started.v1` gravam na mesma transação; só então o operador lê dados do tenant. Testes: T-9, T-17.
**RN-17** (D-M2-7, provisório, confirmar com CEO) `platform_role_grant` só é escrito pela conexão dona (`schema.ts:44-45`; seed `db/seed/modules/users.ts:150`); nenhuma rota concede ou revoga, e a concessão não gera auditoria. Regra provisória de produto: nenhum papel de plataforma é concedido sem aprovação escrita do CEO, e toda concessão e revogação deve gerar evento e linha de auditoria (entrega em M2-17; T-22).
**RN-18** Vínculo ACTIVE: um membership só dá escopo de administradora se `coproperty_management` tiver vínculo `ACTIVE` sem `ended_at` para o par (copropiedad, administradora). Sem vínculo, ou com `PENDING_ONBOARDING`, `SUSPENDED`, `TRANSFERRING` ou `TERMINATED`, `findDbMembership` devolve nulo e o guard responde 403 `forbidden_coproperty` (`tenant/guard.ts:85-94`; migração 0085; políticas `memberships_active_link_insert` e `_update`, `schema.ts:157-173`). Testes: T-23.

## 5. Modelo de datos

Tablas existentes (evidencia en repo). Todas con RLS salvo auth.

| Tabla | Columnas clave | Nulo | PII | Chave de tenant | Índices / unicidad | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| `management_companies` | id, legal_name, created_at; **sem `country_code` hoje** (planejado: valor do `country pack`) | no en claves | não | `management_company_id` (propia) | PK | `apps/api/src/db/schema.ts:73-79` |
| `coproperties` | id, management_company_id, nombre, **country_code** (char(2), nulo não, regra de jurisdição: moeda, documento, fiscal, retenção), created_at | no en claves | não | `coproperty_id` (propia), FK a administradora | PK | `schema.ts:91-102` (`country_code` em `:100`) |
| `memberships` | user_id, coproperty_id, management_company_id, roles text[] (`memberships_roles_check` com 13 ids) | no en claves | não (ligado a user) | `coproperty_id` (herda `country_code` de `coproperties`, sem coluna duplicada); `management_company_id` validado pelo vínculo ACTIVE (RN-18) | PK (user_id, coproperty_id); índice `memberships_coproperty_id_idx` | `schema.ts:120-175` (colunas `:131-133`; políticas restritivas `:157-173`); migração 0085 |
| `user` | id, email, name | no en claves | sim (email, nombre) | global (auth) | email único (`unique()`) | `apps/api/src/db/auth-schema.ts:7` |
| `session` | id, user_id, token, expires_at, ip_address, user_agent | no en claves | sim (IP, userAgent) | global (auth) | token único | `auth-schema.ts:28-29` (IP e user-agent) |
| `account` | user_id, provider, password hash | no en claves | sim (credencial, hash) | global (auth) | — | `auth-schema.ts` |
| `verification` | identifier, value, expires_at | no en claves | sim (token de verificación y de reset de contraseña) | global (auth) | — | `auth-schema.ts` |
| `platform_role_grant` | user_id, role (`platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`, `platform_sales`), granted_at | no en claves | sim (user_id) | global, sin `coproperty_id`; RLS `platform_role_grant_self_select` (usuario lee solo sus filas); escrita solo por la conexión dueña | PK (user_id, role); `platform_role_grant_role_check` | `schema.ts:46-68`; `0005_platform_role_grant.sql`; `0041_platform_sales_crm.sql` |
| `platform_support_session` | id, operator_user_id, coproperty_id, reason (10 a 500 caracteres), started_at, expires_at (TTL máximo 4 h) | no en claves | sim (operator_user_id) | `coproperty_id` sin FK (log append-only); `FORCE ROW LEVEL SECURITY`; insert exige grant `platform_operator` o `platform_support` y la coproperty del scope | PK id | `0022_platform_support_session.sql`; `0025_platform_support_session_read.sql`; `0081_platform_support_session_insert_guard.sql` |
| `coproperty_management` | id, management_company_id, coproperty_id, status (`PENDING_ONBOARDING`, `ACTIVE`, `SUSPENDED`, `TRANSFERRING`, `TERMINATED`), started_at, ended_at | no en claves | não | `coproperty_id` y `management_company_id`; insert solo por la conexión dueña; sin DELETE | índice único parcial `coproperty_management_one_active` | `schema.ts:676-729`; migraciones 0083, 0084 |
| `rate_limit` | id, key, count, last_request | no en claves | sim (la clave incluye IP) | global (auth) | `rate_limit_key_unique` | `db/auth-schema.ts:78-88`; `0028_auth_rate_limit.sql`; unicidad en 0085 |
| `two_factor` | id, user_id, secret, backup_codes, verified, failed_verification_count, locked_until | no en claves | sim (secreto TOTP y códigos, cifrados por el plugin) | global (auth) | índices `secret`, `user_id`; FK `user` cascade | `auth-schema.ts:90-104`; `0019_two_factor.sql` |

Migrations: `apps/api/db/migrations/0000_better_auth_core.sql` y `0001_tenant_rls.sql` (role `gestiaph_app` `0001:13-17`, grants `0001:18-19`); `meta/_journal.json` lista 68 entradas (2026-12-11; el directorio tiene 69 archivos `.sql`, dos con prefijo `0002_`); las dos citadas son las de base del tenant.

**Implementado (`0019`):** `user.two_factor_enabled` y tabla `two_factor` (`apps/api/db/migrations/0019_two_factor.sql`), columnas del schema del plugin (`better-auth/dist/plugins/two-factor/schema.mjs`). Tablas de auth sin grant a `gestiaph_app`.

**Implementado (`0010`, `0011`):** `membership_invitation` (`schema.ts:801-841`: coproperty_id, management_company_id, e-mail (PII), roles, `expires_at`, estado; solo hash del token; RLS; transiciones `pending -> accepted|expired` protegidas por trigger) y `access_audit_log` (`schema.ts:843-865`: user_id, coproperty_id, action, country_code obligatorio, ip_address (PII, nunca devuelta por la API), `details` jsonb (objeto o nulo), occurred_at; append-only por grants y trigger; sin FK en `user_id`; RLS `access_audit_log_tenant_isolation`). Acciones permitidas por `access_audit_log_action_check`: `coproperty.switch`, `invitation.create`, `invitation.accept` y las `vendor.*` de M43 (`tenant/audit.ts:6-17`). Retención en D-M2-2.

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

**Implementado:** `POST /v1/memberships/invitations` y `POST /v1/memberships/invitations/accept` (`app.ts:382-383`; admin_ph; 410 `invitation_expired`; 409 `membership_exists`; identidad divergente responde 404 `invitation_not_found`, igual que un token desconocido) y las 30 rutas `/v1/platform/*` (`catalog.ts:1084-1340`, matriz en la sección 3). Planeado: `DELETE /v1/memberships/:user_id` (M2-5) y las rutas de concesión y revocación de `platform_role_grant` (M2-17); ninguna es escritura financiera ni de pago, por lo que `Idempotency-Key` no aplica.

## 7. Eventos

**Existente:** `access.support_session.started.v1` (`SUPPORT_SESSION_STARTED`, `apps/api/src/modules/platform/handlers.ts:18`). Productor: `POST /v1/platform/support-sessions` (`handlers.ts:112-160`), que escribe el evento en `event_store` en la misma transacción que la sesión de soporte (ADR-024). Consumidor: auditoría de plataforma, lectura por `GET /v1/platform/compliance/support-sessions` (rol `platform_compliance`). Prueba: `modules/platform/platform.test.ts:140` (201, operador enmascarado y evento escrito) y `:86` (sin MFA no deja evento). Invitaciones y cambio de copropiedad no emiten eventos: auditan en `access_audit_log` (T-6, T-7).

**Planeado:** `membership.granted`, `membership.revoked`, `session.coproperty_switched`, `auth.login_failed`, `access.platform_role.granted.v1` y `.revoked.v1` (D-M2-7, M2-17, consumidor: `GET /v1/platform/compliance/support-sessions` ampliado o un listado de auditoría de plataforma), `access.platform_listing.viewed.v1` (D-M2-8, M2-20). Productor: API. Consumidor: `access_audit_log` (outbox). Payload mínimo: `user_id`, `coproperty_id`, `actor_id`, `occurred_at`, `request_id`; sin e-mail ni IP en el payload (ver NFR). Entrega: outbox (sin MQTT en este módulo).

## 8. Requisitos no funcionales

- **Núcleo reaproveitável (qualquer país LATAM, exceto Brasil (fora do sistema, D-O1)):** timestamps em UTC; apresentação na zona horaria e no locale do `country pack` (campos `timezone` e `locale`, [multi-pais §4](../../architecture/multi-pais-nucleo-y-adaptadores.md)); textos ao usuário com chave de tradução, sem texto fixo de país; retenção, autoridade de proteção de dados e regras de verificação de identidade lidas do pacote por `country_code`.
- **Específico Colômbia (pacote `CO`, `status` `ativo` ou `planejado`):** zona `America/Bogota`; locale `es-CO`; mensagem de exemplo «No tienes permiso para ver esta copropiedad. Solicita acceso al administrador.» (ADR-001); Habeas Data e retenção de logs `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-3); autoridade de proteção de dados `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Nenhum desses valores fica no código do núcleo.
- **Sessão:** duração 7 días (`auth.ts:85`); cookie com prefixo `gestiaph` (`auth.ts:110`) (nome de produto, não de país). Cookies HTTP-only e rotação de refresh (ADR-001): verificado em 2026-12-11 contra `auth.ts`, resultado em D-M2-3. Existe: `cookiePrefix` (`auth.ts:110`), `crossSubDomainCookies.enabled: false` (`auth.ts:111-113`), `disableOriginCheck: false` e `disableCSRFCheck: false` (`auth.ts:116-117`), `requireTrustedOrigin` (`auth.ts:25-32`), renovação por `updateAge` de 1 dia (`auth.ts:86`) e `cookieCache` de 5 min (`auth.ts:87-90`), que não atrasa a revogação porque os guards de tenant, de plataforma, a macro de sessão e as rotas de sessão leem a sessão com `disableCookieCache: true` (`tenant/guard.ts:55-58`, `modules/platform/guard.ts:21`, `auth/session.ts:7`, `tenant/routes.ts:79`, `:150`, `tenant/invitations.ts:144`; T-21). **Falta** (backlog M2-11): (a) `advanced.useSecureCookies` e `advanced.defaultCookieAttributes` (`httpOnly: true`, `sameSite: "lax"`, `secure` em produção) explícitos; hoje valem os padrões da biblioteca, não verificados no repo (M2-11 os torna explícitos); (b) `auth/http-flows.test.ts:70-77` já verifica `HttpOnly` e `SameSite=Lax` no `Set-Cookie` do login; falta a verificação de `Secure` em produção e o teste da configuração explícita; (c) o `updateAge` estende a expiração, mas o token da sessão não é rotacionado: a rotação de token fica fora desta fase, e `revokeSessionsOnPasswordReset` (`auth.ts:69`) cobre a troca de credencial; (d) uma sessão revogada é rejeitada na hora nas rotas de tenant e de plataforma (`tenant/guard-revocation.test.ts:116`, `:120`).
- **Auditoria:** `access_audit_log` imutável (append-only por grants e trigger), com `country_code` da copropiedad en cada registro (`schema.ts:843-865`; `0010_m2_invitations_audit.sql`); aceitação do gate G-COMPLIANCE-AUDIT segue `en progreso`.
- **Segurança:** segredos e tokens fora de logs; sem tokens em `localStorage` (blueprint, seção de web).
- **Rate limit:** implementado em `apps/api/src/auth/auth.ts:13-19` (`AUTH_RATE_LIMIT_RULES`: `/sign-in/email` 5 por 900 s, `/sign-up/email` 5 por 900 s, `/request-password-reset` 3 por 900 s, `/two-factor/*` 5 por 300 s) e `:99-105` (armazenamento `database`, tabela `rate_limit`, compartilhada entre instâncias; regra global 100 por 60 s). Ligado fora de `NODE_ENV=test` (`auth.ts:36`). Teste: T-25. Rotas públicas de M43 têm quota própria (`security/public-rate-limit.ts`).
- **Vazamento entre tenants:** teste de fuga cross-tenant como merge blocker (G-TENANT). Estado: job de CI existe (job `Tenant RLS (Postgres)`, `.github/workflows/ci.yml:199-262`; job `API tests` em `ci.yml:52`, `TEST_DATABASE_URL` em `ci.yml:84`). O registro canônico diz que o job é exigido pela branch protection de `main` ([decisoes-autonomas.md:19](../../programa/gates/decisoes-autonomas.md)); o repo não mostra a configuração (D-M2-4).

## 9. Estado real en el repo (evidencia)

**Real:**
- Better Auth con Drizzle/pg, e-mail y contraseña, verificación de e-mail obligatoria (`apps/api/src/auth/auth.ts:50`), revocación de sesiones al restablecer la contraseña (`auth.ts:69`) y limite de taxa (`auth.ts:13-19`, `:99-105`). Diseño en [ADR-025](../../architecture/adr/ADR-025-better-auth-ponta-a-ponta.md).
- Recuperação de senha y MFA (TOTP + backup codes): `auth.ts:53-69`, `:94`; tabela `two_factor` (`0019_two_factor.sql`); MFA obligatorio para papeles de plataforma en `apps/api/src/modules/platform/guard.ts:83-84`.
- Proveedor de correo: Gmail SMTP detrás de `EmailSender` (`apps/api/src/auth/email-sender.ts:70-110`), con fallo de arranque en producción sin credenciales (`auth/auth.test.ts:35`, `:48`; `auth/email-sender.test.ts:36`).
- UI web: cliente `apps/web/src/auth/client.ts:2,7`; páginas `features/auth/pages/{LoginPage,SignUpPage,RecoverPage,ResetPasswordPage,MfaPage,InvitationPage}.tsx`, rutas `/entrar`, `/registro`, `/recuperar`, `/restablecer`, `/mfa`, `/invitacion` (`features/auth/routes.ts`); `features/cuenta/pages/SeguridadPage.tsx`; `features/plataforma/pages/PlataformaPage.tsx`. Pruebas web existentes: `features/auth/safe-next.test.ts` y `features/auth/sign-in-outcome.test.ts`; no hay prueba de las páginas de reset, de segundo factor ni de seguridad (T-24).
- Macro de sesión: `apps/api/src/auth/session.ts:4-12`.
- Roles (18 ids): `apps/api/src/auth/roles.ts:6-25`; `COUNCIL_SHELL_ROLES` `:52-57`; `FISCAL_OVERSIGHT_ROLES` `:59-62`; `hasAnyRole` `:64-70`; `hasCouncilShellAccess` `:72-74`.
- Guard: `apps/api/src/tenant/guard.ts:10-47` (dev `:13-30`; producción `:32-47`); `resolveSessionCaller` `:52-67`; `findDbMembership` con vínculo ACTIVE `:85-94`.
- Errores: `apps/api/src/tenant/errors.ts:2-23` (cabecera, sesión y copropiedad), `:139-149` (`forbidden_role`, `mfa_required`).
- RLS: `apps/api/src/tenant/rls.ts:21-47`; migrations `0001_tenant_rls.sql`, `0085_membership_active_link_scope.sql`.
- Esquema con RLS: `apps/api/src/db/schema.ts` (secciones 5 y 11).
- Rutas: `apps/api/src/app.ts:368-385`, `:382-383` (convites), `:572` y siguientes (`/v1/platform/*`), `:623-624`; `apps/api/src/tenant/routes.ts:64-238`.
- Convites y auditoría: `apps/api/src/tenant/invitations.ts` (envío de e-mail `:106`), `apps/api/src/tenant/audit.ts:6-17`.
- Papeles de plataforma y sesión de suporte: `apps/api/src/modules/platform/handlers.ts:18`, `:112-160`; guard `apps/api/src/modules/platform/guard.ts:45-47`, `:82-84`.
- Handler consejo: `apps/api/src/modules/council/handlers.ts:15-42`.
- Seed: punto de entrada `apps/api/src/db/seed.ts:1-3`, registro en `apps/api/src/db/seed/index.ts` y un archivo por módulo en `apps/api/src/db/seed/modules/` (`memberships.ts`, `users.ts`, `tenants.ts`, `residents.ts`); exige `SEED_DEV_PASSWORD` (`apps/api/src/db/seed/context.ts:12-14`), sin credenciales en el código; el `platform_role_grant` del dueño sale de `db/seed/modules/users.ts:150`.

**Fixture (no es producto):**
- `apps/api/src/tenant/dev-store.ts:1-121`: IDs DEV (`:4-18`), usuarios ALPHA a KAPPA, memberships en memoria (`:20-82`), `activeSessions` (`:84`).
- Dev auth por header `x-dev-user-id` solo con `GESTIAPH_E0_DEV_AUTH === "1"` (`apps/api/src/tenant/auth-dev.ts:1-24`).

**Parcial:**
- Las suites con base de datos (`tenant-rls.test.ts:62`, `auth/auth.test.ts:68`, `auth/http-flows.test.ts:14`, `auth/recovery-mfa.test.ts:42`, `modules/platform/platform.test.ts:17`, `platform-roles-db.test.ts:12`, `finance-routes-http.test.ts:20`, `openapi/route-cross-tenant.test.ts:90`, `tenant/invitations.test.ts:171`, `guard-revocation.test.ts:89`, `membership-scope-rls.test.ts:87`, `auth/rate-limit.test.ts:16`) usan `describe.skipIf` sin `TEST_DATABASE_URL`. En CI no se saltan: `apps/api/test/preload.ts:20-27` lanza error si `REQUIRE_DB=1` y falta la variable (`.github/workflows/ci.yml:132`, `:257-258`). Fuera de CI, sin variable, corren solo las pruebas sin base de datos.
- `apps/api/src/tenant/tenant-guard.test.ts` corre con dev auth; cubre 403 cross-tenant (`:24-37`), ping (`:39-51`), active-coproperty (`:53-77`, `:79-93`).

**Ausente:**
- Remoción de membership (`DELETE /v1/memberships/:user_id`): M2-5.
- Rutas y proceso de concesión y revocación de `platform_role_grant`, y su auditoría: D-M2-7, M2-17.
- `superadmin` (D-M2-5 no lo crea).
- Prueba automatizada de las páginas web de reset, segundo factor y seguridad de la cuenta: T-24, M2-10.
- Skeleton: `apps/api/db/migrations/0001_tenant_rls_skeleton.sql` foi removido pelo commit `602c6c5` (M2-8 concluído).

## 10. Testes

**Convenção:** `[DB]` marca testes dentro de `describe.skipIf(!TEST_DATABASE_URL)` (ou equivalente). Em CI eles rodam: `apps/api/test/preload.ts:20-27` lança erro se `REQUIRE_DB=1` e falta a variável (`.github/workflows/ci.yml:132`, `:257-258`). Fora de CI, sem a variável, eles pulam. `spec-only` marca o que não tem teste; cada `spec-only` aponta o item de backlog dono.

| ID | Verifica | Liga a | Defeito plausível que falharia | Arquivo |
| --- | --- | --- | --- | --- |
| T-1 | Contexto A no lê filas de B; insert en B falla; sin contexto, cero filas | RN-4, RN-5, US-2 | Tabla sin RLS o policy mal escrita | `tenant/tenant-rls.test.ts:62` [DB]; A a B de M2 también en `tenant/invitations.test.ts:348` [DB] (invitaciones y auditoría) y `tenant/membership-scope-rls.test.ts:164-237` [DB] (memberships) |
| T-2 | Header B con membership solo en A devuelve 403 sin fugar datos | RN-3, US-2 | Guard que confía en header | `tenant/tenant-guard.test.ts:24-37` (dev auth, sin base de datos) |
| T-3 | Login sin e-mail verificado se rechaza | RN-7 | Cuenta falsa con membership | Config `auth/auth.ts:50`; `auth/auth.test.ts:101-108` (`EMAIL_NOT_VERIFIED`) [DB]; en CI no salta (`REQUIRE_DB`) |
| T-4 | Cada handler com dados por papel responde 403 `forbidden_role` aos papéis negados na seção 3. **Cobertos (arquivo:linha):** `GET /v1/council/dashboard-summary` negado a `residente` (`modules/council/council-routes.test.ts:86`) e `porteria` (`:99`); `director` não vota aprovação (`modules/ceo-decisions-2026-12-10.test.ts:42`); `porteria` não atualiza tarefa (`:50`); `residente` não lista tarefas (`:57`); `staff` não cria unidade (`:64`), não cria reserva (`:71`) e não atribui tarefa (`:84`); `accountant` não vota (`:92`), não atualiza tarefa (`:99`) e não escreve unidades (`:106`); `porteria` não cria nem edita unidade, `consejo` não cria pessoa nem coeficiente (`modules/directorio/read-roles.test.ts:69`, `:78`, `:93`, `:106`). **Sem teste (spec-only):** `platform_operator`, `director`, `staff` e `copropietario` no dashboard do consejo; `accountant` e `platform_operator` na leitura de `GET /v1/units`, `/v1/common-areas`, `/v1/reservations` e `/v1/workforce/tasks`; `platform_operator` na escrita dessas rotas; `accountant` em `POST /v1/reservations`; `copropietario` e `residente` na escrita de unidades. Cobertura dos faltantes: backlog M2-16 | RN-6 | Handler sem checagem de papel | Parcialmente com arquivo (lista acima); o restante é spec-only até M2-16 |
| T-5 | Sin `GESTIAPH_E0_DEV_AUTH=1`, header `x-dev-user-id` no autentica | RN-1 | Fixture activa en producción | `dev-auth.test.ts` (401 con flag ausente, `0`, `true`) |
| T-6 | Cambio de copropiedad activa exige membership y registra auditoría (`coproperty.switch`, `access_audit_log`, append-only) | US-3, RN-3 | Cambio sin membership; auditoría faltante | `tenant/invitations.test.ts` (403 sin fila de auditoría; fila con país y actor). Gap: ruta dev (`GESTIAPH_E0_DEV_AUTH=1`) no audita; web no llama `/v1/session/active-coproperty`; retención [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-3) [DB] |
| T-7 | Invitación expirada/usada/de otro e-mail/sin e-mail verificado no crea membership; creación solo `admin_ph`; token solo como hash SHA-256 | US-4, RN-7 | Invitación reusable; token en claro | `tenant/invitations.test.ts`; `tenant/contracts-parity.test.ts`. Envío de e-mail en `tenant/invitations.ts:106` (`sendInvitationEmail`); TTL 7 días provisional [DB] |
| T-8 | 2FA: activar exige TOTP válido; login con MFA activo pide segundo factor (`twoFactorRedirect`); código de respaldo vale una vez; desactivar | RN-10 (D-2) | Activación sin verificación; código de respaldo reutilizable | `auth/recovery-mfa.test.ts:142` (`MFA: enabling needs a valid TOTP, ...`) [DB] |
| T-9 | Papel de plataforma con grant y sin MFA recibe 403 `mfa_required` y la sesión de soporte no deja evento. **Cubiertos:** `platform_operator` en el listado (`modules/platform/platform.test.ts:80`) y en la sesión de soporte (`:86`) [DB]; `platform_finance` en toda ruta `finance/*` (`modules/platform/finance-routes-http.test.ts:131`) [DB]. **spec-only:** `platform_support`, `platform_compliance` y `platform_sales` sin MFA, y la orden grant antes de MFA para papeles sin grant; cobertura en M2-13, que T-14 reúne como criterio | RN-10 (D-2) | Ruta de plataforma sin segundo factor | Ver cubiertos; faltantes en M2-13 |
| T-10 | Reset de contraseña: e-mail con enlace; token válido cambia la contraseña; token reusado → 400 `INVALID_TOKEN` sin eco del token; e-mail desconocido responde igual y no envía | RN-13 | Token reutilizable; enumeración de cuentas | `auth/recovery-mfa.test.ts:102`, `:133`; `auth/email-sender.test.ts` (SMTP) [DB]; el texto es-CO que cita el plazo de 1 hora es spec-only (T-31, M2-10) |
| T-11 | Login sin e-mail verificado es bloqueado (`EMAIL_NOT_VERIFIED`), sin modo de aviso | RN-7 (D-M2-1) | Cuenta falsa con acceso | Mismo test de T-3: `auth/auth.test.ts:101-108` [DB] |
| T-12 | `Set-Cookie` del login trae `HttpOnly` y `SameSite=Lax` | RN-14 (D-M2-3) | Cookie legible por script | `auth/http-flows.test.ts:70-77` [DB] |
| T-13 | Checks obligatorios en `main`: `Repo + Graphify`, `API tests`, `Tenant RLS (Postgres)`, `Docker build` | RN-5 (D-M2-4) | Merge con RLS roto | Verificación manual: `gh api repos/jcafeitosa/GestiaPH/branches/main/protection` (M2-12). **No detecta regresión:** nada en CI falla si la protección de `main` se retira; es evidencia puntual |
| T-14 | Cada ruta de `/v1/platform/*` responde 403 `forbidden_role` a cada papel fuera de la matriz de la sección 3, **por ruta y por papel**, incluida `contact-reveal` (solo `platform_sales`); con grant y sin MFA, 403 `mfa_required`; sin grant, 403 `forbidden_role` | D-M2-5, RN-10, RN-12 | Papel de plataforma hereda acceso u orden grant/MFA invertida | Parcial: `modules/platform/platform-roles-db.test.ts:53-65` [DB] (finance, support y compliance negados en rutas del operador) y `finance-routes-http.test.ts:131` [DB]; la matriz completa ruta por papel es spec-only (M2-13) |
| T-15 | Ruta de dominio sin sesión responde 401 `unauthenticated`; sin header de copropiedad, 400 `missing_coproperty_id`; header inválido, 400 `invalid_coproperty_id` | RN-1, RN-2 | Ruta sin guard | `openapi/route-cross-tenant.test.ts:110` (inválido), `:118` (ausente) [DB]; 401: `tenant/tenant-guard.test.ts:97` (sin dev auth) y `modules/platform/platform.test.ts:59` [DB] |
| T-16 | Prazos de retenção: `access_auth_log` 12 meses, `security_audit` 5 anos; registro sob `legal hold` não vence | RN-8, D-M2-2 | Purga que apaga registro retido | Prazos: `compliance/compliance.test.ts:9`, `:16`; `legal hold`: pendente (M2-14) |
| T-17 | Sesión de soporte: 201 con operador enmascarado y evento escrito; sin MFA no deja evento; `platform_finance` y `platform_compliance` no pueden iniciarla. **spec-only:** `platform_support` sí puede iniciarla (solo el catálogo `catalog.ts:1337` y la política `0081` lo permiten; ningún test lo prueba) | RN-16, US-5 | Sesión sin auditoría; regresión que niegue a `platform_support` | `modules/platform/platform.test.ts:86`, `:140` [DB]; `platform-roles-db.test.ts:53`, `:62` [DB]; `platform_support` en M2-13 |
| T-18 | Mapa P-* para roles: cada perfil P-* resolve só os papéis do DC-1 e nenhum perfil vira papel | RN-9, D-5 | Residente e copropietario confundidos | Pendente (M2-4) |
| T-19 | SSO (RN-11): sem `@better-auth/sso` instalado e sem `generic-oauth` configurado, as rotas de SSO e OAuth genérico não respondem 200 | RN-11 | SSO ativo sem decisão | Pendente (M2-15) |
| T-20 | Com `NODE_ENV=production`, `Set-Cookie` do login traz `Secure`, `HttpOnly` e `SameSite=Lax`, e `auth.ts` declara `advanced.useSecureCookies` e `advanced.defaultCookieAttributes` | RN-14 (D-M2-3) | Cookie de sessão trafegando sem TLS | spec-only até M2-11 |
| T-21 | Una sesión revocada recibe 401 `unauthenticated` en el acto, sin esperar el `cookieCache` de 5 min | RN-1, D-M2-3 | Guard que usa la caché de cookie | `tenant/guard-revocation.test.ts:116`, `:120` [DB] |
| T-22 | La concesión y la revocación de un papel de plataforma escriben el evento `access.platform_role.granted.v1` o `access.platform_role.revoked.v1` en la misma transacción, con actor y aprobador; sin aprobación registrada no se concede | RN-17, D-M2-7 | Papel de plataforma concedido sin rastro | spec-only (M2-17) |
| T-23 | Vínculo ACTIVE: un membership no da alcance de administradora sin vínculo `ACTIVE` sin `ended_at`. Cubiertos: sesión X no agrega membership con administradora sin vínculo (`tenant/membership-scope-rls.test.ts:164`), vínculo `PENDING_ONBOARDING` (`:188`) y `SUSPENDED` (`:196`) no dan alcance, vínculo ACTIVE sí (`:204`); `findDbMembership` con ACTIVE da membership y sin vínculo, `PENDING_ONBOARDING`, `SUSPENDED` o sin membership devuelve nulo (`:321-338`). **spec-only:** `TRANSFERRING` y `TERMINATED` (M2-18) | RN-18, RN-3 | Membership que da alcance con vínculo suspendido o terminado | `tenant/membership-scope-rls.test.ts:87` [DB]; faltantes en M2-18 |
| T-24 | Páginas web de recuperación (`/recuperar`, `/restablecer`), segundo factor (`/mfa`) y seguridad de la cuenta (`/cuenta/seguridad`): flujo feliz y error por página | RN-10, RN-13 | Página que no envía el código o muestra el token | spec-only: hoy solo `apps/web/src/features/auth/safe-next.test.ts` y `sign-in-outcome.test.ts` (M2-10) |
| T-25 | Límite de taxa en auth: la regla de `/sign-in/email` es más estricta que la global, 429 tras intentos repetidos y contador en la tabla `rate_limit` | `auth.ts:13-19`, `:99-105` | Límite en memoria por proceso o ausente | `auth/rate-limit.test.ts:42`, `:47`, `:62` [DB]. **spec-only:** `/sign-up/email`, `/request-password-reset` y `/two-factor/*` (M2-19) |
| T-26 | Producción sin credenciales de Gmail no arranca; con credenciales arranca | RN-7, D-3 | Producción sin proveedor de correo | `auth/auth.test.ts:35`, `:48`; `auth/email-sender.test.ts:30`, `:36` |
| T-27 | `DELETE /v1/memberships/:user_id`: solo `admin_ph`; 404 sin membership; escribe auditoría en la misma transacción; no toca otra copropiedad | RN-15, US-4 | Remoción sin rastro o entre tenants | spec-only (M2-5) |
| T-28 | `GET /v1/platform/coproperties` escribe el evento `access.platform_listing.viewed.v1` sin datos personales | D-M2-8 | Listado global sin trazabilidad | spec-only (M2-20) |
| T-29 | El núcleo de auth y tenant no contiene constantes de país (`CO`, `America/Bogota`, `es-CO` solo vienen del `country pack`) | multi-país §4, M2-9 | País cableado en el núcleo | spec-only (M2-9) |
| T-30 | Aislamiento por tenant en MQTT (ACL por `coproperty_id`) y, si Redis entra, prefijo por `coproperty_id` | M2-7 | Fuga cross-tenant por canal o caché | MQTT: `tenant/mqtt-cross-tenant.test.ts` y `tenant/mqtt-isolation.test.ts` (job `mqtt-tenant`, `ci.yml:395`, `:457`); Redis: spec-only, el código no lo usa |
| T-31 | El texto es-CO del e-mail de reset cita el plazo de 1 hora | RN-13, D-M2-9 | Texto sin plazo | spec-only (M2-10) |
| T-32 | `supervisor_seguridad`: o se graba en `memberships` (si el CPO lo confirma como papel de tenant) o se retira del catálogo de tenant | D-M2-6 | Papel que no puede grabarse en la base de datos | spec-only (M2-21) |

## 11. Debate y decisiones

**Debate simulado con la equipe completa.** Una línea por papel. Debate no es decisión del CEO.

| Papel | Posición | Objeción o condición |
| --- | --- | --- |
| CEO | Autoridad del programa; no decide solo. Pide que G-TENANT tenga un estado único (D-1). | D-1, D-2 y D-4 aceptadas; D-M2-7 (concesión de papeles de plataforma) pendiente del CEO. |
| CTO | Test de fuga RLS como merge blocker; nada en producción sin G-TENANT. | Dev-store no sale de dev; verificación de e-mail (D-3). |
| SD | Contexto de identidad y tenant en una sola capa (guard + RLS). | Handlers no deben repetir la lógica de membership. |
| SA | Caminho único de escrita de membership. | Invitaciones y remoción pasan por servicio único. |
| DP | Autorización centralizada, no por handler. | Matriz de rol × ruta en un solo lugar (hoy `modules/council/handlers.ts:21-26`). |
| CPO | Mapeo P-* → roles antes de E1. | Sin mapeo, residente y copropietario se confunden (Q-1). |
| CFO | Sin impacto directo; el acceso de tesorero y revisor fiscal a finanzas depende de M9/M32. | Acceso financiero debe citar el módulo dueño. |
| COO | Provisionamiento de admin_ph y contador es operación, no autoservicio. | Invitación solo por `admin_ph` (implementado, RN-15). |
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
| D-3 | Verificación de e-mail obligatoria antes de membership. Decisión del dueño: exigir. Implementado en `59e4c37` (`EMAIL_NOT_VERIFIED`). El proveedor existe (Gmail SMTP, `email-sender.ts:70-110`); falta credenciales en staging, titularidad de la cuenta (ADR-018) y G-COMMS-EMAIL-SMS (M2-3). | ADR-001; backlog M2-3 | decidido (dueño); proveedor en M2-3, confirmar con CTO |
| D-4 | Roles de plataforma: `superadmin` (docs) vs `platform_operator` (`roles.ts:7`) vs `platform_support/finance/compliance` (`dashboard-plataforma-saas.md:40-46`). | [mapa-dashboards-completo.md:42](../../programa/mapa-dashboards-completo.md), [dashboards-personas.md:26](../../programa/dashboards-personas.md) | CEO 2026-12-10: `superadmin` mais `platform_support`, `platform_finance` e `platform_compliance`; aceita (delegada, 2026-12-10); dono separou em `support`, `finance`, `compliance` (`decisoes-do-dono-2026-12-09.md:54`); matriz pendente do dono · **Delegada 2026-12-10:** matriz de cinco papéis (`superadmin`, `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`); mantém `platform_operator` ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-5 | Mapeo P-* → roles. | personas-consejo-roles-rbac.md | decidido (CPO): [DC-1](../../programa/decisoes-cpo-2026-12-09.md) |
| D-6 | Brasil (`BR`) fora do sistema (D-O1). Nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |
| D-7 | SSO corporativo (SAML/OIDC) para administradoras e consejos: não há requisito nas fontes; corte explícito deste módulo. | sem fonte nas fontes do programa [INFERÊNCIA] | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): SSO em duas fatias, OIDC primeiro e SAML depois |

**Decisões novas (ordem do CEO 2026-12-11: decidir as perguntas abertas, padrão mais conservador e reversível). Todas provisórias. Não são parecer jurídico.**

| ID | Decisão | Evidência | Estado |
| --- | --- | --- | --- |
| D-M2-1 (fecha Q-2) | Conta sem e-mail verificado é **bloqueada**, não avisada: sem sessão e sem membership. Sem exceção por país. Relaxar exige nova decisão. | `apps/api/src/auth/auth.ts:50` (`requireEmailVerification: true`); `auth.ts:73` (`autoSignInAfterVerification: false`); invitação exige e-mail verificado (T-7) | provisório, confirmar com CTO |
| D-M2-2 (fecha Q-3) | **Estado real:** `apps/api/src/compliance/retention.ts:14-15` fija `access_auth_log` en 12 meses y `security_audit` en 5 años (decisión del coordinador 2026-12-10, PA-31; pruebas `compliance/compliance.test.ts:9`, `:16`); la resolución jurídica registra el mismo 12 meses. **No existe** purga (`schema.ts:799` y `0010_m2_invitations_audit.sql:3` dicen "No purge job exists"; `retention_purge` es solo un código en `JOB_CODES`, `modules/platform/ops.ts:28`), **ni** `legal hold`, **ni** parámetro por país. **Decisión (patrón conservador):** vale el valor del código, 12 meses para registro de acceso y sesión (IP, user-agent) y 5 años para auditoría de seguridad; reemplaza el 365 días propuesto antes y no crea un segundo estándar. Regla de producto: registro ligado a incidente o reclamación se retiene hasta el cierre más la prescripción (5 o 10 años, Ley 791/2002 art. 8, [resolucoes-juridicas-retencao-2026-12-10.md:15](../../programa/resolucoes-juridicas-retencao-2026-12-10.md)). **Diferencia con el código (backlog M2-14):** (a) mover `RETENTION_MONTHS` a parámetro del `country pack`; (b) `legal hold` que impida purgar registros retenidos; (c) job de purga detrás de flag apagada, que solo se habilita con el `legal hold` y la revisión jurídica. Mientras M2-14 no exista, nada se purga. | `apps/api/src/compliance/retention.ts:14-15`; `compliance/compliance.test.ts:9,16`; `apps/api/src/db/schema.ts:799`; `apps/api/db/migrations/0010_m2_invitations_audit.sql:3`; `apps/api/src/modules/platform/ops.ts:28` | provisório, confirmar com asesor legal |
| D-M2-3 (fecha Q-4) | Atributos de cookie explícitos em produção (`httpOnly`, `sameSite: lax`, `secure`) com teste de `Set-Cookie` (já existe para `HttpOnly` e `SameSite=Lax`: `auth/http-flows.test.ts:70-77`; falta `Secure` em produção); rotação de token da sessão **fora desta fase**; `cookieCache` de 5 min não atrasa a revogação, porque os guards leem a sessão com `disableCookieCache: true` (T-21). Detalhe na seção 8. | `apps/api/src/auth/auth.ts:84-91` (sessão), `:109-120` (cookies, CSRF, origem); `tenant/guard.ts:55-58` | provisório, confirmar com CTO |
| D-M2-4 (fecha Q-5) | O registro canônico dá G-TENANT como `cumplido` e o job de RLS como exigido pela proteção de `main` ([decisoes-autonomas.md:19](../../programa/gates/decisoes-autonomas.md)); esta spec adota esse estado. O repo não mostra a configuração (`docs/specs/infra-ci-deploy.md:93` pede a verificação). Lista completa de checks obrigatórios, conforme `docs/ops/merge-queue.md:14`: `Repo + Graphify`, `API tests`, `Tenant RLS (Postgres)`, `Docker build` e, quando existir, `migration-queue` (o job existe em `ci.yml:489`); todos devem rodar também em `merge_group`. `Contracts tests` e `mqtt-tenant` (`ci.yml:135`, `:395`) rodam no CI mas não constam da lista de `merge-queue.md`: fora do recorte desta decisão. O nome do job é `Tenant RLS (Postgres)` (`ci.yml:199-200`), não `tenant-rls`. Evidência pendente: saída de `gh api repos/jcafeitosa/GestiaPH/branches/main/protection`, a cargo do admin do repo. | `.github/workflows/ci.yml:52,199-200,489`; `docs/ops/merge-queue.md:14`; `docs/programa/gates/decisoes-autonomas.md:19` | provisório, confirmar com CTO (evidência de proteção pelo admin do repo) |
| D-M2-5 (fecha a matriz de D-4) | Matriz de papéis de plataforma da seção 3, derivada do catálogo de rotas; negar por padrão; `superadmin` não é criado; `platform_sales` entra. | `apps/api/src/openapi/catalog.ts:1084-1340`; `apps/api/src/auth/roles.ts:7-11`; `apps/api/db/migrations/0041_platform_sales_crm.sql`; `apps/api/src/modules/platform/guard.ts:45-47` | provisório, confirmar com CPO (e com o CEO sobre `superadmin`) |
| D-M2-6 (papel sem rota M2) | `supervisor_seguridad` (`roles.ts:21`) existe entre os 18 papéis e não tem ação própria na matriz da seção 3: não acessa rota do M2; o acesso dele vem das rotas dos módulos donos (M21). Negar por padrão neste módulo. `memberships_roles_check` (`schema.ts:139-140`) lista 13 ids e rejeita `supervisor_seguridad`: o papel não pode ser gravado em `memberships` no banco (M2-21, T-32). | `apps/api/src/auth/roles.ts:21` | provisório, confirmar com CPO |
| D-M2-7 (lacuna de concesión) | **Lacuna:** `platform_role_grant` solo lo escribe la conexión dueña (`schema.ts:44-45`; seed `db/seed/modules/users.ts:150`); ninguna ruta concede ni revoca y la concesión no deja auditoría, mientras estos papeles acceden a datos de todos los tenants con sesión de soporte. **Regla provisional (conservadora y reversible):** (a) ningún papel de plataforma se concede ni se revoca sin aprobación escrita del CEO; (b) ningún papel de plataforma concede papeles de plataforma: la escritura queda con la conexión dueña, por un procedimiento de dos aprobaciones (CEO y CTO); (c) cada concesión y revocación escribe en la misma transacción un evento `access.platform_role.granted.v1` o `.revoked.v1` con actor, aprobador, papel y usuario destino (sin e-mail). Entrega en M2-17, prueba T-22. | `apps/api/src/db/schema.ts:44-68`; `apps/api/src/db/seed/modules/users.ts:150`; ausencia de ruta: `catalog.ts:1084-1340` no tiene ruta de concesión | provisório, confirmar com CEO |
| D-M2-8 (auditoría del listado) | `GET /v1/platform/coproperties` hoy no escribe evento (`modules/platform/handlers.ts:24-26`, G-COMPLIANCE-AUDIT abierto). Decisión provisional: auditarlo con el evento `access.platform_listing.viewed.v1`, solo metadatos (actor, rol, filtros, `occurred_at`), sin datos personales. Entrega en M2-20, prueba T-28. | `apps/api/src/modules/platform/handlers.ts:24-26` | provisório, confirmar com CSO |
| D-M2-9 (política de recuperación) | Política provisional de recuperación de contraseña: token de 1 hora y de un solo uso (valor de la biblioteca, 3600 s), solo por e-mail verificado, sin canal alternativo y sin recuperación autoservicio para quien perdió el acceso al e-mail; el texto es-CO debe citar el plazo de 1 hora. | `apps/api/src/auth/auth.ts:51-69`; Better Auth 1.7.30 (`resetPasswordTokenExpiresIn` 3600 s) | provisório, confirmar com CPO |

**Objeciones del Crítico (C-n):**

| ID | Objeción | Estado |
| --- | --- | --- |
| C-1 | Fixture `dev-store.ts` puede confundirse con datos reales si `GESTIAPH_E0_DEV_AUTH` se activa fuera de dev. | abierto (T-5) |
| C-2 | M8 citava `0002_two_factor.sql` que não existe no repo. | resolvido (M8 corrigido) |
| C-3 | Suite RLS salta sin `TEST_DATABASE_URL` (`tenant-rls.test.ts:62`). | cerrado en CI: `apps/api/test/preload.ts:20-27` con `REQUIRE_DB=1` (`ci.yml:132`, `:257-258`) y M2-1 hecho; fuera de CI sin la variable las suites saltan (convención `[DB]`, sección 10) |
| C-4 | Handlers sin test 403 por rol además de consejo. | abierto: T-4 lista los papeles `spec-only`; cierra con M2-16 |

## 12. Preguntas abiertas

| ID | Pregunta | Dueño | Plazo |
| --- | --- | --- | --- |
| Q-1 | ¿Cuál es la tabla P-* → role oficial? | CPO | antes de E1; resolvido (CPO): [DC-1](../../programa/decisoes-cpo-2026-12-09.md) |
| Q-2 | ¿Qué pasa con cuentas sin e-mail verificado: bloqueo o aviso? Resuelto por D-M2-1: bloqueo. | CTO | provisório, confirmar com CTO antes de E1 |
| Q-3 | Retención de logs de acceso y sesión; base legal de la trilha. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]; D-M2-2: 12 meses para acceso y sesión, 5 años para auditoría de seguridad, nada se purga hasta M2-14. | asesor legal | provisório, confirmar com asesor legal antes de E1 |
| Q-4 | ¿Cookies HTTP-only y refresh rotativo (ADR-001) están implementados? Resuelto por D-M2-3: `HttpOnly` y `SameSite=Lax` probados (T-12); `Secure` explícito pendiente (M2-11, T-20); rotación de token fuera de fase. | CTO | provisório, confirmar com CTO antes de staging |
| Q-5 | ¿El job `Tenant RLS (Postgres)` de CI es merge blocker en branch protection? Resuelto por D-M2-4: el registro canónico lo da como exigido; falta la evidencia de `gh api .../branches/main/protection` (M2-12). | CTO | provisório, confirmar com CTO antes de producción |
| Q-6 | ¿Quién concede y revoca papeles de plataforma, con qué aprobación y con qué auditoría? Resuelto provisoriamente por D-M2-7. | CEO | provisório, confirmar com CEO antes de aceitar G-PLATFORM-ADMIN |

## 13. Riesgos y dependencias (máx. 5)

1. **Divergencia entre docs y registro canónico:** G-TENANT `cumplido` en el canónico con el test A a B de M2 aún listado como faltante (sección 2); G-STAGING `abierto` en `critico-consolidado.md:22` y `decidido` en `decisoes-autonomas.md:32`; G-COMMS-EMAIL-SMS `abierto` con proveedor ya implementado; G-OBS-DASHBOARD ausente del canónico.
2. **Fixture dev confundible con producto:** `dev-store.ts` y `x-dev-user-id` (C-1, T-5).
3. **Código L0 bajo gate abierto y sin regla de concesión:** `/v1/platform/*` existe con G-PLATFORM-ADMIN `abierto`; los papeles dan acceso a datos de todos los tenants y no hay ruta ni auditoría de concesión (D-M2-7, M2-17).
4. **Correo en producción sin staging ni titularidad:** sin proveedor operativo no hay verificación de e-mail ni recuperación (M2-3, ADR-018, G-COMMS-EMAIL-SMS).
5. **Alcance de administradora por vínculo:** un vínculo `ACTIVE` mal escrito da o quita alcance entre tenants; `TRANSFERRING` y `TERMINATED` sin test (M2-18).

## 14. Fuera de alcance

- Brasil (`BR`) fora do sistema (D-O1): nenhum módulo, dado, rota ou campo brasileiro entra no sistema. Dono: CEO. Estado: `aceita` (D-6).

## 15. Backlog (IDs `M2-<n>`)

| ID | Épica | Entrega | Dependencia de gate | Estado |
| --- | --- | --- | --- | --- |
| M2-1 | E0 | Correr `tenant-rls.test.ts` en CI con Postgres y `TEST_DATABASE_URL` como blocker | G-TENANT | hecho: job `Tenant RLS (Postgres)` en CI como dueño no superusuario (PR #127) |
| M2-2 | E0 | Reemplazar `dev-store.ts` por memberships reales en dev/staging. **Criterio de aceptación:** (1) staging arranca con `GESTIAPH_E0_DEV_AUTH=0`; (2) ninguna ruta de producción importa `tenant/dev-store.ts`; (3) T-5 sigue verde | G-STAGING | pendiente |
| M2-3 | E0 | Proveedor de correo en producción y staging. **Existe:** Gmail SMTP detrás de `EmailSender` (`apps/api/src/auth/email-sender.ts:70-110`), nodemailer en `stack-catalog.md:122`, arranque fallido sin credenciales (T-26). **Falta:** (a) `GMAIL_USER`, `GMAIL_APP_PASSWORD` y `EMAIL_FROM` configurados en staging, sin valor en el repo; (b) titularidad de la cuenta Google y dominio (ADR-018 aceita); (c) G-COMMS-EMAIL-SMS alineado: el canónico dice "sem provedor" y el repo tiene uno. **Criterio de aceptación:** staging envía el e-mail de verificación y el de reset reales con evidencia en el runbook; T-26 verde; ADR-018 `accepted`; el canónico actualizado por el CEO | G-COMMS-EMAIL-SMS, G-STAGING, ADR-018 | pendiente |
| M2-4 | E0 | Probar el mapa P-* a roles. **Criterio de aceptación:** T-18 lee la tabla del DC-1 ([decisoes-cpo-2026-12-09.md](../../programa/decisoes-cpo-2026-12-09.md)) y verifica que cada perfil P-* resuelve solo sus papeles y que ningún perfil es un papel | G-TENANT, D-5 | pendiente (mapa documentado por el CPO) |
| M2-5 | E1 | Remoción de membership. **Existe:** invitación, aceptación, envío de e-mail con rollback a `expired` si falla (`tenant/invitations.ts:106`; `invitations.test.ts:240`) y auditoría (`0010`). **Falta:** `DELETE /v1/memberships/:user_id`. **Criterio de aceptación:** solo `admin_ph` (403 `forbidden_role` para los demás); 404 `membership_not_found` si no existe; la remoción y una fila de `access_audit_log` (nueva acción `membership.remove`, con migración que amplía `access_audit_log_action_check`) en la misma transacción; no toca otra copropiedad (prueba cross-tenant); T-27 verde | G-TENANT, G-COMPLIANCE-AUDIT | pendiente |
| M2-6 | E1+ | Guard de plataforma y rutas `/v1/platform/*`: guard `runAsPlatformRole` (`modules/platform/guard.ts:45-47`, `:82-84`), 30 rutas (`catalog.ts:1084-1340`), roles L0 `platform_support`, `platform_finance`, `platform_compliance` y `platform_sales` (D-M2-5; `superadmin` no se crea), sesión de soporte con evento en `event_store` (`6f873ae`). Los pendientes salieron a M2-13 (pruebas), M2-17 (concesión de grants, D-M2-7) y M2-20 (auditoría del listado, D-M2-8). | G-PLATFORM-ADMIN, G-COMPLIANCE-AUDIT, D-4 | hecho: código y guard existen bajo gate abierto (riesgo 3) |
| M2-7 | E0 | Prefijo tenant en Redis y MQTT. **Existe:** ACL MQTT por `coproperty_id` probada en el job `mqtt-tenant` (`ci.yml:395`, `:457`). **Criterio de aceptación:** T-30 verde para MQTT; Redis no se usa hoy (`decisoes-autonomas.md:19`): al entrar, cada clave lleva el `coproperty_id` y T-30 se amplía con una prueba de aislamiento | G-TENANT | MQTT hecho; Redis pendiente hasta que el código lo use |
| M2-8 | E0 | Remover `0001_tenant_rls_skeleton.sql` | — | **concluído** (`602c6c5`) |
| M2-9 | E0 | Parametrizar zona horaria, locale, retención y autoridad de protección de datos por `country pack` (núcleo neutro, sin constantes de país). **Criterio de aceptación:** `management_companies` y la lectura de jurisdicción usan `country_code` del `country pack`; T-29 busca constantes de país en el núcleo de auth y tenant y falla si las encuentra | multi-país §4; G-TENANT | pendiente |
| M2-10 | E0 | Recuperación de contraseña y MFA. **Existe:** backend (RN-10, RN-13) y UI web (`/recuperar`, `/restablecer`, `/mfa`, `/cuenta/seguridad`). **Falta:** (a) política de recuperación y texto es-CO definitivo (D-M2-9); (b) pruebas de las páginas web (T-24). **Criterio de aceptación:** el texto del e-mail en `auth.ts:57-62` cita el plazo de 1 hora (T-31); T-24 cubre flujo feliz y error de `/recuperar`, `/restablecer`, `/mfa` y `/cuenta/seguridad`; T-8 y T-10 verdes | D-2, D-M2-9 | pendiente |
| M2-11 | E0 | Declarar en `apps/api/src/auth/auth.ts` `advanced.useSecureCookies` y `advanced.defaultCookieAttributes` (`httpOnly: true`, `sameSite: "lax"`, `secure` en producción) y crear T-20. **Criterio de aceptación:** (1) la config está explícita en el código; (2) una prueba con `NODE_ENV=production` lee `Set-Cookie` de `POST /api/auth/sign-in/email` y falla si falta `Secure`, `HttpOnly` o `SameSite=Lax`; (3) T-12 sigue verde; (4) fuera de producción el login por HTTP local sigue funcionando | D-M2-3 | pendente |
| M2-12 | E0 | Registrar la evidencia de que `Repo + Graphify`, `API tests`, `Tenant RLS (Postgres)`, `Docker build` (y `migration-queue`) son checks obligatorios en `main`. **Criterio de aceptación:** la salida de `gh api repos/jcafeitosa/GestiaPH/branches/main/protection` queda en `docs/ops/merge-queue.md` con fecha, hecha por el admin del repo (T-13) | G-TENANT (`cumplido`) | pendiente: evidencia |
| M2-13 | E1+ | Teste 403 por papel de plataforma e rota (D-M2-5, T-14) e teste de MFA sem grant para `platform_support`, `platform_compliance` e `platform_sales` (T-9). **Critério de aceite:** matriz completa rota por papel verde, incluindo `contact-reveal`, e a ordem grant antes de MFA fixada | G-PLATFORM-ADMIN | pendente |
| M2-14 | E1 | Retención por `country pack`, `legal hold` y purga. **Existe:** `RETENTION_MONTHS` en `compliance/retention.ts:14-15`, solo prazos. **Criterio de aceptación:** (1) el plazo sale del `country pack` por `country_code` de la copropiedad; (2) existe una marca de `legal hold` que impide purgar el registro; (3) el job de purga corre detrás de una flag apagada por defecto y solo se enciende con la revisión jurídica (D-M2-2); (4) T-16 cubre prazos y `legal hold` | G-COMPLIANCE-AUDIT | pendiente |
| M2-15 | E1+ | Prueba de ausencia de SSO y del paquete `@better-auth/sso` hasta que exista la línea en el stack-catalog. **Criterio de aceptación:** T-19 verde y falla si el paquete aparece en `package.json` sin la línea en `stack-catalog.md` | RN-11 | pendiente |
| M2-16 | E0 | Testes 403 `forbidden_role` dos papéis marcados spec-only em T-4 (lista completa na célula de T-4), um por rota e papel. **Critério de aceite:** cada papel negado na seção 3 tem teste com `arquivo:linha` citado em T-4 e o texto spec-only some | RN-6 | pendente |
| M2-17 | E1+ | Procedimiento de concesión y revocación de `platform_role_grant` (D-M2-7). **Criterio de aceptación:** (1) la escritura sale solo por la conexión dueña, con aprobación del CEO y del CTO registrada; (2) cada concesión y revocación escribe en la misma transacción el evento `access.platform_role.granted.v1` o `.revoked.v1` con actor, aprobador, papel y usuario destino, sin e-mail; (3) sin aprobación registrada no se escribe; (4) T-22 verde | G-PLATFORM-ADMIN, G-COMPLIANCE-AUDIT, D-M2-7 | pendiente |
| M2-18 | E1 | Pruebas de vínculo `coproperty_management` en `TRANSFERRING` y `TERMINATED` (RN-18). **Criterio de aceptación:** `findDbMembership` devuelve nulo y la ruta responde 403 `forbidden_coproperty` en ambos estados; la inserción de membership con ese vínculo es rechazada; T-23 sin `spec-only` | G-TENANT | pendiente |
| M2-19 | E0 | Pruebas de límite de taxa para `/sign-up/email`, `/request-password-reset` y `/two-factor/*` (`auth.ts:13-19`). **Criterio de aceptación:** cada regla responde 429 al superar su máximo y el contador vive en `rate_limit` (T-25 sin `spec-only`) | G-TENANT | pendiente |
| M2-20 | E1 | Auditoría del listado `GET /v1/platform/coproperties` (D-M2-8). **Criterio de aceptación:** el evento `access.platform_listing.viewed.v1` se escribe en `event_store` en la misma transacción, sin datos personales; T-28 verde | G-COMPLIANCE-AUDIT, D-M2-8 | pendiente |
| M2-21 | E1 | Definir si `supervisor_seguridad` es papel de tenant (D-M2-6). **Criterio de aceptación:** el CPO confirma; si es de tenant, una migración lo agrega a `memberships_roles_check` y un test inserta el papel; si no, se retira del catálogo de tenant; T-32 sin `spec-only` | D-M2-6 | pendiente |
