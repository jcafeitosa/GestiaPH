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

Sem a senha do relay, a suíte da API falha em quatro testes de `outbox relay functions (0091, Postgres)` com `RELAY_DATABASE_URL is not set`. Sob `bun test`, o cliente do relay lê `TEST_RELAY_DATABASE_URL` (`apps/api/src/db/client.ts:38`). A CI faz isso sozinha: gera a senha e exporta a URL.

Para rodar localmente, uma vez por base de teste, como superusuário:

```sh
psql -v ON_ERROR_STOP=1 -v owner_password="$OWNER_PW" -v api_password="$API_PW" \
  -v relay_password="$RELAY_PW" -d gestiaph_test -f infra/postgres/sql/owner-bootstrap.sql
export TEST_RELAY_DATABASE_URL="postgres://gestiaph_relay:$RELAY_PW@127.0.0.1:5432/gestiaph_test"
```

A senha do relay é de teste e não deve ir para o repositório. Sem `relay_password` o bootstrap cria o role como `NOLOGIN`, e os quatro testes continuam falhando. O bootstrap cria o role, então não é preciso criá-lo à mão. Só falta a senha.
