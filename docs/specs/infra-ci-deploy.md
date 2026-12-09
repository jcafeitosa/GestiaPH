# Infra, CI y despliegue: spec técnica
Status: `parcial`. CI real en GitHub Actions (tests de API, RLS con Postgres, build Docker, release-please, publicación de imágenes). Compose de referencia local. Sin staging ni producción. Sin IaC. Branch protection sólo documentado.

Gates:
- G-STAGING: abierto. Bloquea prod. "Staging Compose espelho antes día 45"; falta ambiente nombrado (`critico-consolidado.md`, línea 26).
- G-OPS: en progreso. Runbook P1 portería/MQTT; status page y dominio pendientes.
- G-TENANT: abierto. Requiere "test fuga CI merge blocker": el job `tenant-rls` existe, pero no es requerido en branch protection (no verificable en el repo).
- G-PROGRAM-DOC: cumplido (documental).
- Fuente: `docs/programa/critico-consolidado.md`.

Fuentes:
- [versionado y updates](../ops/versioning-and-updates.md) (líneas 1–47; referencia)
- [runbooks y playbook](../ops/) (referencia; no verificados en esta spec)

## Escopo
Entra: workflows `.github/workflows/{ci.yml, container-publish.yml, release-please.yml}`; `compose.yaml`; `apps/api/Dockerfile`; `apps/web/Dockerfile`; `.env.example`; `release-please-config.json`; `.release-please-manifest.json`; `renovate.json5`; `infra/mqtt/mosquitto.conf`.

No entra: despliegue a staging/prod (no existe), orquestador (Kubernetes, ECS: sólo mencionado en docs), dominio y DNS, backups, observabilidad.

Público: operadores e ingenieros. Sin público P-XXX.

## Atores e permissões
- GitHub Actions: `permissions: contents: read` en CI (`ci.yml:9-10`); `contents: read`, `packages: write` en publicación (`container-publish.yml:7-9`); `contents: write`, `pull-requests: write` en release-please (`release-please.yml:7-8`).
- Registro: `ghcr.io/${{ github.repository_owner }}/gestiaph-api` y `gestiaph-web` (`container-publish.yml:11-14`).
- Secretos: `GITHUB_TOKEN` (CI y publicación). Sin secretos de Wompi ni Better Auth en CI.
- Branch protection: documentado en `docs/ops/versioning-and-updates.md`; no hay evidencia en el repo de su configuración.

## Capacidades (numeradas, testables)
1. CI en push y PR a `main` con concurrencia cancelable (`ci.yml:3-14`).
2. Job `repo-sanity`: verifica `AGENTS.md`, `README.md`, `compose.yaml`, `.ok/`, `.graphify/`, `renovate.json5`; corre `bun run graphify:check` (`ci.yml:17-44`).
3. Job `api`: `bun install --frozen-lockfile --ignore-scripts` y `bun test` en `apps/api` (`ci.yml:46-61`).
4. Job `tenant-rls`: Postgres `postgres:alpine` como servicio, `bun run db:migrate`, `bun test` con `TEST_DATABASE_URL` (`ci.yml:63-99`).
5. Job `containers`: `docker compose build` con `POSTGRES_PASSWORD` de CI (`ci.yml:101-110`).
6. Release: release-please en push a `main` con `release-type: node`, `changelog-path: CHANGELOG.md` (`release-please.yml:11-19`; `release-please-config.json:1-10`).
7. Publicación de imágenes al publicar un release: API (`apps/api/Dockerfile`) y web (`apps/web/Dockerfile`), tags `<tag>` y `latest` (`container-publish.yml:30-48`).
8. Stack local: `db` (Postgres), `redis`, `mqtt` (Mosquitto), `nats` (2.15.3), `api`, `web` (`compose.yaml:4-107`).
9. Healthchecks: API `wget /health` (`compose.yaml:76-81`; `apps/api/Dockerfile:23-24`); web `wget /health` (`compose.yaml:93-97`; `apps/web/Dockerfile:23-24`).
10. Renovate: agrupa GitHub Actions, imágenes Docker y npm raíz; zona horaria `America/Sao_Paulo`; lunes antes de 6 am (`renovate.json5:1-28`).

## Modelo de dados
No aplica. Postgres y volúmenes en `compose.yaml:4-21` y `:100-103`. Ver `data-model.md`.

