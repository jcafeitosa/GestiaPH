# M14 Dashboards ejecutivos: spec técnica
Status: `fixture`. Evidência: existe um único endpoint (`GET /v1/council/dashboard-summary`, DB-D) que devolve widgets calculados sobre fixtures em memória; as páginas web `/admin` e `/consejo` existem. DB-0 `/platform`, DB-A `/director`, DB-C, DB-E e DB-F não estão implementados.

Gates:
- G-OBS-DASHBOARD: `abierto` (`docs/programa/critico-consolidado.md:54`; l.109 e l.127 em tabelas posteriores). Bloqueia GA dos shells M14/M37. PII em log do dashboard bloqueia GA.
- G-PLATFORM-ADMIN: `abierto` (l.63). Bloqueia GA do console interno DB-0.
- G-TENANT: `abierto` (l.80). Bloqueia GA E1–E6.

Fontes:
- [catálogo de módulos](../../programa/catalogo-modulos.md) (M14: l.51, UX-D5: l.130)
- [mapa de dashboards](../../programa/mapa-dashboards-completo.md)
- [dashboard plataforma SaaS](../../programa/dashboard-plataforma-saas.md)
- [modelo clientes y dashboards integrados](../../programa/modelo-clientes-dashboards-integrados.md)
- [dashboards por persona](../../programa/dashboards-personas.md)
- [auditoría y observabilidad](../../product/modulo-auditoria-observabilidad-dashboards.md)
- [operación multi-sede](../../product/modulo-operacion-multi-sede.md)

Caminhos de código relativos à raiz do repo.

## Escopo
Entra: motor de shells (layout, widgets, permisos por shell) e os KPIs operativos de L1/L2 para DB-B (`/admin`) e DB-D (`/consejo`).

Não entra nesta fase: DB-0 `/platform` (L0), DB-A `/director` (L1), DB-C `/contador`, DB-E e DB-F (apps nativas), drill-down DB-A→DB-B, centro jurídico e dashboard integrado M29 (conflito de IDs, ver Riscos).

Público: P-ADM (DB-A/DB-B), P-CON (DB-C), P-COP e consejo (DB-D), P-RES (DB-E), P-AUTO (DB-F). Shell: L0 a L3 conforme `mapa-dashboards-completo.md`.

## Atores e permissões
Roles por shell (`docs/programa/mapa-dashboards-completo.md`, tabela maestra): DB-0 `superadmin`/`platform_operator`; DB-A `director`; DB-B `admin_ph`; DB-C `accountant`; DB-D consejo, presidente, tesorero, secretario e revisor fiscal; DB-E `residente`/`copropietario`; DB-F `porteria`/`staff`.

Real (`apps/api/src/modules/council/handlers.ts:25-31`): acesso ao summary se o usuário tem `COUNCIL_SHELL_ROLES` (`apps/api/src/auth/roles.ts:25`), `FISCAL_OVERSIGHT_ROLES` (l.32) ou `admin_ph`. Caso contrário, 403 `forbidden_role`.

Real (web): `apps/web/src/App.tsx:58` (`/consejo`), `:68` (`/admin`), `:71` (`/porteria`). Sem rota `/director`, `/platform`, `/contador`.

Planejado: roles L0 separados (`superadmin` não existe em `roles.ts`; apenas `platform_operator`, l.7).

## Capacidades
1. `GET /v1/council/dashboard-summary` retorna 200 com `shell: "DB-D"`, `coproperty_id`, `roles` e objeto `widgets` (`handlers.ts:35-48`).
2. O widget `pending_approvals_m36` mostra o total de aprovações pendentes do conjunto (`countPendingApprovals`, `apps/api/src/modules/domain/dev-fixtures.ts:316`).
3. O widget `rendicion_period_open_m32` mostra o período aberto ou `null` (`getRendicionOpenPeriod`, `dev-fixtures.ts:334`).
4. O widget `prestacion_administradora_pending` mostra se a prestação da administradora está pendente (`dev-fixtures.ts:344`).
5. O widget `portal_transparencia_nivel` mostra o nível do portal (`dev-fixtures.ts:510`).
6. Usuário sem role da lista recebe 403 `forbidden_role` (`handlers.ts:29-31`; teste em `apps/api/src/modules/council/council-routes.test.ts:67`).
7. Usuário em copropiedade sem membership recebe 403 (`council-routes.test.ts:41`, cross-tenant).
8. A página `/consejo` consome o endpoint (`apps/web/src/pages/ConsejoPage.tsx:11`; `apps/web/src/api/council.ts:5`).
9. Layout configurável por shell: NÃO implementado.
10. Console DB-0 em `/platform`: NÃO implementado.
11. Drill-down DB-A→DB-B: NÃO implementado.

