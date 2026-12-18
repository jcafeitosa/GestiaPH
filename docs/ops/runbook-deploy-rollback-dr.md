---
title: Runbook — deploy, rollback, DR y base degradada
status: draft
locale: es-CO
owner: SRE
refs: "#455 (RF-183)"
---

# Runbook — deploy, rollback, DR y base degradada (stack compose)

Consolida lo que la revisión SRE P2 listaba como runbooks faltantes de DR,
deploy/rollback y base degradada. **Realidad actual:** no hay workflow de
deploy a producción en el repo; la promoción por digest está definida para el
staging local (ADR-033) y producción sigue pendiente de ADR-029. Este runbook
aplica al stack compose (`compose.yaml` / `compose.runtime.yaml`) y al staging
local; cuando exista deploy productivo, se actualiza el §1 con ese workflow y
este archivo deja de ser «borrador».

## 1. Deploy (promoción de una imagen aprobada)

1. Promover **por digest inmutable**, nunca por tag mutable: el digest salió del
   job `containers` en verde (staging local §7 describe la mecánica).
2. Antes de tocar nada: dump/backup caliente según
   [runbook-backup-restore.md](runbook-backup-restore.md) §2. Sin backup fresco
   no hay deploy con migraciones.
3. Aplicar migraciones **una sola vez** con el servicio `migrate`
   (rol dueño `gestiaph_owner`); la API nunca migra al arrancar.
4. Levantar el servicio nuevo y esperar healthcheck verde en compose antes de
   darlo por bueno. La API drena conexiones al parar (graceful shutdown:
   [runbook-graceful-shutdown.md](runbook-graceful-shutdown.md)), así que un
   `compose up -d` con recreación no corta webhooks a mitad de camino.
5. Verificar humo mínimo: `/health` de la API, login, y —si cambió pagos— un
   webhook de prueba firmado; si cambió MQTT, CONNECT autenticado en el
   prefijo de un tenant.

## 2. Rollback

1. Rollback = volver al **digest anterior** del servicio afectado
   (`compose up -d <servicio>` con el compose del release anterior). No se
   reconstruye «desde el código anterior» a mano en el host.
2. Migraciones: el repo no tiene down-migrations. Una migración ya aplicada
   **no se revierte**: el rollback de código convive con el esquema nuevo solo
   si la migración fue expandible (aditiva). Si no lo fue, la salida es
   restore desde el backup de §3, no un rollback improvisado.
3. Si el rollback de código deja el sistema sano, se declara incidente
   cerrado con postmortem; si no, se escala a DR (§3) y se congela el deploy.

## 3. DR / failover del stack actual

1. El failover hoy **es** la restauración: levantar el stack en un host limpio
   y restaurar Postgres con
   [runbook-backup-restore.md](runbook-backup-restore.md) §4 (restauración
   real), respetando RPO/RTO declarados ahí.
2. Restaurar también `db-data` **asesorado por el backup**: nunca `down -v`
   ni borrado de volúmenes sin la aprobación explícita registrada en el ticket.
3. DNS/IP del host nuevo se comunica a los edges que apunten al broker
   (MQTT 8883) antes de reabrir portería: sin ese paso el stack «vive» pero
   los conjuntos no conectan.
4. Cierre de DR: drill real registrado (qué se restauró, tiempos, gaps) o el
   failover no cuenta como probado.

## 4. Base degradada (db unhealthy o saturada)

Síntoma: healthcheck de `db` en rojo, conexiones agotadas o disco del volumen
al límite. Orden de diagnóstico, sin reiniciar en loop:

1. **Disco primero:** espacio del host y tamaño de `db-data` (el crecimiento
   descontrolado suele ser logs/tablas de eventos, no «la base caída»).
2. **Conexiones:** cuántas sesiones y de qué login (`gestiaph_app` vs
   `gestiaph_owner`); un `migrate` colgado explica bloqueos que un restart
   de la API no arregla.
3. **Rol dueño:** cualquier intervención con el rol dueño sigue
   [runbook-db-owner-role.md](runbook-db-owner-role.md); la API no se sube de
   rol para «poder entrar».
4. Si hay riesgo de datos: parar escrituras (bajar la API, no la db), backup
   en caliente si se puede, y recién ahí diagnosticar con la base quieta.
5. Reiniciar es el **último** paso, una vez, con la causa en el ticket; dos
   reinicios sin causa = escalar a CTO y tratar como incidente P1/P0 según
   impacto en tenants.

## Referencias

- [Runbook — backup y restauración de Postgres](runbook-backup-restore.md)
- [Runbook — staging local (ADR-033)](runbook-staging-local.md) (§7 promoción por digest)
- [Runbook — graceful shutdown](runbook-graceful-shutdown.md)
- [Runbook — rol dueño de BD](runbook-db-owner-role.md)
- [Estado SRE P2](estado-sre-p2.md) (qué quedó hecho y qué sigue pendiente)
