# Modelo de datos (Postgres, Drizzle, migrations): spec técnica
Status: `parcial`. Tablas de tenant y auth existen en schema y migrations. RLS real sólo en `coproperties`, `memberships` y `management_companies`. Módulos de dominio no tienen tablas (fixture en memoria). Existe un skeleton de RLS fuera del journal.

Gates:
- G-TENANT: en progreso. Bloquea merge/GA. Falta RLS en dominio y prefijo tenant en Redis/MQTT (`critico-consolidado.md`, tabla 2026-12-09, línea 25).
- G-STAGING: abierto. Bloquea prod (ambiente nombrado no existe).
- G-COMPLIANCE-AUDIT: en progreso. Audit log append-only y retención 1581 no existen en schema.
- G-DPA-BIO / G-DPA-BIO-STAFF: abierto / en progreso. Afectan visitantes y biometría; sin tablas.
- Fuente: `docs/programa/critico-consolidado.md`.

Fuentes:
- [ADR-001 multi-tenant RLS](../architecture/adr/ADR-001-multi-tenant-rls.md) (referencia)
- [catálogo de módulos](../programa/catalogo-modulos.md) (columna "Superficie" y DB-A/B/C/D)

## Escopo
Entra: esquema Drizzle (`apps/api/src/db/schema.ts`, `apps/api/src/db/auth-schema.ts`), migrations (`apps/api/db/migrations/`), cliente (`apps/api/src/db/client.ts`), seed (`apps/api/src/db/seed.ts`), contexto RLS (`apps/api/src/tenant/rls.ts`).

No entra: modelo de datos de módulos M1–M48 (no existe), datastores de Redis/MQTT/NATS (sólo en compose), backups y réplicas (ver `infra-ci-deploy.md`).

Shells DB: el catálogo (líneas de módulos) define DB-A, DB-B, DB-C, DB-D y "Web + Residente". En el código no existe separación por shell: todas las tablas viven en un solo esquema `public`.

## Atores e permissões
- Rol de aplicación: `gestiaph_app` NOLOGIN (`db/migrations/0001_tenant_rls.sql`), con GRANT SELECT/INSERT/UPDATE/DELETE sólo sobre `management_companies`, `coproperties` y `memberships` (sin grant a `user`, `session`, `account`, `verification`).
- Contexto de sesión: `set_config('app.user_id', …)`, `app.coproperty_id`, `app.management_company_id` (`apps/api/src/tenant/rls.ts:20-46`). `SET LOCAL ROLE gestiaph_app`.
- Fail-closed: sin contexto, las políticas no devuelven filas.
- Planejado: RLS en tablas de dominio (no existen).

## Capacidades (numeradas, testables)
1. Crear tablas de auth (`user`, `session`, `account`, `verification`) vía Better Auth (`0000_better_auth_core.sql`).
2. Crear `management_companies`, `coproperties`, `memberships` con `roles text[]` (`apps/api/src/db/schema.ts:11-81`).
3. Activar RLS y políticas por tabla (`0001_tenant_rls.sql`; `schema.ts` con `pgPolicy` + `.enableRLS()`).
4. Política `memberships_self_select`: `user_id = current_setting('app.user_id')` (`schema.ts`, ver `pgPolicy` en `schema.ts:11-81`).
5. Contexto de usuario y de tenant por transacción (`apps/api/src/tenant/rls.ts:20-46`).
6. Seed de desarrollo: `management_companies` MC `11111111-…`, `coproperties` CO_A/CO_B, usuarios `dev-a@gestiaph.local` y `dev-b@gestiaph.local` con `copropietario`. Requiere `SEED_DEV_PASSWORD` ≥ 12 (`apps/api/src/db/seed.ts`).
7. Migraciones con Drizzle Kit (`apps/api/drizzle.config.ts`: schema `./src/db/schema.ts`, out `./db/migrations`, `strict: true`).
8. Aplicar migraciones con `bun run db:migrate` (`apps/api/src/db/migrate.ts:5`, carpeta `./db/migrations`).

