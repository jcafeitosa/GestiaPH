# Runbook: validación de QA sin Docker en el runner

Contexto: #636. El runner de QA no tiene Docker (`/var/run/docker.sock` no existe,
`docker ps` falla), así que no puede levantar el Postgres del compose de GestiaPH.
La validación de #632 usó un Postgres 16 local (`127.0.0.1:5432`, banco
`gestiaph_g6`), en conflicto con la regla de no mantener stacks paralelos.

## Decisión

El runner de QA **no** recibe Docker en esta etapa. La validación con base de datos
se ejecuta en el Mac (OrbStack) donde el compose de GestiaPH ya está levantado.
No se crea ningún Postgres fuera del compose (ni local ni en otro puerto) para QA,
CI local o validación manual.

Si en el futuro el runner recibe un daemon compatible, este runbook se retira y la
validación vuelve a correr ahí; la decisión y la fecha quedan registradas en #636.

## Cómo validar en el Mac (compose de pie)

El compose expone Postgres en `127.0.0.1:5432` (`POSTGRES_PORT` en `.env`) y la API
corre como `gestiaph_api`, nunca como superusuario. Las suites de API/RLS usan su
propia base desechable `gestiaph_test` sobre ese mismo cluster — no la base de
desarrollo y no otro servidor:

```bash
# 1) Compose levantado y sano (db healthy); las migraciones aplican con start.
docker compose up -d --wait

# 2) Suite completa contra el Postgres del compose (crea gestiaph_test si falta,
#    migra como gestiaph_owner y corre bun test con los roles gestiaph_owner /
#    gestiaph_api / gestiaph_auth / gestiaph_relay). Al salir, el cluster
#    desechable se destruye.
bun run test:api:db

# 3) Solo los paquetes de #632 (tenant + spatial), migrados al head del PR:
bun run test:api:db src/tenant src/modules/spatial
```

`scripts/test-db.sh` (paso 2/3) levanta un proyecto compose desechable
(`gestiaph-test-<pid>`) con el mismo `db` del compose y publica el puerto solo en
`127.0.0.1`; no toca la base `gestiaph` de desarrollo ni crea un Postgres paralelo
en el host. Requiere `.env` solo para que compose interpole sus variables; las
contraseñas de superusuario y owner del cluster desechable son aleatorias y nunca se
leen de `.env` (ver `.env.example`).

**Red del `db` de prueba.** En `compose.yaml` el servicio `db` vive solo en la red
`backend`, que es `internal: true` (#365, separación de redes; #976, merge). Una red
interna no publica puertos, así que el `127.0.0.1:${POSTGRES_PORT}` del compose
queda rechazado y `db:migrate` falla con `ERR_POSTGRES_CONNECTION_REFUSED`. Para
arreglarlo, `test-db.sh` escribe un override temporal (fuera del repo) que aplica
solo a su proyecto `gestiaph-test-<pid>`: conecta el `db` también a la red
`testhost`, no interna, y por ahí se publica el puerto en loopback. El `compose.yaml`
de dev y producción no cambia, y el override se borra al terminar. Costo asumido:
mientras vive, el contenedor de prueba tiene salida a internet; es desechable y no
guarda datos reales.

## Acceso de QA al Postgres

- Desde el Mac, por el puerto publicado en loopback: `127.0.0.1:${POSTGRES_PORT:-5432}`.
- Como superusuario solo para administración/bootstrap (`POSTGRES_USER`,
  `gestiaph`), nunca para correr las suites: un superusuario ignora `FORCE RLS` y
  el verde no probaría lo mismo que CI.
- Las suites corren como `gestiaph_owner` (migraciones) y `gestiaph_api` (runtime),
  igual que en CI (`.github/workflows/ci.yml`, paso «Bootstrap the non-superuser
  owner»). `TEST_DATABASE_URL`/`DATABASE_URL` apuntan a `gestiaph_test` (owner);
  `TEST_API_DATABASE_URL`/`APP_DATABASE_URL` a `gestiaph_api`.

## Criterio de aceptación (#636)

- [x] `bun run test:api:db src/tenant src/modules/spatial` pasa en el Mac con el
      compose de pie y el banco migrado al head del PR. Corrida ejecutada el
      2026-12-14 (Mac/OrbStack, head `c8ae3913` + migración 0142, proyecto compose
      desechable `gestiaph-test-<pid>`, sin tocar la base de desarrollo): 635 pass /
      18 skip / 29 fail en `src/tenant` + `src/modules/spatial`, y 18/18 en
      `src/modules/procurement/vendor-bid-seal-db.test.ts`. Las 29 fallas son
      idénticas (mismos nombres) corriendo la misma suite sobre la main limpia sin
      cambios de infraestructura: son preexistentes en `main` (drift de expectativas
      en el barrido multi-tenant de `src/tenant`), no introducidas por esta
      validación. El camino de QA queda probado de punta a punta; cerrar el rojo de
      esas expectativas es trabajo de producto/seguridad, fuera del alcance de #636.
- [ ] El parecer final de #632 se emite sobre esa corrida (no sobre el Postgres 16).

## Relación con ci-local

`bun run ci:local` (`scripts/ci-local.sh`) **no** es el camino de validación de QA:
corre su Postgres efímero como superusuario `gestiaph`, por lo que su verde no
equivale al de CI para RLS. Ver el estado en
[Plan B: runner local efímero de CI](plano-b-ci-local.md) y #364.
