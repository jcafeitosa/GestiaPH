# Merge queue en `main`

Decisión del CEO (2026-12-10, revocable): usar el merge queue de GitHub en `main` para serializar merges (migraciones Drizzle, drift guard) con los checks obligatorios corriendo sobre el resultado integrado.

## Estado

- Los workflows `ci.yml` y `security.yml` ya escuchan `merge_group` (sin esto, la cola esperaría para siempre los checks).
- `migration-queue` ya está en la main (#473) y corre en `merge_group`.
- Los jobs de CI no tienen `if` por evento (salvo `migration-queue`), así que los 5 checks obligatorios corren también en la cola.
- La cola **no está activada todavía**. Las sesiones de Claude no pueden escribir rulesets (el proxy responde 403), así que la activación la hace un admin del repo. Orden abajo.

## Checks obligatorios

`Repo + Graphify`, `API tests`, `Tenant RLS (Postgres)`, `Docker build` y, cuando exista (CTO), `migration-queue`. Un check obligatorio debe correr también en `merge_group`; si `migration-queue` no lo hace, la cola se queda bloqueada.

## Activación (una sola vez, requiere admin del repo)

1. Mergear el PR que agrega `merge_group` a los workflows y el workflow `migration-queue` (con trigger `merge_group`).
2. Settings → Rules → Rulesets → New branch ruleset: nombre `main-merge-queue`, enforcement Active, target `main`.
3. Activar "Require merge queue": método Squash, build concurrency 1, min/max group size 1 (serial: las migraciones no se agrupan), timeout 60 min, "Only merge non-failing pull requests".
4. En "Require status checks to pass" agregar los 5 checks de arriba.
5. Mantener la branch protection actual (no es incompatible); luego se puede retirar la duplicada.

Alternativa por API (`gh api -X POST repos/jcafeitosa/GestiaPH/rulesets`) con reglas `merge_queue` y `required_status_checks`; requiere token con permiso de administración del repo (el de las sesiones de Claude no lo tiene, ver nota abajo).

## Checks exactos para el ruleset

| Nombre del check | integration_id |
| --- | --- |
| `Repo + Graphify` | 15368 (GitHub Actions) |
| `API tests` | 15368 |
| `Tenant RLS (Postgres)` | (cualquiera) |
| `Docker build` | 15368 |
| `migration-queue` | 15368 |

Alternativa por API para un admin: `gh api -X POST repos/jcafeitosa/GestiaPH/rulesets --input ruleset.json` con una regla `merge_queue` (`merge_method` SQUASH, `max_entries_to_build` 1, `min_entries_to_merge` 1, `max_entries_to_merge` 1, `grouping_strategy` ALLGREEN, `check_response_timeout_minutes` 60) y una regla `required_status_checks` con los 5 checks.

### `ci-ok` (job agregador, #364)

`ci.yml` define el job `ci-ok` (`needs` sobre los 13 jobs, `if: ${{ !cancelled() }}`):
pasa solo si todos terminaron `success`; `migration-queue` solo puede ser `skipped`
en push a `main` (sin base contra la que comparar), nunca en PR/`merge_group`. Un
admin puede reemplazar los 5 checks de arriba por el único `ci-ok` en el ruleset
(mismo `integration_id` 15368). Hasta que el ruleset lo exija, los checks
individuales siguen siendo obligatorios: `ci-ok` no relaja ninguno.

## Uso

En el PR, "Merge when ready" (o `gh api` con auto merge) pone el PR en la cola; no se usa más el merge directo. Si un PR sale de la cola por check rojo, corregir y volver a encolar.

## Pendiente

- `migration-queue` (CTO): debe validar número libre, `when` creciente y snapshot sobre el estado integrado.
- Retirar el `strict: false` redundante cuando la cola esté activa.
