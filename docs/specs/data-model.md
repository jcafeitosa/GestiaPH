# Modelo de datos (Postgres, Drizzle, migrations): spec técnica

> **Ponteiro (2026-12-12):** regras vigentes de banco, fila de migrations,
> RLS/roles e seed moram em
> [docs/engineering/banco-de-dados/](../engineering/banco-de-dados/README.md)
> (131 tabelas criadas em SQL na main `3c1fc166`; journal até 0105).
> O texto abaixo é registro histórico parcial — confira a fonte única
> antes de tratar qualquer número daqui como vigente.
Status: `parcial`. Tablas de tenant, auth, RLS, eventos y cartera Wompi (checksum único) existen en schema y migrations. RLS real en 12 de 13 tablas del schema (no en `jurisdiction_rule`; `wompi_webhook_events` con RLS deny-all desde `0009`). Módulos de dominio (M1–M48) sin tablas de negocio: fixture en memoria. El skeleton `0001_tenant_rls_skeleton.sql` fue eliminado (commit `602c6c5`, M2-8).

Gates:
- G-TENANT: abierto. Bloquea merge/GA. Falta RLS en tablas de dominio que aún no existen y prefijo tenant en Redis/MQTT (`critico-consolidado.md`, tabla 2026-12-09, línea 25; decisión del dueño `decisoes-do-dono-2026-12-09.md`).
- G-STAGING: abierto. Bloquea prod (ambiente nombrado no existe).
- G-COMPLIANCE-AUDIT: en progreso. Audit log append-only y retención 1581 no existen en schema.
- G-DPA-BIO / G-DPA-BIO-STAFF: abierto / en progreso. Afectan visitantes y biometría; sin tablas.
- Fuente: `docs/programa/critico-consolidado.md`.

Fuentes:
- [ADR-001 multi-tenant RLS](../architecture/adr/ADR-001-multi-tenant-rls.md) (referencia)
- [catálogo de módulos](../archive/2026-12/programa/catalogo-modulos.md) (columna "Superficie" y DB-A/B/C/D)

## Escopo
Entra: esquema Drizzle (`apps/api/src/db/schema.ts`, `apps/api/src/db/auth-schema.ts`), migrations (`apps/api/db/migrations/`), cliente (`apps/api/src/db/client.ts`), seed (`apps/api/src/db/seed.ts`), contexto RLS (`apps/api/src/tenant/rls.ts`), event store (`apps/api/src/events/event-store.ts`).

No entra: modelo de datos de módulos M1–M48 (no existe), datastores de Redis/MQTT/NATS (sólo en compose), backups y réplicas (ver `infra-ci-deploy.md`).

Shells DB: el catálogo (líneas de módulos) define DB-A, DB-B, DB-C, DB-D y "Web + Residente". En el código no existe separación por shell: todas las tablas viven en un solo esquema `public`.

## Atores e permissões
- Rol de aplicación: `gestiaph_app` NOLOGIN (`db/migrations/0001_tenant_rls.sql`). GRANTs por migration:
  - `0001`: `management_companies`, `coproperties`, `memberships` (CRUD).
  - `0003`: `unit`, `person`, `unit_membership`, `coefficient_version`, `coefficient_value`, `coproperty_management` (CRUD); `jurisdiction_rule` (sólo SELECT).
  - `0004`: `event_store` (SELECT, INSERT; UPDATE sólo de `published_at`).
  - `0005`: `platform_role_grant` (SELECT).
  - Sin grant a `user`, `session`, `account`, `verification`.
- Contexto de sesión: `set_config('app.user_id', …)`, `app.coproperty_id`, `app.management_company_id` (`apps/api/src/tenant/rls.ts:20-46`). `SET LOCAL ROLE gestiaph_app`.
- Fail-closed: sin contexto, las políticas no devuelven filas. `0006` reescribe las políticas de tenant con `nullif(current_setting(…, true), '')`.

