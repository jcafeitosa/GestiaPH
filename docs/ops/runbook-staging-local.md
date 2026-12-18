---
title: Runbook — staging local (I0, ADR-033)
status: draft
locale_ops: es-CO
owner: líder de infraestructura y SRE
gate: G-STAGING
---

# Runbook — staging local (I0)

**Ámbito:** levantar y bajar el stack de GestiaPH (api, web, migración y PostgreSQL) en un clúster Kubernetes local,
con datos sintéticos, para ensayar los manifiestos de ADR-033 antes de cualquier nube.

**Qué NO es:** no es staging en nube, no es producción, no usa credenciales de proveedor y no contrata nada. El
staging real (I1) se describe en ADR-033 y aún no existe.

> **Estado de validación.** En la sesión que creó esta slice no había clúster disponible. Se validó la sintaxis de los
> scripts, el renderizado de Kustomize y el esqueleto de OpenTofu. **No se afirma que el stack haya arrancado.** Ver
> la sección "Qué no está validado".

## 1. Requisitos

| Herramienta | Versión verificada | Uso |
| --- | --- | --- |
| Kubernetes local: OrbStack, k3d o kind | la que ofrezca el proveedor local | Clúster de prueba |
| `kubectl` | v1.37.4 (2026-12-10) | Aplica manifiestos; incluye Kustomize v5.8.1 (`kubectl kustomize`) |
| Docker | motor local | Construye `gestiaph-api:local` y `gestiaph-web:local` |
| `k3d` o `kind` | solo si usa uno de estos | Importa las imágenes locales al clúster |
| `openssl` | cualquiera | Genera secretos sintéticos |

Las versiones y su fuente están en [stack-catalog.md](../engineering/stack-catalog.md).

## 2. Contextos permitidos (guarda de seguridad)

`up.sh` y `down.sh` se niegan a ejecutarse si:

- el contexto actual no es `orbstack`, `k3d-*` ni `kind-*`;
- la URL del servidor de API no es loopback (`localhost`, `127.0.0.1`, `0.0.0.0`, `[::1]` o `*.orb.local`).

Antes de ejecutar, confirme el contexto:

```bash
kubectl config current-context
kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}'
```

Si el resultado no es local, no ejecute los scripts. Cambie de contexto con `kubectl config use-context <nombre>`.

## 3. Flujo de levantamiento

```bash
scripts/staging-local/up.sh            # construye imágenes, aplica el overlay y espera a que todo esté listo
scripts/staging-local/up.sh --skip-build   # reutiliza las imágenes locales ya construidas
```

Orden que sigue el script:

1. Valida el contexto y el servidor de API.
2. Construye `gestiaph-api:local` y `gestiaph-web:local` con los Dockerfile de `apps/api` y `apps/web`
   (en OrbStack basta, en k3d y kind importa las imágenes al clúster).
3. Crea el namespace `gestiaph-staging` con la etiqueta `gestiaph.co/owner=staging-local`, o reutiliza uno que ya tenga esa etiqueta.
4. Verifica que existan los secretos de la sección 4. Si falta alguno, se detiene y no aplica nada.
5. Crea el ConfigMap `gestiaph-db-init` con los archivos de `infra/postgres/` (el mismo bootstrap que compose).
6. Borra el Job `migrate` anterior y aplica `infra/deploy/overlays/local-staging`.
7. Espera a `statefulset/db`, al Job `migrate` completado, y a los Deployments `api` y `web`.

El Job `migrate` tiene `backoffLimit: 20`, así que reintenta mientras PostgreSQL termina de arrancar.

## 4. Secretos sintéticos

Los secretos **no** están en el repositorio. El primer `up.sh` crea el namespace con su etiqueta de propietario y después
se detiene pidiendo los secretos. Ejecútelo una vez, cree los secretos con el bloque siguiente y vuelva a ejecutar `up.sh`.
No cree el namespace a mano: `up.sh` lo rechazaría si no tuviera la etiqueta.

