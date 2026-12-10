# Analytics del sitio público (Umami self-hosted)

Medición de visitas del sitio de marketing (`apps/marketing`) sin cookies y sin servicios de terceros. Los datos
quedan en infraestructura propia.

## Qué se despliega

- `compose.analytics.yaml` (opt-in): Umami 3.5.1 (fijado por tag y digest) con **su propio Postgres** y su propia red
  `analytics`. No usa la base de datos de tenants ni la red `app`; si se compromete, no alcanza datos de copropiedades.
- Tracker en el sitio: solo en builds con `PUBLIC_ENVIRONMENT=production` y con `PUBLIC_ANALYTICS_URL` y
  `PUBLIC_ANALYTICS_WEBSITE_ID` definidos. Staging y desarrollo no miden. Atributos: `data-do-not-track="true"`
  (respeta Do Not Track), `data-exclude-search="true"` (no guarda parámetros de la URL, donde pueden ir campañas con datos
  personales) y `data-domains` (solo el dominio del sitio).
- CSP del sitio: el origen de analytics se agrega a `script-src` y `connect-src` únicamente en producción.

## Puesta en marcha

1. `ANALYTICS_DB_PASSWORD` y `ANALYTICS_APP_SECRET` (`openssl rand -hex 32`) en el `.env` o en el gestor de secretos
   (ver [gestión de secretos](gestion-de-secretos.md)). Sin valores en el repositorio.
2. `docker compose -f compose.yaml -f compose.analytics.yaml up -d analytics`.
3. Entrar a `http://127.0.0.1:3100` (usuario inicial `admin`, contraseña `umami`) y **cambiar la contraseña de inmediato**.
   Crear el sitio; copiar su ID a `PUBLIC_ANALYTICS_WEBSITE_ID` (variable de repositorio de GitHub, no es secreta).
4. Producción: publicar Umami detrás de TLS en un subdominio propio (propuesto `stats.gestiaph.co`, pendiente de ADR-029 y
   de DNS) y poner esa URL https en `PUBLIC_ANALYTICS_URL`. El panel de administración no debe quedar abierto a internet
   sin SSO o lista de IP permitidas.
5. Reconstruir y publicar la imagen del sitio.

## Ley 1581 (provisional)

[RESUELTO-PROVISIONAL, revisión jurídica pendiente]

- El tracker de Umami no usa cookies (FAQ oficial de Umami) y no hay terceros: no se comparten datos con otros
  responsables ni se transfieren fuera de la infraestructura de GestiaPH.
- Se mide: páginas vistas, referente, navegador, sistema operativo, tipo de dispositivo y ubicación aproximada.
  No se miden formularios ni campos; el formulario del piloto no envía eventos al analytics.
- Pendiente de verificar contra la documentación de Umami antes de afirmarlo en la política: si guarda o no la dirección
  IP. Hasta verificarlo, la política de tratamiento de datos del sitio (CMO) debe describir la medición como estadística
  agregada, informar la finalidad y ofrecer el canal de contacto para consultas y reclamos.
- Sin aviso de cookies porque no hay cookies; el aviso de privacidad del sitio debe mencionar la medición.

## Operación

- Actualizar: cambiar tag y digest juntos en `compose.analytics.yaml` (`docker buildx imagetools inspect`), leer notas de
  versión, probar en local antes de producción.
- Copia de seguridad: volumen `analytics-db-data`; la pérdida solo borra estadísticas, no datos de clientes.
- Retención: definir con el CMO (propuesta: 14 meses); Umami permite borrar datos por rango desde el panel.
