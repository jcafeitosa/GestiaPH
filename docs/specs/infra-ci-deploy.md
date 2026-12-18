# Infra, CI y despliegue: spec técnica
Status: `parcial`. CI real en GitHub Actions (tests de API y de contratos, typecheck web, RLS con Postgres, build Docker, release-please, publicación de imágenes). Compose de referencia local. Sin staging ni producción. Sin IaC. Branch protection sólo documentado.

Gates:
- G-STAGING: abierto. Bloquea prod. "Staging Compose espelho antes día 45"; falta ambiente nombrado (`docs/programa/critico-consolidado.md`, fila G-STAGING).
- G-OPS: en progreso. Runbook P1 portería/MQTT; status page y dominio pendientes (`docs/programa/critico-consolidado.md`, fila G-OPS).
- G-TENANT: abierto. Requiere "test fuga CI merge blocker": el job `tenant-rls` existe, pero no es requerido en branch protection (no verificable en el repo).
- G-PROGRAM-DOC: cumplido (documental).
- Fuente: `docs/programa/critico-consolidado.md`.

Fuentes:
- [versionado y updates](../ops/versioning-and-updates.md) (referencia)
- [runbooks y playbook](../ops/) (referencia; no verificados en esta spec)

## Escopo
Entra: workflows `.github/workflows/{ci.yml, container-publish.yml, release-please.yml}`; `compose.yaml`; `apps/api/Dockerfile`; `apps/web/Dockerfile`; `.env.example`; `release-please-config.json`; `.release-please-manifest.json`; `renovate.json5`; `infra/mqtt/mosquitto.conf`.

No entra: despliegue a staging/prod (no existe), orquestador (Kubernetes, ECS: sólo mencionado en docs), dominio y DNS, backups, observabilidad.

Público: operadores e ingenieros. Sin público P-XXX.

## Atores e permissões
- GitHub Actions: `permissions: contents: read` en CI (`ci.yml`, bloque `permissions`); `contents: read`, `packages: write` en publicación (`container-publish.yml`); `contents: write`, `pull-requests: write` en release-please (`release-please.yml`).
- Registro: `ghcr.io/${{ github.repository_owner }}/gestiaph-api` y `gestiaph-web` (`container-publish.yml`, bloque `env`).
- Secretos: `GITHUB_TOKEN` (CI y publicación). Sin secretos de Wompi ni Better Auth en CI.
- Branch protection: documentado en `docs/ops/versioning-and-updates.md`; no hay evidencia en el repo de su configuración.

## Capacidades (numeradas, testables)
1. CI en push y PR a `main` con concurrencia cancelable (`ci.yml`, bloques `on` y `concurrency`).
2. Job `repo-sanity`: verifica `AGENTS.md`, `README.md`, `compose.yaml`, `.ok/`, `.graphify/`, `renovate.json5`; corre `bun run graphify:check` (`ci.yml`).
3. Job `api`: `bun install --frozen-lockfile --ignore-scripts` y `bun test` en `apps/api` (`ci.yml`).
4. Job `tenant-rls`: Postgres `postgres:19` como servicio, `bun run db:migrate`, `bun test` con `TEST_DATABASE_URL` (`ci.yml`).
5. Job `containers`: `docker compose build` con `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET` y `WOMPI_ENV` como placeholders de build en el bloque `env` del job (`ci.yml`).
6. Release: release-please en push a `main` con `release-type: node`, `changelog-path: CHANGELOG.md` (`release-please.yml`; `release-please-config.json`).
7. Publicación de imágenes al publicar un release (`container-publish.yml`, `release: published`). API (`apps/api/Dockerfile`): `ghcr.io/<owner>/gestiaph-api` con tags `<tag>` (= `github.event.release.tag_name`) y `latest`. Web (`apps/web/Dockerfile`): `ghcr.io/<owner>/gestiaph-web` con tags `<tag>` y `latest`.
8. Stack local (`compose.yaml`): `db` (Postgres 19), `migrate` (ejecuta `db:migrate` y termina), `mqtt` (Mosquitto 2), `api`, `web`. No hay servicios Redis ni NATS.
9. Healthchecks: API `wget /health` (`compose.yaml`, servicio `api`; `apps/api/Dockerfile`); web `wget /health` (`compose.yaml`, servicio `web`; `apps/web/Dockerfile`).
10. Renovate: agrupa GitHub Actions, imágenes Docker y npm raíz; zona horaria `America/Sao_Paulo`; lunes antes de 6 am (`renovate.json5`).
11. Job `contracts`: `bun install --frozen-lockfile --ignore-scripts` y `bun run test:contracts` en la raíz (`ci.yml`).
12. Job `web-typecheck`: `bun install --frozen-lockfile --ignore-scripts` y `bun run typecheck:web` en la raíz (`ci.yml`).