## Capacidades (numeradas, testables)
1. Crear tablas de auth (`user`, `session`, `account`, `verification`) vía Better Auth (`0000_better_auth_core.sql`).
2. Crear `management_companies`, `coproperties`, `memberships` con `roles text[]` (`apps/api/src/db/schema.ts`).
3. Activar RLS y políticas por tabla (`0001_tenant_rls.sql`, `0003`–`0006`; `schema.ts` con `pgPolicy` + `.enableRLS()`).
4. Política `memberships_self_select`: `user_id = current_setting('app.user_id')` (`schema.ts`, ver `pgPolicy` en `schema.ts`).
5. Contexto de usuario y de tenant por transacción (`apps/api/src/tenant/rls.ts:20-46`).
6. Seed de desarrollo: `management_companies` MC `11111111-…`, `coproperties` CO_A/CO_B, usuarios `dev-a@gestiaph.local` y `dev-b@gestiaph.local` con `copropietario`. Requiere `SEED_DEV_PASSWORD` ≥ 12 (`apps/api/src/db/seed.ts`).
7. Migraciones con Drizzle Kit (`apps/api/drizzle.config.ts`: schema `./src/db/schema.ts`, out `./db/migrations`, `strict: true`).
8. Aplicar migraciones con `bun run db:migrate` (`apps/api/src/db/migrate.ts:5`, carpeta `./db/migrations`).
9. Tablas de unidades, personas y coeficientes (`0003`): `unit`, `person`, `unit_membership`, `coefficient_version`, `coefficient_value`, `coproperty_management`, con RLS.
10. Event store (`0004`, `events/event-store.ts`): `event_store` con RLS; `gestiaph_app` sólo UPDATE de `published_at`.
11. Webhook Wompi: `wompi_webhook_events` (`0002`) con `checksum` único (idempotencia); RLS deny-all desde `0009`.

## Modelo de dados
Entidades reales (`apps/api/src/db/schema.ts`):

| Tabla | Clave | Campos clave | RLS |
| --- | --- | --- | --- |
| management_companies | id | nombre, timestamps | sí (grant CRUD a gestiaph_app) |
| coproperties | id | management_company_id, nombre | sí |
| memberships | (user_id, coproperty_id) | roles text[] | sí; self-select por `app.user_id` |
| platform_role_grant | — | rol de plataforma | sí (grant SELECT) |
| unit | id | coproperty_id | sí |
| person | id | coproperty_id | sí |
| unit_membership | unit_id, person_id | — | sí |
| coproperty_management | coproperty_id | management_company_id | sí |
| coefficient_version | id | coproperty_id | sí |
| coefficient_value | id | coefficient_version_id | sí (política `0006`) |
| jurisdiction_rule | id | regla por jurisdicción | no (grant SELECT) |
| wompi_webhook_events | id | checksum (único) | sí, deny-all (`0009`) |
| event_store | id | published_at | sí (grant SELECT/INSERT/UPDATE parcial) |
| user (auth) | id text | email, name | sin grant a gestiaph_app |
| session, account, verification | id | Better Auth | sin grant a gestiaph_app |

Tablas de dominio con RLS por `coproperty_id` (migrations `0013` y `0017`): `obligation` (M44), `pqrs` (M5), `common_area` y `reservation` (M7), `work_task` (M11), `security_incident` (M21), `sac_ticket` (M33), `visitor_log` (M3), `parcel` (M4), `approval` y `approval_vote` (M36). Siguen sin tabla (fixture en memoria en `apps/api/src/modules/domain/dev-fixtures.ts`): rendiciones (M32), cierres de mes (M35), pujas de proveedor (M43). Sin tabla y sin fixture: audit log de M34 (existe sólo `access_audit_log` de M2) y transacciones Wompi de cartera (M9, sólo se persiste el webhook).

