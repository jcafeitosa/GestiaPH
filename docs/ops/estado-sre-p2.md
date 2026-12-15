---
title: Estado SRE P2 (RF-183) — verificación 2026-12-14
status: accepted
locale: es-CO
owner: SRE
date: 2026-12-14
refs: "#455"
---

# Estado SRE P2 — ítem por ítem (RF-183, #455)

Verificación de cada bullet P2 de la revisión SRE del 2026-12-10 contra `main`
al 2026-12-14. «Hecho» exige evidencia `path:línea`; lo que no se pudo probar
queda como pendiente con dueño, no como hecho. Los runbooks de DR, deploy/
rollback y base degradada se consolidan en
[runbook-deploy-rollback-dr.md](runbook-deploy-rollback-dr.md).

## 1. CI y workflows

| Ítem P2 | Estado 2026-12-14 | Evidencia / próximo paso |
| --- | --- | --- |
| `timeout-minutes` en todos los jobs | **Hecho en este PR** | Los 13 jobs de `ci.yml` sin timeout recibieron uno (15–60 min según job); `backup-restore-drill` ya lo tenía. En `release-please.yml` el job `publish` es llamada a workflow reutilizable: no admite `timeout-minutes` en el caller; el job real ya lo tiene (`container-publish.yml`). Security/release/runner-smoke ya traían timeout en todos sus jobs |
| `cancel-in-progress` solo en PR | Ya resuelto antes | `ci.yml`: cancel only off-main (`github.ref != 'refs/heads/main'`); idem `security.yml`; `container-publish`/`release-please` con `false` |
| Fallback de contraseña en CI con `format()` ×7 | Ya resuelto antes | Sin ocurrencias de `format(` en `.github/workflows/` (grep 2026-12-14); reestructurado en #894 |
| `repo-sanity` sin `--ignore-scripts` | **Pendiente consciente** | `bun install --frozen-lockfile` en `repo-sanity` corre el `postinstall`, que instala Graphify y el job lo necesita después (`bun run graphify:check`). Agregar `--ignore-scripts` sin otro canal de instalación rompe el check: dueño SRE, resolver instalando Graphify explícito en el job |

## 2. Contenedores y compose

| Ítem P2 | Estado 2026-12-14 | Evidencia / próximo paso |
| --- | --- | --- |
| Límites de recursos (`mem_limit`, `cpus`, `pids_limit`) | **Hecho en este PR** | Todos los servicios de `compose.yaml` y `compose.runtime.yaml` con techos generosos de dev/staging; validado con `docker compose config` |
| nginx como root | Resuelto antes (web) | `apps/web/Dockerfile` usa `nginxinc/nginx-unprivileged`; `browser-egress` corre como `user: proxy` con `no-new-privileges` |
| `read_only` / `cap_drop` generalizados | Pendiente | No se aplicaron en bloque: varios servicios escriben en disco/volúmenes propios y un `read_only` global sin probar por servicio rompería arranque. Dueño SRE: aplicar por servicio con prueba de arranque |
| `.dockerignore` sin secretos ni tooling | **Hecho en este PR** | Agregados `infra/mqtt/secrets`, `.claude`, `.cursor`, `design-system` (los builds solo copian `apps/`/`packages/` vía `COPY`, verificado en los Dockerfiles) |
| HEALTHCHECK duplicado Dockerfile/compose | Pendiente menor | Sigue en `apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/marketing/Dockerfile` y en compose; dueño SRE |
| Rango UDP 50000–50100 en OrbStack | Pendiente menor | `compose.yaml` (servicio livekit) conserva el rango; el `--remove-orphans` es instrucción operativa, no config del repo |
| `openapi()` sin condición en producción | Ya resuelto antes | `apps/api/src/app.ts`: `ROUTE_LIST_VISIBLE` solo en entornos dev; con eso se habilita `@elysiajs/openapi` |
| Versiones desalineadas | Pendiente menor | `apps/api/package.json` 0.1.0 vs `package.json` raíz 0.9.0; dueño SRE/release |

## 3. CODEOWNERS

| Ítem P2 | Estado 2026-12-14 | Evidencia / próximo paso |
| --- | --- | --- |
| CODEOWNERS con único mantenedor puede impedir autoaprobación | **Parcial: cobertura sí, personas no** | `.github/CODEOWNERS` ampliado a `compose.runtime.yaml`, `.dockerignore`, `docs/ops/`, `infra/mqtt/`, `infra/postgres/` y `sac-policy.ts`. Pero el repo tiene **exactamente un colaborador** (`@jcafeitosa`, verificado contra la API de GitHub el 2026-12-14): no hay segundo aprobador posible hasta que el CEO invite a otra persona. Queda documentado en el propio CODEOWNERS en vez de inventar un handle |

## 4. Runbooks SRE

| Runbook faltante (P2) | Estado 2026-12-14 | Dónde vive |
| --- | --- | --- |
| Backup/restore | Publicado antes | [runbook-backup-restore.md](runbook-backup-restore.md) (RPO/RTO, drill trimestral, job CI `backup-restore-drill`) |
| DR / failover | **Consolidado en este PR** | [runbook-deploy-rollback-dr.md](runbook-deploy-rollback-dr.md) §3 (sobre el runbook de backup: restore real es el failover del stack actual) |
| Deploy / rollback | **Consolidado en este PR** | [runbook-deploy-rollback-dr.md](runbook-deploy-rollback-dr.md) §1–2; promoción por digest en [runbook-staging-local.md](runbook-staging-local.md) §7 |
| Rotación de secretos | Publicado antes | [gestion-de-secretos.md](gestion-de-secretos.md) §Rotación; [rotacion-better-auth-secret.md](rotacion-better-auth-secret.md); rol dueño BD en [runbook-db-owner-role.md](runbook-db-owner-role.md) |
| Base degradada | **Consolidado en este PR** | [runbook-deploy-rollback-dr.md](runbook-deploy-rollback-dr.md) §4 (db healthcheck/crecimiento fuera de control: primero disco y conexiones, nunca reiniciar en loop) |
| Webhook Wompi | **Publicado en este PR** | [runbook-pago-wompi-no-reflejado.md](runbook-pago-wompi-no-reflejado.md) |
| LiveKit / egress | **Pendiente con dueño** | No existe runbook de operación LiveKit/egress (hay config en compose y doc de browser-egress para otro egress). Dueño: SRE; disparadores iniciales: servicio `livekit`/`egress` unhealthy y grabaciones que no cierran (SeaweedFS) |
| Expiración de certificados | Parcial | CA MQTT de producción: procedimiento completo en [runbook-porteria-mqtt.md](runbook-porteria-mqtt.md) §rotación de la CA. Certificados TLS públicos (ingress/dominios): sin inventario ni alerta de expiración en el repo. Dueño: SRE; pendiente inventario + chequeo programado |

## 5. Telemetría

| Ítem P2 | Estado 2026-12-14 |
| --- | --- |
| Retención de ADR-027 sin backend que la aplique | Pendiente: `/metrics` RED documentado en [observabilidade-api.md](observabilidade-api.md); sin backend de retención ni SLO medido (ver fila RED en [diccionario-kpis-sla.md](diccionario-kpis-sla.md)). Dueño: CTO/SRE |

## Referencias

- Revisión SRE origen: `docs/archive/2026-12/revisao/2026-12-10-sre.md` §P2
- [Runbook — deploy, rollback, DR y base degradada](runbook-deploy-rollback-dr.md)
- [Diccionario de KPIs y SLAs](diccionario-kpis-sla.md) §4 (RED/SLO)