## Modelo de dados
Sem tabela de dashboards, widgets ou layouts. Fonte: fixtures em `apps/api/src/modules/domain/dev-fixtures.ts` (tipos `ApprovalRecord` l.5, `RendicionPeriod` l.17, `MonthCloseSnapshot` l.24, `ObligationRecord` l.32) e `apps/api/src/tenant/dev-store.ts`. Status: fixture em memória, sem tabela.

Não existe `AiRun`, `Kpi` ou snapshot materializado no `apps/api/src/db/schema.ts`.

## API e contratos
- `GET /v1/council/dashboard-summary`: `apps/api/src/app.ts:124`, handler `apps/api/src/modules/council/handlers.ts:19`.
- Contrato em `packages/contracts/src/`: NÃO existe contrato para dashboard (`grep dashboard` vazio em `packages/contracts/src`). O tipo é implícito no handler.
- Não implementado: `GET /v1/dashboards/:shell`, `/v1/platform/*`, `/v1/director/*`.

## Integrações e eventos
- Widgets referenciam M36 (aprovações), M32 (rendición e portal de transparência) e M31 (prestación administradora, no nome do campo). Todas são fixtures.
- M8 (cartera) aparece como mock P1 (`catalogo-modulos.md:150`).
- Eventos: nenhum. Não há assinatura de eventos nem refresh.

## Estado real no repo (evidência)
- Existe: `apps/api/src/modules/council/handlers.ts:19-49`, `apps/api/src/modules/council/council-routes.test.ts`, `apps/api/src/modules/p0-p1-routes.test.ts:35`.
- Existe: `apps/web/src/pages/ConsejoPage.tsx`, `AdminPage.tsx`, `ConsejoFinanzasPage.tsx`, `ConsejoAprobacionesPage.tsx`, `ConsejoCalendarioPage.tsx`.
- Não existe: `/director`, `/platform`, `/contador`, `/admin/centro-juridico`, páginas de DB-E/DB-F.
- Não existe: contrato em `packages/contracts/src` para dashboard; tabela de dashboard; log estruturado com mascaramento de PII.

## Critérios de aceite para desenvolvimento
1. Summary sem role da lista retorna 403 `forbidden_role`; com `presidente_consejo` retorna 200 com 4 widgets.
2. Summary com `X-Coproperty-Id` de outra copropiedad retorna 403 `forbidden_coproperty`.
3. Antes de GA, nenhum widget usa fixture: substituir por query com RLS (`withTenantContext`, `apps/api/src/tenant/rls.ts`) e testar que copropiedade A não vê dados de B.
4. Logs do endpoint não contêm nome, documento ou e-mail de residente (teste de log, G-OBS-DASHBOARD).
5. `shell` e `widgets` seguem contrato versionado em `packages/contracts/src/`.

## Riscos e dependências
1. Widgets são fixture; a UI pode ser lida como produto pronto.
2. PII em log bloqueia GA (G-OBS-DASHBOARD).
3. DB-0 `/platform` e roles L0 sem código; G-PLATFORM-ADMIN aberto.
4. Conflito de IDs: `catalogo-modulos.md:282` atribui M29 a "Dashboard integrado Director" e M30 a "Dashboard integrado Admin", enquanto a tabela maestra (l.66-67) atribui M29 Ads e M30 parceiros.
5. Dependência de M8 (cartera) e M5 para KPIs reais; ambos são mock ou não implementados.

## Fora de escopo nesta fase
DB-0 `/platform`, DB-A `/director`, DB-C `/contador`, apps nativas DB-E/DB-F, drill-down, centro jurídico, dashboard M29/M30 (conflito de IDs, ver Riscos), score de morosidad (R54), IA nos dashboards.

## Backlog
- M14-1 Contrato `packages/contracts` para shell e widgets. E1. Depende de G-OBS-DASHBOARD.
- M14-2 Trocar fixtures por queries com RLS nos widgets M36, M32 e M31. E1. Depende de G-TENANT.
- M14-3 Teste de cross-tenant no summary com banco real. E1. Depende de G-TENANT.
- M14-4 Mascaramento de PII em logs do dashboard. E1. Depende de G-OBS-DASHBOARD.
- M14-5 Shell `/director` (DB-A) com widgets de portfólio. E2. Depende de M38 para dados Google e de G-OBS-DASHBOARD.
- M14-6 Console `/platform` (DB-0) com roles L0. E1+. Depende de G-PLATFORM-ADMIN.
- M14-7 Layout por shell configurável. E2. Sem gate formal.