Discrepancia de tipos (resuelta): `memberships.user_id` era `UUID` en el skeleton eliminado; `user.id` es `text` en Better Auth. `0001_tenant_rls.sql` corrige a `text`.

## API e contratos
No hay API de datos propia. Acceso desde handlers vía `withUserContext`/`withTenantContext` (`apps/api/src/tenant/rls.ts`). Rutas de negocio en `apps-api.md`. Contratos en `packages/contracts/src/`.

## Integrações e eventos
- Postgres: `DATABASE_URL` (requerido, `apps/api/src/env.ts:8-30`). Compose: `postgres:alpine` con volumen `db-data` en `/var/lib/postgresql` (`compose.yaml:4-21`).
- Redis (`redis:alpine`) y NATS (`nats:2.15.3`) declarados en compose; sin uso en `apps/api/src`. No implementado.
- Event store en Postgres (`0004_event_store.sql`); sin triggers ni outbox de negocio.

## Estado real no repo (evidência)
Schema (Drizzle):
- `apps/api/src/db/schema.ts`: tablas y `pgPolicy`.
- `apps/api/src/db/auth-schema.ts`: tablas de Better Auth (re-export en `schema.ts`).
- `apps/api/src/db/client.ts:5-15`: cliente Bun SQL, `max: 10`, `idleTimeout: 30`.

Migrations (`apps/api/db/migrations/`):
- `meta/_journal.json`: `0000` a `0009`.
- `0000_better_auth_core.sql`: tablas de auth y `coproperties`, `management_companies`, `memberships` (con `user_id uuid`, corregido en `0001`).
- `0001_tenant_rls.sql`: `ENABLE ROW LEVEL SECURITY`, políticas, rol `gestiaph_app`, GRANTs, y corrige `memberships.user_id` a `text`.
- `0002_wompi_webhook_events`: tabla de webhooks Wompi (checksum único).
- `0003_m1_directorio_e0`: `unit`, `person`, `unit_membership`, `coefficient_version`, `coefficient_value`, `coproperty_management` (RLS) y `jurisdiction_rule` (sin RLS).
- `0004_event_store`: `event_store` con RLS.
- `0005_platform_role_grant`: `platform_role_grant` con RLS y lectura de `coproperties` para operador de plataforma.
- `0006_rls_nullif_empty_guc`: `ALTER POLICY` que usa `nullif(current_setting(…), '')` en las políticas de tenant.
- `0007_coefficient_immutability`: inmutabilidad de coeficientes.
- `0008_hardening_indexes`: reemplaza las funciones de inmutabilidad de coeficientes y `event_store` (`CREATE OR REPLACE`; RN-3 con `FOR SHARE`) y agrega índices (`coproperties`, `person`, `memberships`, `coefficient_value`, `wompi_webhook_events`, `event_store` no publicados). Sin RLS nuevo.
- `0009_wompi_events_rls_deny`: RLS habilitado y sin política en `wompi_webhook_events` (deny-all para `gestiaph_app`); inserción vía función `SECURITY DEFINER` `wompi_record_event`.
- `0001_tenant_rls_skeleton.sql`: eliminado (commit `602c6c5`).

Tests de RLS:
- `apps/api/src/tenant/tenant-rls.test.ts:1-5`: `describe.skipIf(!TEST_DATABASE_URL)` (5 tests). Corre en el job `tenant-rls` de CI con Postgres real (`.github/workflows/ci.yml:63-99`). En el job `api` (`ci.yml:46-61`) se omite.
- `apps/api/src/tenant/tenant-guard.test.ts`: 4 tests de guard (no DB real).
- `apps/api/src/events/event-store.test.ts`: tests del event store.

Fixtures en memoria:
- `apps/api/src/tenant/dev-store.ts:14-53`: memberships hardcoded y `activeSessions` Map. **Fixture en memoria, sin tabla.**
- `apps/api/src/modules/domain/dev-fixtures.ts`: fixtures de domínio em memória (`getRendicionOpenPeriod`, `getVendorBidByToken`). **Fixture em memória, sem tabela.**

