# Runbook: rol dueño de base de datos (gestiaph_owner)

Contexto: G-TENANT. La API y las migraciones corren como `gestiaph_owner`, un dueño **no superusuario**. Un superusuario
salta RLS aunque la tabla tenga FORCE, así que ningún entorno debe conectarse como superusuario una vez creado el dueño.

## Orden obligatorio

1. El superusuario crea el dueño y concede a `gestiaph_app` la membresía con `SET`. Es idempotente:
   `psql -v ON_ERROR_STOP=1 -v owner_password=... -f infra/postgres/sql/owner-bootstrap.sql`
2. Solo después, las migraciones y la API corren como `gestiaph_owner`.

Dev (`compose.yaml`) lo hace solo en la primera inicialización del volumen, con `infra/postgres/init/10-owner-role.sh`.
Requiere `POSTGRES_OWNER_PASSWORD`. CI (`.github/workflows/ci.yml`) lo hace en los jobs `api` y `tenant-rls`.

## Rol de login del relay (`gestiaph_relay`)

El bootstrap crea `gestiaph_relay` (migración 0091). Solo lee la lista de tenants con eventos pendientes y ejecuta `outbox_list_tenants_with_pending`. No tiene `BYPASSRLS`, no hereda de `gestiaph_app` y no tiene privilegios de tenant.

- Sin `relay_password` (`-v relay_password=...` o `POSTGRES_RELAY_PASSWORD` en compose) el rol queda `NOLOGIN`. Ningún proceso del relay puede autenticarse hasta que se defina la contraseña.
- Con `relay_password`, el proceso del relay usa `RELAY_DATABASE_URL` solo para la lista. El trabajo por tenant sigue con `DATABASE_URL` como `gestiaph_owner`/`gestiaph_app`.
- Antes de migrar una base ya existente, vuelva a ejecutar el bootstrap (es idempotente): la migración 0091 concede privilegios a `gestiaph_relay`, y el rol debe existir.

## Rol de login de auth (`gestiaph_auth`)

El bootstrap crea `gestiaph_auth` siempre como `NOLOGIN` (migración 0116 le concede privilegios sobre las tablas de Better Auth). Solo queda con `LOGIN` cuando se pasa `auth_password`: `-v auth_password=...` o `POSTGRES_AUTH_PASSWORD` en compose. Sin esa contraseña, ninguna conexión de auth puede autenticarse.

- En una base ya existente, vuelva a ejecutar el bootstrap con `-v auth_password=...` antes de arrancar la API con `AUTH_DATABASE_URL`. Es idempotente.
- El rol no tiene `BYPASSRLS`, no es superusuario y no hereda privilegios. Sus grants son por columna y solo sobre las tablas de identidad.

## Reparar una base de dev migrada antes por el superusuario

Síntoma: `permission denied to set role "gestiaph_app"` o `permission denied to grant role "gestiaph_app"` al migrar
como dueño. Las tablas siguen siendo del superusuario.

1. Corre el paso 1 de arriba contra esa base.
2. Corre una vez: `psql -v ON_ERROR_STOP=1 -U gestiaph -d gestiaph -f infra/postgres/sql/repair-existing-dev-owner.sql`
   Reasigna al dueño todos los objetos del superusuario en esa base. Es idempotente.

**No ejecutar en producción.** Cambia el dueño de cada objeto de esa base.

## Guarda de arranque de la API

`apps/api/src/index.ts` consulta el rol de conexión antes de escuchar (`apps/api/src/db/role-guard.ts`):

`SELECT rolsuper OR rolbypassrls AS unsafe FROM pg_roles WHERE rolname = current_user`

- `APP_ENV=production` (o `NODE_ENV=production`): si `unsafe` es `true`, o si la consulta no devuelve fila, la API aborta
  el arranque con `refusing to start: ... gestiaph_owner`. Nunca arranca como superusuario o `BYPASSRLS` en producción.
- Desarrollo y test: solo emite `console.warn`, para no romper `bun test` ni el CI.
- Si la guarda falla al arrancar en producción, conecte la API con `DATABASE_URL` del dueño `gestiaph_owner`
  (ver `.env.example`). No la desactive.

## Verificación

- `select rolname, rolsuper, rolbypassrls from pg_roles where rolname like 'gestiaph%'`: el dueño debe estar en `f` y `f`.
- `select pg_get_userbyid(relowner) from pg_class ... where relkind = 'r'` en `public`: solo `gestiaph_owner`.
- `bun test src/tenant/rls-inventory.test.ts` con `TEST_DATABASE_URL` del dueño: 7 pass.

## Testes locais: relay (`TEST_RELAY_DATABASE_URL`)

`bun run test:api:db` sobe um cluster PostgreSQL Compose descartável, cria o role `gestiaph_relay` somente nesse cluster com uma senha aleatória por execução e remove o volume no encerramento. O role existe apenas para a suíte de teste; nenhum cluster compartilhado é alterado. A conexão do relay aponta para `gestiaph_test` nesse mesmo cluster temporário.

O script também resolve o container e a porta publicados pelo mesmo projeto Compose, evitando misturar instâncias entre `docker exec` e os clientes da API. Não reutilize nem pré-provisione `gestiaph_relay` em desenvolvimento ou produção para executar a suíte.