```bash
NS=gestiaph-staging
OWNER_PW="$(openssl rand -hex 24)"
API_PW="$(openssl rand -hex 24)"
DB_PW="$(openssl rand -hex 24)"
RELAY_PW="$(openssl rand -hex 24)"
AUTH_PW="$(openssl rand -hex 24)"

kubectl -n "$NS" create secret generic gestiaph-db-secrets \
  --from-literal=POSTGRES_PASSWORD="$DB_PW" \
  --from-literal=POSTGRES_OWNER_PASSWORD="$OWNER_PW" \
  --from-literal=POSTGRES_RELAY_PASSWORD="$RELAY_PW" \
  --from-literal=POSTGRES_API_PASSWORD="$API_PW" \
  --from-literal=POSTGRES_AUTH_PASSWORD="$AUTH_PW"

# DATABASE_URL is the runtime login gestiaph_api (P0 G-TENANT). The owner lives only in gestiaph-migrate-secrets,
# which the migrate Job mounts and the API pod does not. RELAY_DATABASE_URL is the relay login
# (gestiaph_relay, migration 0091): list-only for event_store, and it marks platform_outbox_event
# published since 0127. The outbox relay stays off in gestiaph-api-config (OUTBOX_RELAY_ENABLED=false)
# until every produced event family has a consumer.
kubectl -n "$NS" create secret generic gestiaph-api-secrets \
  --from-literal=DATABASE_URL="postgres://gestiaph_api:${API_PW}@db:5432/gestiaph" \
  --from-literal=AUTH_DATABASE_URL="postgres://gestiaph_auth:${AUTH_PW}@db:5432/gestiaph" \
  --from-literal=RELAY_DATABASE_URL="postgres://gestiaph_relay:${RELAY_PW}@db:5432/gestiaph" \
  --from-literal=BETTER_AUTH_SECRET="$(openssl rand -hex 32)"

kubectl -n "$NS" create secret generic gestiaph-migrate-secrets \
  --from-literal=MIGRATE_DATABASE_URL="postgres://gestiaph_owner:${OWNER_PW}@db:5432/gestiaph"
```

`up.sh` comprueba que estas claves existan (no solo los Secrets) y se detiene si falta alguna:
`POSTGRES_PASSWORD`, `POSTGRES_OWNER_PASSWORD`, `POSTGRES_API_PASSWORD`, `POSTGRES_AUTH_PASSWORD` en `gestiaph-db-secrets`; `DATABASE_URL`, `AUTH_DATABASE_URL` y `RELAY_DATABASE_URL` en
`gestiaph-api-secrets`; y `MIGRATE_DATABASE_URL` en `gestiaph-migrate-secrets`.

Reglas:

- Los valores son sintéticos y se generan en su máquina. No los copie a archivos del repositorio ni a chats.
- Si el namespace ya existe con otra propietaria, `up.sh` se niega a usarlo.
- La contraseña de `gestiaph_owner` debe ser la misma en `gestiaph-db-secrets` y en `MIGRATE_DATABASE_URL`, y la de `gestiaph_api` en `POSTGRES_API_PASSWORD` y `DATABASE_URL`. Si las cambia, borre
  también el PVC del StatefulSet `db` (esto borra datos de staging local, que son sintéticos).

## 5. Acceso

```bash
kubectl -n gestiaph-staging port-forward svc/web 8080:80
```

Abra `http://localhost:8080`. El nginx de la web reenvía `/v1/` y `/api/auth/` al Service `api`, así que no hace falta
exponer la API aparte. Los orígenes de `gestiaph-api-config` ya apuntan a `http://localhost:8080`.

Si el port-forward se bloquea, revise la `NetworkPolicy` `allow-ingress-to-web`. El tráfico de port-forward depende del
CNI del clúster y no está validado (ver sección 8).

## 6. Bajada

```bash
scripts/staging-local/down.sh          # pide confirmación escribiendo el nombre del namespace
scripts/staging-local/down.sh --yes    # sin confirmación interactiva
```

`down.sh` borra **solo** el namespace `gestiaph-staging`, y solo si tiene la etiqueta `gestiaph.co/owner=staging-local`.
Al borrar el namespace también se borran sus PVC, es decir, los datos de PostgreSQL de staging local. No toca:

- PVC de otros namespaces;
- volúmenes de Docker Compose (`db-data`, `redis-data`, etc.);
- imágenes locales.