## Modelo de dados
Entidades reales (`apps/api/src/db/schema.ts:11-81`):

| Tabla | Clave | Campos clave | RLS |
| --- | --- | --- | --- |
| management_companies | id | nombre, timestamps | sí (grant CRUD a gestiaph_app) |
| coproperties | id | management_company_id, nombre | sí |
| memberships | (user_id, coproperty_id) | roles text[] | sí; self-select por `app.user_id` |
| user (auth) | id text | email, name | sin grant a gestiaph_app |
| session, account, verification | id | Better Auth | sin grant a gestiaph_app |

Tablas que NO existen (sin tabla; fixture en memoria en `apps/api/src/modules/domain/dev-fixtures.ts`): unidades, copropietarios, residentes, obligaciones (M44), aprobaciones (M36), rendiciones (M32), cierres de mes (M35), PQRS (M5), zonas comunes y reservas (M7), visitantes y paquetes (M3/M4), tareas (M11), incidentes (M21), tickets SAC (M33), pujas de proveedor (M43), transacciones Wompi (M9), audit log (M34).

Discrepancia de tipos: `memberships.user_id` es `UUID` en `0001_tenant_rls_skeleton.sql` y `user.id` es `text` en Better Auth. La migration activa `0001_tenant_rls.sql` corrige a `text` (ver Estado real).

## API e contratos
No hay API de datos propia. Acceso desde handlers vía `withUserContext`/`withTenantContext` (`apps/api/src/tenant/rls.ts`). Rutas de negocio en `apps-api.md`. Contratos en `packages/contracts/src/`.

## Integrações e eventos
- Postgres: `DATABASE_URL` (requerido, `apps/api/src/env.ts:8-30`). Compose: `postgres:alpine` con volumen `db-data` en `/var/lib/postgresql` (`compose.yaml:4-21`).
- Redis (`redis:alpine`) y NATS (`nats:2.15.3`) declarados en compose; sin uso en `apps/api/src`. No implementado.
- Sin triggers, outbox ni eventos de base.

## Estado real no repo (evidência)
Schema (Drizzle):
- `apps/api/src/db/schema.ts:11-81`: tablas y `pgPolicy`.
- `apps/api/src/db/auth-schema.ts`: tablas de Better Auth (re-export en `schema.ts`).
- `apps/api/src/db/client.ts:5-15`: cliente Bun SQL, `max: 10`, `idleTimeout: 30`.

Migrations (`apps/api/db/migrations/`):
- `meta/_journal.json`: lista **sólo** `0000_better_auth_core` y `0001_tenant_rls` (`_journal.json`).
- `0000_better_auth_core.sql`: crea tablas de auth y `coproperties`, `management_companies`, `memberships` con `user_id uuid` (antes de la corrección).
- `0001_tenant_rls.sql`: `ENABLE ROW LEVEL SECURITY`, políticas, rol `gestiaph_app`, GRANTs, y corrige `memberships.user_id` a `text`.
- `0001_tenant_rls_skeleton.sql`: existe en disco pero **no está en el journal** (ADR-001 skeleton). Su contenido usa `memberships.user_id UUID`, incompatible con `user.id text`. Si se aplicara, falla o diverge.

Tests de RLS:
- `apps/api/src/tenant/tenant-rls.test.ts:1-5`: `describe.skipIf(!TEST_DATABASE_URL)` (5 tests). Corre en el job `tenant-rls` de CI con Postgres real (`.github/workflows/ci.yml:63-99`). En el job `api` (`ci.yml:46-61`) se omite.
- `apps/api/src/tenant/tenant-guard.test.ts`: 4 tests de guard (no DB real).