## Modelo de dados
No aplica. Postgres y volumen `db-data` en `compose.yaml` (servicio `db`, `volumes`). Ver `data-model.md`.

## API e contratos
- Puertos: API 3000 (`compose.yaml`, servicio `api`, `API_PORT`), web 80 (`WEB_PORT`, 8080 local).
- Variables de entorno de runtime API (`compose.yaml`, servicio `api`, `environment`): `PORT`, `APP_ENV`, `DATABASE_URL`, `MQTT_BROKER`, `GESTIAPH_VERSION`, `GESTIAPH_E0_DEV_AUTH` (default `0`), `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `STAFF_PII_KEY` e `STAFF_PII_INDEX_KEY` (32 bytes base64, obrigatórias em produção; chaves distintas; índice de duplicados separado da chave de cifragem), `STAFF_PII_ALLOW_DEV_KEY` (`1` só em desenvolvimento local, chave fixa de dev; recusada com `APP_ENV=production`), `WEB_ORIGIN`, `PUBLIC_SITE_URL`, `PUBLIC_APP_URL`, `API_PUBLIC_URL`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `EMAIL_FROM`, `WOMPI_ENV`, `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET`. No existe `REDIS_URL`.
- `.env.example`: valores locales. Incluye `WOMPI_*`.

## Integrações e eventos
- GitHub Container Registry (`ghcr.io`).
- Release-please (GitHub Action `googleapis/release-please-action@v4`).
- Renovate (bot externo, configuración en `renovate.json5`).
- Mosquitto: `infra/mqtt/mosquitto.conf` montado en el servicio `mqtt` de `compose.yaml`. No hay código de la API que publique en MQTT (ver `apps-api.md`).

## Estado real no repo (evidência)
Workflows:
- `.github/workflows/ci.yml`: 6 jobs (`repo-sanity`, `api`, `contracts`, `web-typecheck`, `tenant-rls`, `containers`). Trigger `push` y `pull_request` a `main`.
- `ci.yml`, job `containers`: placeholders literales en `env` para `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET` y `WOMPI_ENV` (no son secretos reales; el archivo ya lo indica en un comentario).
- `.github/workflows/container-publish.yml`: trigger `release: published`. **No ejecuta tests** antes de publicar (sólo checkout, build y push).
- `.github/workflows/release-please.yml`: trigger `push` a `main`.
- Ausente: workflow de deploy, de staging, de prod, de `apps/marketing`, de `apps/web` tests, de `packages/openbot-plugin`.

Docker:
- `apps/api/Dockerfile`: `oven/bun:1.4.5-alpine`; `bun install --frozen-lockfile --ignore-scripts --production`; `USER bun`; `EXPOSE 3000`; `CMD ["bun","src/index.ts"]`.
- `apps/web/Dockerfile`: `oven/bun:1.4.5-alpine` para build (`bun run --cwd apps/web build`), luego `nginx:1.30-alpine`; copia `apps/web/nginx.conf` y `apps/web/public/health`; `EXPOSE 80`.
- `apps/marketing`: sin Dockerfile.

Compose (`compose.yaml`):
- `POSTGRES_PASSWORD` obligatorio (`${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD}`, servicios `db` y `x-database-url`).
- `GESTIAPH_E0_DEV_AUTH: ${GESTIAPH_E0_DEV_AUTH:-0}` (servicio `api`): dev auth desactivado por defecto; `1` sólo en entorno local. Un despliegue con compose sin definir la variable no activa dev headers.
- Servicios levantados: `db`, `migrate`, `mqtt`, `api`, `web`. Redis y NATS no están en `compose.yaml` ni en `.env.example`, y ningún paquete de `apps/api` (`package.json`) ni de `packages/` los referencia.
- `mqtt` monta `./infra/mqtt/mosquitto.conf` (`infra/mqtt/mosquitto.conf` existe), más `secrets/passwd` y `secrets/acl`.

Configuración:
- `.env.example`: `APP_ENV=production` (falla cerrado, #454: copiar el ejemplo nunca abre modo desarrollo; el stack local exige cambiarlo a `development` de forma deliberada), `GESTIAPH_E0_DEV_AUTH=0`, `STAFF_PII_ALLOW_DEV_KEY=0`, `BETTER_AUTH_SECRET=` (vacío, obligatorio: generar con `openssl rand -base64 32`), `WOMPI_*` con valores `replace_me` / `pub_test_replace_me` / `prv_test_replace_me`.
- `release-please-config.json`: `package-name: gestiaph`, `pull-request-title-pattern: chore: release ${version}`.
- `.release-please-manifest.json`: versión `0.2.1`.
- Versiones en código: `apps/api/package.json`, `apps/web/package.json` y `packages/contracts/package.json` 0.1.0; `apps/api/src/integrations/agents/constants.ts` `MCP_SERVER_VERSION` "0.2.0". `apps/api/src/health.ts` reporta `GESTIAPH_VERSION` ?? "0.1.0": bajo compose, `compose.yaml` (servicio `api`, `GESTIAPH_VERSION: ${GESTIAPH_VERSION:-0.2.1}`) hace que reporte 0.2.1; fuera de compose, 0.1.0. Ningún paquete ni `MCP_SERVER_VERSION` coincide con el manifest 0.2.1.
- `renovate.json5` referencia `docs/engineering/stack-catalog.md` (referencia).

Docs de operación:
- `docs/ops/versioning-and-updates.md`: SemVer, política "latest", Renovate, runtime conteinerizado con imágenes `ghcr.io/jcafeitosa/gestiaph-api` y `gestiaph-web`.
- Inconsistencia: la doc usa `jcafeitosa` fijo; el workflow usa `github.repository_owner`. Coinciden sólo si el owner es `jcafeitosa`.

Estado de gates de infra:
- G-STAGING abierto; sin ambiente.
- Sin evidencia de backups, réplicas, observabilidad ni SLA en el repo.

## Critérios de aceite para desenvolvimento
1. `GESTIAPH_E0_DEV_AUTH` default `0` en `compose.yaml` (ya cumplido). Mantener: un despliegue sin variable explícita no debe activar dev auth (criterio para cerrar riesgo de API-1).
2. `container-publish.yml` debe depender de `ci.yml` (tests y build) antes de publicar; test: un release con tests rotos no publica.
3. `tenant-rls` debe ser required status check en branch protection (verificable con `gh api repos/…/branches/main/protection`).
4. Versión de `apps/api/package.json`, `health.ts` y `.release-please-manifest.json` coinciden tras cada release (test en `repo-sanity`).
5. `docker compose build` y `docker compose up -d` levantan `db`, `api` (healthy) y `web` (healthy) con `.env` de ejemplo.
6. `POSTGRES_PASSWORD` del job `tenant-rls` no debe ser un literal en `ci.yml` (usar secreto dedicado). Hoy es el literal `gestiaph-ci-ephemeral`, no `GITHUB_TOKEN`.

## Riscos e dependências (máx 5)
1. Staging y producción no existen: G-STAGING abierto bloquea cualquier despliegue real.
2. Dev auth: default `0` en compose y `.env.example`; riesgo sólo si se activa `GESTIAPH_E0_DEV_AUTH=1` en un despliegue.
3. Publicación de imágenes sin tests previos (`container-publish.yml`).
4. Versiones desalineadas entre manifest, paquetes y MCP.
5. Dependencia de servicios externos (GitHub, ghcr.io, Renovate, Wompi sandbox) sin fallback documentado.

## Fora de escopo nesta fase
- Kubernetes, ECS, Terraform, IaC.
- Dominio público, TLS, CDN, WAF.
- Backups, restauración, réplicas, alta disponibilidad.
- Observabilidad (M37) y status page (G-OPS).
- Watchtower, Flux, Argo CD (sólo mencionados en docs).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- INF-1: Default de `GESTIAPH_E0_DEV_AUTH` a `0` en compose; `1` sólo en `.env` local. E0. G-TENANT. (Default ya en `0`; falta sólo verificación en CI.)
- INF-2: `container-publish.yml` con `needs` del job de tests. E0. G-TENANT.
- INF-3: Marcar `tenant-rls` y `api` como required checks en branch protection (documentar y verificar). E0. G-TENANT.
- INF-4: Ambiente de staging con compose espejo y secretos por entorno. E1. G-STAGING.
- INF-5: Job de build y test de `apps/web` y `apps/marketing` en CI. E1. G-DOC-E0.
- INF-6: Sincronizar versiones (manifest, package.json, MCP, health) en release. E0. G-PROGRAM-DOC.
- INF-7: Secreto dedicado para contraseña de Postgres en CI (en lugar del literal en `ci.yml`). E0. G-TENANT.
- INF-8: Runbook de backup y restauración de Postgres. E5. G-OPS.
- INF-9: Alineación de owner en imágenes y docs (`github.repository_owner` vs `jcafeitosa`). E0. G-DOC-E0.
