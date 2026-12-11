# Merge queue en `main`

Decisión del CEO (2026-12-10, revocable): usar el merge queue de GitHub en `main` para serializar merges (migraciones Drizzle, drift guard) con los checks obligatorios corriendo sobre el resultado integrado.

## Estado

- Los workflows `ci.yml` y `security.yml` ya escuchan `merge_group` (sin esto, la cola esperaría para siempre los checks).
- La cola **no está activada todavía**. Orden de activación abajo.

## Checks obligatorios

`Repo + Graphify`, `API tests`, `Tenant RLS (Postgres)`, `Docker build` y, cuando exista (CTO), `migration-queue`. Un check obligatorio debe correr también en `merge_group`; si `migration-queue` no lo hace, la cola se queda bloqueada.

## Activación (una sola vez, requiere admin del repo)

1. Mergear el PR que agrega `merge_group` a los workflows y el workflow `migration-queue` (con trigger `merge_group`).
2. Settings → Rules → Rulesets → New branch ruleset: nombre `main-merge-queue`, enforcement Active, target `main`.
3. Activar "Require merge queue": método Squash, build concurrency 1, min/max group size 1 (serial: las migraciones no se agrupan), timeout 60 min, "Only merge non-failing pull requests".
4. En "Require status checks to pass" agregar los 5 checks de arriba.
5. Mantener la branch protection actual (no es incompatible); luego se puede retirar la duplicada.

Alternativa por API (`gh api -X POST repos/jcafeitosa/GestiaPH/rulesets`) con reglas `merge_queue` y `required_status_checks`; requiere token con permiso de administración del repo (el de las sesiones de Claude no lo tiene, ver nota abajo).

## Uso

En el PR, "Merge when ready" (o `gh api` con auto merge) pone el PR en la cola; no se usa más el merge directo. Si un PR sale de la cola por check rojo, corregir y volver a encolar.

## Pendiente

- `migration-queue` (CTO): debe validar número libre, `when` creciente y snapshot sobre el estado integrado.
- Retirar el `strict: false` redundante cuando la cola esté activa.