Fixtures en memoria:
- `apps/api/src/tenant/dev-store.ts:14-53`: memberships hardcoded y `activeSessions` Map. **Fixture en memoria, sin tabla.**
- `apps/api/src/modules/domain/dev-fixtures.ts:515-533`: `resetDomainFixtures`. **Fixture en memoria, sin tabla.**

Inconsistencias observadas:
1. `0001_tenant_rls_skeleton.sql` existe fuera del journal y difiere de `0001_tenant_rls.sql` (tipo de `user_id`).
2. Compose monta Postgres en `/var/lib/postgresql` (`compose.yaml:12`); la ruta de datos del contenedor oficial de Postgres depende de la versión: [INFERENCE] verificar en el job de CI antes de confiar en el volumen.
3. CI `tenant-rls` usa `POSTGRES_PASSWORD: ${{ secrets.GITHUB_TOKEN }}` (`ci.yml:71,81`): el token efímero de Actions como contraseña de base de datos.
4. `drizzle.config.ts` apunta a migrations del journal, pero el skeleton queda fuera: `drizzle-kit generate` no lo considera.

## Critérios de aceite para desenvolvimento
1. `bun run db:migrate` sobre base vacía crea exactamente las tablas listadas en `_journal.json` (test en CI `tenant-rls`).
2. `gestiaph_app` no puede `SELECT` de `user`, `session`, `account`, `verification` (test negativo en `tenant-rls.test.ts`).
3. Sin `app.user_id` configurado, `SELECT * FROM memberships` devuelve 0 filas (fail-closed).
4. Usuario de CO_A con `withTenantContext` no ve filas de CO_B en `coproperties` (test de fuga).
5. Cada tabla de dominio nueva tiene RLS habilitado, política y test de fuga antes de merge (criterio de G-TENANT).
6. `0001_tenant_rls_skeleton.sql` se elimina o se incorpora al journal con prueba de migración (sin dos migrations 0001).
7. `seed.ts` falla sin `SEED_DEV_PASSWORD` ≥ 12 (test).

## Riscos e dependências (máx 5)
1. Sin tablas de dominio: los datos de módulos se pierden al reiniciar la API (fixtures).
2. Dos migrations `0001` (journal y skeleton): riesgo de aplicar la versión incorrecta.
3. RLS sólo en 3 tablas; cualquier tabla nueva sin política expone datos (G-TENANT).
4. Dependencia de Postgres 16+ y de la semántica `SET LOCAL ROLE` (ver `rls.ts`).
5. Sin audit log ni retención definida (G-COMPLIANCE-AUDIT, Ley 1581: sin validación legal en el repo).

## Fora de escopo nesta fase
- Tablas de M1–M48 (excepto las tres de tenant/auth).
- Particionamiento, réplicas de lectura, backups automatizados (ver `infra-ci-deploy.md`).
- Datos de biometría (G-DPA-BIO, G-DPA-BIO-STAFF).
- Almacenamiento de archivos (documentos M16).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- DM-1: Eliminar o integrar `0001_tenant_rls_skeleton.sql` y dejar una sola migration 0001. E0. G-TENANT.
- DM-2: Test de migración sobre base vacía con journal. E0. G-TENANT.
- DM-3: Tablas `units`, `persons`, `unit_members` con RLS y test de fuga (M1). E1. G-TENANT.
- DM-4: Tablas de PQRS con plazo y tipo (M5). E1–E2. G-LEGAL-PQRS.
- DM-5: Tablas de reservas y áreas comunes (M7). E2. G-TENANT.
- DM-6: Tabla de transacciones Wompi con idempotencia (M9). E3. G-FIN-RECON.
- DM-7: Audit log append-only (M34). E4. G-COMPLIANCE-AUDIT.
- DM-8: Tablas de visitantes con retención y aviso (M3). E1. G-DPA-BIO.
- DM-9: Tablas de aprobaciones y votos (M36). E4. G-COUNCIL-SHELL.
- DM-10: Remover `dev-store` y `dev-fixtures` del camino de producción. E1. G-TENANT.
