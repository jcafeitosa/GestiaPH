---
title: Plan B — runner local efímero de CI
status: draft (no activo)
owner: SRE
locale: es-CO
---

# Plan B: runner local efímero para CI (no activo)

**Estado:** propuesta documental; no implementada ni activada. El diseño de PR #248 sirve como criterio para una posible alternativa local a los runners hospedados. Esta página no es un runbook: en `main` no están los artefactos de implementación ni las pruebas de aceptación de ese diseño. La referencia [Runner self-hosted (Mac)](runner-self-hosted.md) describe otra configuración y no implementa este Plan B.

## Propósito y alcance

La propuesta consiste en ejecutar jobs pesados de CI en un runner efímero dentro de OrbStack, aislado del host mediante un proyecto de contenedores propio y un daemon Docker dedicado. Se consideran API tests, Tenant RLS, MQTT, Docker build y CodeQL. No reemplaza `ubuntu-latest` por defecto, no despliega y no debe ejecutar jobs de publicación o release.

## Controles obligatorios antes de considerar una activación

- **Forks:** ningún job de código de fork puede llegar al runner local. La protección depende de configuración de GitHub Actions, no solo de `runs-on`: exigir aprobación de workflows de colaboradores externos y enrutar explícitamente PRs de forks a runners hospedados.
- **Eventos:** no usar `pull_request_target` ni `workflow_run` que haga checkout o ejecute código de PR. Limitar la asignación local a pushes y PRs de ramas confiables del propio repositorio.
- **Registro:** runner de nivel repositorio, con etiqueta dedicada. No agregar secretos de despliegue a jobs de PR; cualquier token de registro es material sensible y debe tener permisos, alcance y vigencia mínimos.
- **Aislamiento:** no montar el socket Docker del host, el repositorio ni carpetas del host; mantener el almacén del daemon efímero. El daemon privilegiado sigue siendo una frontera de riesgo: debe estar en una VM de OrbStack desechable y sin acceso a datos o volúmenes de GestiaPH.
- **Egress:** obligar al tráfico del runner, del daemon y de sus contenedores de jobs a pasar por un gateway externo a su control. Denegar host, LAN, rangos privados, link-local y destinos no autorizados; permitir únicamente destinos y puertos justificados para CI. DNS también debe limitarse a los dominios necesarios.
- **Imágenes:** fijar las imágenes por digest y definir cómo renovar y verificar los pins.
- **Recursos:** establecer límites de CPU y memoria y confirmar que la carga no afecta otros servicios locales.

## Diseño de red propuesto

El diseño original separa una red interna sin ruta de salida y una red de egreso. Solo el gateway pertenece a ambas; runner, daemon de Docker, registrador y contenedores de jobs permanecen en la red interna. El gateway aplica la política de salida y NAT. La política debe permanecer fuera del control del daemon privilegiado; vaciar reglas dentro del daemon no puede abrir otra ruta.

Esto es una intención de diseño, no una garantía comprobada en `main`. La configuración real de redes, DNS, NAT, forwarding y firewall requiere revisión de seguridad y pruebas en el entorno objetivo.

## Evidencia de aceptación requerida

Antes de cualquier activación, una implementación debe demostrar en el host elegido que:

1. GitHub y los registros necesarios son alcanzables por el runner y los jobs.
2. Host, LAN, rangos privados, destinos no autorizados y HTTP hacia destinos que solo admiten HTTPS son inaccesibles.
3. Las mismas restricciones se cumplen desde el daemon, un contenedor de job y un job con red de host del daemon, incluso después de que el daemon modifique o vacíe sus propias reglas.
4. El DNS resuelve únicamente dominios autorizados y no ofrece un canal de consulta arbitraria.
5. El runner es efímero, no recibe el PAT de registro y no puede leer el material temporal usado por el registrador.
6. Los límites de recursos, la ausencia de mounts/socket del host y el aislamiento de volúmenes se verifican en OrbStack.

Una prueba estática o una revisión del manifiesto no sustituye estas pruebas dinámicas. La propuesta original no aportó evidencia de ejecución en OrbStack; no se debe interpretar como aprobada para operar.

## Divergencia conocida: `scripts/ci-local.sh` frente a CI (#364)

Hoy `bun run ci:local` no equivale a CI para RLS: levanta su Postgres efímero y
migra/corre las suites como el superusuario `gestiaph`, que ignora `FORCE RLS`
(un verde local ahí no prueba lo mismo que el job `api`/`tenant-rls`, que corren
como el dueño no superusuario `gestiaph_owner`). Tampoco corre todos los jobs de
CI (faltan, entre otros, `demo-seed`, `backup-restore-drill`, `mqtt-tenant` y
`migration-queue`). Alinear `ci-local.sh` con el bootstrap de roles de CI queda
pendiente en #364; mientras tanto, para validación con base de datos usar
`bun run test:api:db` (ver [runbook-qa-runner](runbook-qa-runner.md)), que sí corre
como `gestiaph_owner`/`gestiaph_api` sobre el Postgres del compose.

## Decisiones aún necesarias

La activación requiere decisión explícita del propietario, revisión del CISO, artefactos de implementación revisados, aceptación de egress en el Mac objetivo y un procedimiento probado de apagado. Sin esos elementos, mantener el plan inactivo. Para revertir una futura activación, el mecanismo debe devolver todos los jobs a runners hospedados y detener el entorno local; el procedimiento concreto debe documentarse junto con la implementación, no inferirse de esta propuesta.