## API e contratos
- Puertos: API 3000 (`compose.yaml:75`, `API_PORT`), web 80 (`compose.yaml:92`, `WEB_PORT` 8080 local).
- Variables de entorno de runtime API (`compose.yaml:57-68`): `PORT`, `DATABASE_URL`, `REDIS_URL`, `MQTT_BROKER`, `GESTIAPH_VERSION`, `GESTIAPH_E0_DEV_AUTH` (default `0`), `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `WEB_ORIGIN`, `PUBLIC_SITE_URL`, `PUBLIC_APP_URL`.
- `.env.example` (`.env.example:1-39`): valores locales. Incluye `WOMPI_*` (`:26-32`).

## Integrações e eventos
- GitHub Container Registry (`ghcr.io`).
- Release-please (GitHub App/Action `googleapis/release-please-action@v4`).
- Renovate (bot externo, configuración en `renovate.json5`).
- Mosquitto: `infra/mqtt/mosquitto.conf` montado en compose (`compose.yaml:38`). No hay código que publique en MQTT (ver `apps-api.md`).

## Estado real no repo (evidência)
Workflows:
- `.github/workflows/ci.yml`: 4 jobs (`repo-sanity`, `api`, `tenant-rls`, `containers`). Trigger `push` y `pull_request` a `main`.
- `.github/workflows/container-publish.yml`: trigger `release: published`. **No ejecuta tests** antes de publicar.
- `.github/workflows/release-please.yml`: trigger `push` a `main`.
- Ausente: workflow de deploy, de staging, de prod, de `apps/marketing`, de `apps/web` tests, de `packages/openbot-plugin`.

Docker:
- `apps/api/Dockerfile`: `oven/bun:alpine`; `bun install --frozen-lockfile --ignore-scripts --production`; `USER bun`; `EXPOSE 3000`; `CMD ["bun","src/index.ts"]`.
- `apps/web/Dockerfile`: `oven/bun:alpine` para build (`bun run --cwd apps/web build`), luego `nginx:alpine`; copia `nginx.conf` y `public/health`; `EXPOSE 80`.
- `apps/marketing`: sin Dockerfile.

Compose (`compose.yaml`):
- `POSTGRES_PASSWORD` obligatorio (`compose.yaml:10`, `${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD}`).
- `GESTIAPH_E0_DEV_AUTH: ${GESTIAPH_E0_DEV_AUTH:-0}` (`compose.yaml:58`): dev auth desactivado por defecto; `1` sólo en entorno local. Un despliegue con compose sin definir la variable no activa dev headers.
- Redis y NATS levantados pero no usados por la API (ver `apps-api.md`).
- `mqtt` monta `./infra/mqtt/mosquitto.conf` (`compose.yaml:38`); existe (`infra/mqtt/mosquitto.conf`).

Configuración:
- `.env.example:1-39`: `APP_ENV=development`, `GESTIAPH_E0_DEV_AUTH=0`, `BETTER_AUTH_SECRET=` (vacío, obligatorio: generar con `openssl rand -base64 32`), `WOMPI_*=…replace_me`.
- `release-please-config.json:1-10`: `package-name: gestiaph`, `pull-request-title-pattern: chore: release ${version}`.
- `.release-please-manifest.json:1-3`: versión `0.2.1`.
- Versiones en código: `apps/api/package.json` 0.1.0; `apps/web/package.json` 0.1.0; `packages/contracts/package.json` 0.1.0; `apps/api/src/health.ts:5` default "0.1.0"; `constants.ts:16` MCP "0.2.0". Ninguna sincronizada con el manifest 0.2.1.
- `renovate.json5:10` referencia `docs/engineering/stack-catalog.md` (referencia).

Docs de operación:
- `docs/ops/versioning-and-updates.md` (47 líneas): SemVer, política "latest", Renovate, runtime conteinerizado con imágenes `ghcr.io/jcafeitosa/gestiaph-api` y `gestiaph-web`.
- Inconsistencia: la doc usa `jcafeitosa` fijo; el workflow usa `github.repository_owner`. Coinciden sólo si el owner es `jcafeitosa`.

Estado de gates de infra:
- G-STAGING abierto; sin ambiente.
- Sin evidencia de backups, réplicas, observabilidad ni SLA en el repo.

## Critérios de aceite para desenvolvimento
1. Sin `GESTIAPH_E0_DEV_AUTH` explícito, `compose.yaml` no debe activar dev auth en un entorno que no sea local (criterio para cerrar riesgo de API-1).
2. `container-publish.yml` debe depender de `ci.yml` (tests y build) antes de publicar; test: un release con tests rotos no publica.
3. `tenant-rls` debe ser required status check en branch protection (verificable con `gh api repos/…/branches/main/protection`).
4. Versión de `apps/api/package.json`, `health.ts` y `.release-please-manifest.json` coinciden tras cada release (test en `repo-sanity`).
5. `docker compose build` y `docker compose up -d` levantan `db`, `api` (healthy) y `web` (healthy) con `.env` de ejemplo.
6. `POSTGRES_PASSWORD` del job `tenant-rls` no usa `GITHUB_TOKEN` (usar secreto dedicado).

## Riscos e dependências (máx 5)
1. Staging y producción no existen: G-STAGING abierto bloquea cualquier despliegue real.
2. Dev auth por default en compose: riesgo de exposición si se despliega compose tal cual.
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
- INF-1: Default de `GESTIAPH_E0_DEV_AUTH` a `0` en compose; `1` sólo en `.env` local. E0. G-TENANT.
- INF-2: `container-publish.yml` con `needs` del job de tests. E0. G-TENANT.
- INF-3: Marcar `tenant-rls` y `api` como required checks en branch protection (documentar y verificar). E0. G-TENANT.
- INF-4: Ambiente de staging con compose espejo y secretos por entorno. E1. G-STAGING.
- INF-5: Job de build y test de `apps/web` y `apps/marketing` en CI. E1. G-DOC-E0.
- INF-6: Sincronizar versiones (manifest, package.json, MCP, health) en release. E0. G-PROGRAM-DOC.
- INF-7: Secreto dedicado para contraseña de Postgres en CI (no `GITHUB_TOKEN`). E0. G-TENANT.
- INF-8: Runbook de backup y restauración de Postgres. E5. G-OPS.
- INF-9: Alineación de owner en imágenes y docs (`github.repository_owner` vs `jcafeitosa`). E0. G-DOC-E0.