Inconsistencias observadas:
1. Compose monta Postgres en `/var/lib/postgresql` (`compose.yaml:12`); la ruta de datos del contenedor oficial de Postgres depende de la versión: [INFERENCE] verificar en el job de CI antes de confiar en el volumen.
2. CI `tenant-rls` usa `POSTGRES_PASSWORD: ${{ secrets.GITHUB_TOKEN }}` (`ci.yml:71,81`): el token efímero de Actions como contraseña de base de datos.

## Critérios de aceite para desenvolvimento
1. `bun run db:migrate` sobre base vacía crea exactamente las tablas listadas en `_journal.json` (test en CI `tenant-rls`; pendiente DM-2).
2. `gestiaph_app` no puede `SELECT` de `user`, `session`, `account`, `verification` (test negativo en `tenant-rls.test.ts`).
3. Sin `app.user_id` configurado, `SELECT * FROM memberships` devuelve 0 filas (fail-closed).
4. Usuario de CO_A con `withTenantContext` no ve filas de CO_B en `coproperties` (test de fuga).
5. Cada tabla de dominio nueva tiene RLS habilitado, política y test de fuga antes de merge (criterio de G-TENANT).
6. Una sola migration `0001` en el journal (cumplido: skeleton eliminado en `602c6c5`).
7. `seed.ts` falla sin `SEED_DEV_PASSWORD` ≥ 12 (test).

## Riscos e dependências (máx 5)
1. Sin tablas de dominio: los datos de módulos se pierden al reiniciar la API (fixtures).
2. RLS no activo en `jurisdiction_rule`; cualquier tabla nueva sin política expone datos (G-TENANT).
3. Dependencia de Postgres 16+ y de la semántica `SET LOCAL ROLE` (ver `rls.ts`).
4. Sin audit log ni retención definida (G-COMPLIANCE-AUDIT, Ley 1581: sin validación legal en el repo; [PENDENTE-ASESOR]).
5. Webhook Wompi persiste eventos idempotentes (`apps/api/src/payments/wompi-routes.ts`); la conciliación con cartera/PaymentIntent sigue pendiente (sin código).

## Fora de escopo nesta fase
- Tablas de M1–M48 de negocio (excepto las de tenant, auth, coeficientes, unidades/personas, event store y webhook Wompi).
- Particionamiento, réplicas de lectura, backups automatizados (ver `infra-ci-deploy.md`).
- Datos de biometría (G-DPA-BIO, G-DPA-BIO-STAFF).
- Almacenamiento de archivos (documentos M16).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- DM-1: Skeleton `0001` eliminado; una sola migration 0001 (cumplido, commit `602c6c5`). E0. G-TENANT.
- DM-2: Test de migración sobre base vacía con journal. E0. G-TENANT.
- DM-3: Tablas `unit`, `person`, `unit_membership` con RLS (creadas en `0003`); falta test de fuga dedicado (M1). E1. G-TENANT.
- DM-4: Tablas de PQRS con plazo y tipo (M5). E1–E2. G-LEGAL-PQRS.
- DM-5: Tablas de reservas y áreas comunes (M7). E2. G-TENANT.
- DM-6: Tabla de transacciones Wompi: parcial, `wompi_webhook_events` con `checksum` único; falta conciliación de cartera (M9). E3. G-FIN-RECON.
- DM-7: Audit log append-only (M34). E4. G-COMPLIANCE-AUDIT.
- DM-8: Tablas de visitantes con retención y aviso (M3). E1. G-DPA-BIO.
- DM-9: Tablas de aprobaciones y votos (M36). E4. G-COUNCIL-SHELL. **Hecho** (`0017_approval_m36.sql`); falta creación de aprobaciones vía API y envelope de firma.
- DM-10: Remover `dev-store` y `dev-fixtures` del camino de producción. E1. G-TENANT.
