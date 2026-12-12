# Analytics del sitio público (Umami self-hosted)

Medición de visitas del sitio de marketing (`apps/marketing`) sin cookies y sin servicios de terceros. Los datos
quedan en infraestructura propia.

## Qué se despliega

- Servicio `analytics` del perfil `analytics` en `compose.yaml` (opt-in: no está activo por defecto; se activa añadiendo `analytics` a `COMPOSE_PROFILES`): Umami 3.5.1 (fijado por tag y digest) con **su propio Postgres** y su propia red
  `analytics`. No usa la base de datos de tenants ni la red `app`; si se compromete, no alcanza datos de copropiedades.
- Tracker en el sitio: solo en builds con `PUBLIC_ENVIRONMENT=production` y con `PUBLIC_ANALYTICS_URL` y
  `PUBLIC_ANALYTICS_WEBSITE_ID` definidos. Staging y desarrollo no miden. Atributos: `data-do-not-track="true"`
  (respeta Do Not Track), `data-exclude-search="true"` (no guarda parámetros de la URL, donde pueden ir campañas con datos
  personales) y `data-domains` (solo el dominio del sitio).
- CSP del sitio: el origen de analytics se agrega a `script-src` y `connect-src` únicamente en producción.

## Puesta en marcha

1. `ANALYTICS_DB_PASSWORD` y `ANALYTICS_APP_SECRET` (`openssl rand -hex 32`) en el `.env` o en el gestor de secretos
   (ver [gestión de secretos](gestion-de-secretos.md)). Sin valores en el repositorio.
2. `COMPOSE_PROFILES=analytics docker compose up -d analytics` (opt-in: el perfil no está en el `COMPOSE_PROFILES` por defecto). El panel escucha en `127.0.0.1:${ANALYTICS_PORT:-3100}`.
3. Entrar a `http://127.0.0.1:3100` (usuario inicial `admin`, contraseña `umami`) y **cambiar la contraseña de inmediato**.
   Crear el sitio; copiar su ID a `PUBLIC_ANALYTICS_WEBSITE_ID` (variable de repositorio de GitHub, no es secreta).
4. Producción: publicar Umami detrás de TLS en un subdominio propio (propuesto `stats.gestiaph.co`, pendiente de ADR-029 y
   de DNS) y poner esa URL https en `PUBLIC_ANALYTICS_URL`. El panel de administración no debe quedar abierto a internet
   sin SSO o lista de IP permitidas.
5. Reconstruir y publicar la imagen del sitio.

## Ley 1581 (provisional)

[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]

- El tracker de Umami no usa cookies (FAQ oficial de Umami) y no hay terceros: no se comparten datos con otros
  responsables ni se transfieren fuera de la infraestructura de GestiaPH.
- Se mide: páginas vistas, referente, navegador, sistema operativo, tipo de dispositivo y ubicación aproximada.
  No se miden formularios ni campos; el formulario del piloto no envía eventos al analytics.
- Verificado en la documentación oficial de Umami (2026-12-10): no usa cookies; procesa la IP para derivar la ubicación y para generar el identificador anónimo de sesión (hash con sal rotativa) y no la guarda como campo de los registros estándar. La política de tratamiento de datos del sitio (CMO) debe describir la medición como estadística agregada, informar la finalidad y ofrecer el canal de contacto para consultas y reclamos.
- Sin aviso de cookies porque no hay cookies; el aviso de privacidad del sitio debe mencionar la medición.

## Operación

- Actualizar: cambiar tag y digest juntos en `compose.yaml` (servicio `analytics`) (`docker buildx imagetools inspect`), leer notas de
  versión, probar en local antes de producción.
- Copia de seguridad: volumen `analytics-db-data`; la pérdida solo borra estadísticas, no datos de clientes.
- Retención: 14 meses [DECIDIDO-CEO 2026-12-10, revocable]; borrar por rango desde el panel o con rutina programada.
- Mantener alineada la sección 11 de la política de datos (PR #468) con este documento a cada cambio de versión de Umami: revisar qué se recolecta y cómo se trata la IP antes de actualizar tag y digest.
