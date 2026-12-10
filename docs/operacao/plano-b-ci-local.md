---
title: Plan B — CI local con runner self-hosted efímero
status: draft (no activo)
owner: SRE
locale: es-CO
---

# Plan B: CI local con runner efímero (no activo)

**Estado:** preparado, **no activado**. Solo se activa si el PR #235 (mitigación del rate limit de CodeQL) no resuelve el cuello de botella. Autorizado por Julio en principio; la activación requiere su Mac y la revisión del CISO.

## 1. Qué es
Un runner de GitHub Actions **efímero** (un job y se destruye) en un contenedor de OrbStack en el Mac de Julio, solo para `jcafeitosa/GestiaPH` y solo para los jobs pesados: API tests, Tenant RLS, MQTT, Docker build y CodeQL. Archivos: `infra/ci-runner/compose.yaml` y `infra/ci-runner/.env.example`.

## 1b. Condiciones del CISO (bloqueantes antes de pedir el Mac o el token)
1. **El control real contra forks es de configuración, no de `runs-on`.** El workflow de un PR de fork es el del propio PR, así que una expresión `runs-on` en el repositorio no protege. Julio debe confirmar en Settings → Actions → General → *Fork pull request workflows*: **"Require approval for all outside collaborators"**; es un paso obligatorio de activación.
2. **`dind` privilegiado equivale a root en la VM de OrbStack para quien controle un job.** El runner solo atiende `push` y PRs de ramas del propio repositorio; **nunca** release ni publish (`container-publish.yml` y `release-please.yml` quedan en runners hospedados).
3. **Sin almacén de imágenes persistente:** `/var/lib/docker` del `dind` va en `tmpfs` (se borra al recrear). Fijar `docker:dind` y el runner por digest.
4. **Bloquear egress** del contenedor hacia `host.docker.internal`, la LAN y otros proyectos compose; permitir solo GitHub, registros y paquetes necesarios. **Prueba de aceptación obligatoria:** un job de prueba debe fallar al conectar al host y a la LAN.
5. **El PAT con *Administration: Read and write* equivale a la llave del repositorio:** vigencia máxima de 30 días, guardado en el Keychain (no en un `.env` en claro) y, de preferencia, un registrador de runners separado (GitHub App con solo ese permiso).

## 2. Riesgo principal: el repositorio es público
Un runner self-hosted en un repo público puede ejecutar código de cualquier PR de un fork. Reglas obligatorias antes de activar:
1. **Ningún job de un fork usa el runner.** `runs-on` elige el runner local solo si el evento no es `pull_request` o si `github.event.pull_request.head.repo.full_name == github.repository`; en otro caso, `ubuntu-latest`. El interruptor es la variable de repositorio `CI_RUNS_ON`: vacía, todo corre en GitHub; con valor, solo los PRs de ramas del propio repositorio y los push van al runner local. No requiere PR para apagarlo.
2. **Nunca `pull_request_target`** ni `workflow_run` con checkout de código del PR.
3. En Settings → Actions: exigir aprobación para PRs de colaboradores externos y de forks; runner registrado a nivel de **repositorio** (no de organización), con etiqueta propia `gestiaph-ci-local`.
4. Sin secretos en esos jobs (hoy usan solo `GITHUB_TOKEN`; no añadir secretos de despliegue al CI de PR).
5. Runner **efímero** (`--ephemeral`): cada job corre en un contenedor limpio y el PAT se borra del entorno antes de ejecutar jobs.

## 3. Aislamiento de datos locales
- Proyecto compose propio (`gestiaph-ci-runner`), red y volúmenes propios.
- **Sin socket de Docker del host y sin bind mounts**: Docker para los jobs viene de un sidecar `dind` que no ve los volúmenes del host. No puede tocar `gestiaph_db-data` ni ningún otro volumen de GestiaPH. No se borra ningún volumen existente.
- Límites: 4 CPU y 12 GiB de memoria; los puertos del stack de desarrollo del Mac no se tocan.

## 4. Rate limit de la API de GitHub
- Los jobs siguen usando `GITHUB_TOKEN`; CodeQL corre con el CLI local y se sube un solo SARIF por ejecución. El gate decide con el SARIF local (PR #235: valida, reintenta y falla cerrado) y no depende de la API.
- La subida del SARIF a Code scanning mantiene el reintento con backoff; si falla queda una advertencia y el gate ya decidió.
- Ya activos: cancelar ejecuciones en curso al hacer push y un solo upload por ejecución.

## 5. Para activar (pasos exactos, requieren a Julio)
1. Julio crea un **token fine-grained** limitado a `jcafeitosa/GestiaPH` con permiso *Administration: Read and write* (solo registro de runners) y lo guarda en `infra/ci-runner/.env` en su Mac (`GITHUB_PAT=`). Nunca se commitea ni se comparte por chat.
2. En el Mac de Julio: `docker compose -f infra/ci-runner/compose.yaml --env-file infra/ci-runner/.env up -d` (OrbStack). Comprobar que aparece un runner ocioso con la etiqueta `gestiaph-ci-local` en Settings → Actions → Runners.
3. SRE abre un PR que cambia `runs-on` de los jobs pesados según la regla de la sección 2 y se define `CI_RUNS_ON` como `["self-hosted","gestiaph-ci-local"]`. Revisión del CISO antes del merge.
4. Reversión inmediata: vaciar `CI_RUNS_ON` (todo vuelve a `ubuntu-latest`) y `docker compose ... down` en el Mac.
5. Antes de activar: fijar `ghcr.io/actions/actions-runner` por versión verificada y por digest (2.339.0 es la última etiqueta vista) y confirmar la imagen `docker:dind`.

## 6. Qué no hace
No sustituye `ubuntu-latest` por defecto, no corre PRs de forks, no usa `pull_request_target`, no monta carpetas del Mac y no despliega nada.

## 7. Sin verificar
No se probó en OrbStack ni con un runner real (no hay Docker en el entorno del SRE). La sintaxis de `configs.content` y la expresión de `runs-on` deben probarse en el primer arranque, con un PR de prueba de la misma rama.