## 7. Promoción por digest (lo que aplicará I1)

Principio de ADR-033: **se construye una vez y se promueve por digest**. Staging y producción despliegan el mismo digest
de imagen, sin reconstruir.

- **Local (I0):** la imagen se llama `:local` y se construye en su máquina. Esto **no** es promoción. Solo sirve para ensayar
  los manifiestos. No copie `:local` a ningún entorno compartido.
- **Nube (I1):** el pipeline publica en GHCR (con procedencia, SBOM y firma), el overlay de staging fija el `digest:`
  verificado, Argo CD sincroniza, y producción usa el mismo digest tras aprobación. `latest` no se puede desplegar;
  la política de admisión lo rechazará.

Hasta I1 los manifiestos base no tienen tag ni digest de API y web. El overlay local usa `:local`. Eso es intencional y
no debe usarse fuera del equipo.

## 8. Qué no está validado y qué falta

**No validado en esta slice:**

- que el clúster arranque y que `up.sh` complete el flujo (no había clúster);
- que la web escuche en el puerto 80 con `runAsNonRoot` y `NET_BIND_SERVICE` (ver nota en `infra/deploy/base/web.yaml`);
- que el port-forward funcione con las `NetworkPolicy` del CNI elegido;
- que el UID `1000` coincida con el usuario `bun` de la imagen, y que el UID `999` sea el de `postgres:19`;
- que el contexto de OrbStack y su URL de servidor coincidan con la guarda (la guarda acepta `*.orb.local` y `orbstack`);
- que `up.sh` y `down.sh` funcionen con k3d y kind (solo se probaron las guardas con un kubectl simulado).

**Pendiente para I1 en adelante (ADR-033):**

- PostgreSQL gestionado con PITR, en lugar del StatefulSet local;
- instalación de Argo CD v3.5.6 y prueba real del `Application` (hoy `prune: false`);
- External Secrets Operator, con su versión verificada en la documentación oficial (no fijada aún);
- promoción por digest y política de admisión (cosign, Kyverno o policy-controller);
- pools de nodos `platform`, `realtime` y `agents` (hoy no hay etiquetas de pool, así que los manifiestos no fijan `nodeSelector`);
- `/livez` y `/readyz` en lugar de `/health` (llegan con el PR de observabilidad);
- la API debe conectar con el rol `gestiaph_app` sin DDL; hoy, igual que compose, usa `gestiaph_owner`;
- imagen de web sin root y en puerto 8080 (cambio en `apps/web/Dockerfile`, PR aparte);
- ingress, TLS y certificados;
- respaldos y restore probado (I2), observabilidad y SLO (I3).

## 9. Solución de problemas

| Síntoma | Causa probable | Qué hacer |
| --- | --- |
| `up.sh` dice "missing secret" | Secretos no creados | Sección 4 |
| `up.sh` dice "refusing: context" | Contexto no local | Sección 2 |
| Job `migrate` en `Error` repetido | `db` aún no acepta conexiones, o la contraseña de `gestiaph_owner` no coincide | `kubectl -n gestiaph-staging logs job/migrate`; revisar `DATABASE_URL` |
| Pod `db` no escribe en el volumen | UID/GID o `fsGroup` distinto del de la imagen | Verificar UID del usuario `postgres` en `postgres:19` |
| Pod `web` no arranca, error de bind al puerto 80 | Falta `NET_BIND_SERVICE` o el binario no lo hereda | Ver sección 8; la solución de fondo es imagen sin root en 8080 |
| `api` reinicia durante una caída de la BD | Liveness usa `/health`, que devuelve 503 sin BD | Esperado en I0; se corrige con `/livez` |

## Referencias

- [ADR-033 — Orquestador, deploy y ambientes](https://github.com/jcafeitosa/GestiaPH/blob/claude/sre-adr-033-deploy/docs/architecture/adr/ADR-033-orquestrador-deploy-ambientes.md) (propuesta, rama `claude/sre-adr-033-deploy`; no está en esta base)
- [Catálogo de stacks](../engineering/stack-catalog.md)
- [Runbook de rol dueño de BD](runbook-db-owner-role.md)
- [infra/tofu](../../infra/tofu/README.md)
