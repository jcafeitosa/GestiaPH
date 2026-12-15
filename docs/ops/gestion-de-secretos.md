# Gestión de secretos

Índice de seguridad: [docs/seguranca/README.md](../seguranca/README.md).

Reglas para generar, guardar, rotar y recuperar los secretos de GestiaPH. Ningún valor real vive en el repositorio:
`.env.example` solo trae nombres y valores vacíos o de ejemplo. Relacionado: ADR-033
(External Secrets en Kubernetes), [runbook de backup](runbook-backup-restore.md).

## Claves maestras de cifrado de documentos (F2)

| Variable | Protege | Módulo |
| --- | --- | --- |
| `PORTERIA_DOC_MASTER_KEY` | Datos de documento de identidad leídos en portería (visitantes) | M3 |
| `WORKER_DOC_MASTER_KEY` | Datos de documento de trabajadores por unidad | M72 |

- Formato: 32 bytes aleatorios en base64. Generar con `openssl rand -base64 32`.
- Deben ser **distintas entre sí** (separación de dominios: filtrar una no abre la otra). La API lo verifica al arrancar.
- Producción: **obligatorias**. La API no arranca si falta alguna, si no son base64 de 32 bytes o si son iguales
  (`assertDocMasterKeys` en `apps/api/src/env.ts`). Los mensajes de error nunca incluyen el valor.
- Desarrollo y pruebas: opcionales; si se definen, se validan igual.
- Compose las pasa a la API sin valor por defecto (`${VAR:-}`); el valor sale del `.env` local (ignorado por git) o del
  gestor de secretos del ambiente.

### Custodia

1. Cada ambiente (local, staging, producción) usa claves **propias**. Nunca se copia la de producción a otro ambiente.
2. Staging local: `.env` en la máquina de quien opera, fuera de git. Nube (ADR-033): External Secrets sobre el gestor
   del proveedor; el valor no pasa por Argo CD ni por manifiestos.
3. **Copia de seguridad de las claves, separada de la de la base de datos.** Si se pierde una clave, los datos cifrados
   con ella son irrecuperables; si backup de datos y de claves viajan juntos, el backup entrega todo. Guardar la copia
   de claves en un segundo almacén con acceso distinto (dos personas con acceso, registro de lectura).
4. Acceso de lectura a producción: solo SRE de guardia; cada lectura queda en el registro de auditoría del gestor.

### Rotación

Rotar estas claves **no es cambiar la variable**: los datos ya cifrados dejarían de abrirse. Mientras el formato de
cifrado no lleve identificador de versión de clave, la rotación está **bloqueada** y se trata como cambio de esquema:

1. El módulo (M3/M72) debe guardar `key_id` junto a cada dato cifrado y aceptar varias claves de lectura.
2. Introducir la clave nueva como clave de escritura; mantener la anterior solo para leer.
3. Re-cifrar en segundo plano; cuando no queden filas con la clave anterior, retirarla.

Para `BETTER_AUTH_SECRET` (sesiones y 2FA), el procedimiento concreto y lo que ya está verificado están en [rotación de BETTER_AUTH_SECRET](rotacion-better-auth-secret.md).

Pendiente para el equipo de F2: incluir `key_id` desde la primera migración de estas tablas, para no heredar el problema
que el CISO ya señaló en `WIFI_GUEST_MASTER_KEY` ([revisión CISO](../archive/2026-12/revisao/2026-12-10-ciso.md)).

### Compromiso o pérdida

- Sospecha de filtración: tratar como incidente de seguridad (CISO), generar clave nueva, activar el procedimiento de
  rotación con re-cifrado y evaluar la notificación a la SIC según la Ley 1581.
- Pérdida sin copia: los datos afectados no se pueden recuperar; restaurar desde el sistema de origen o volver a capturar.

## Otros secretos

| Variable | Dónde | Nota |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | API | Obligatoria; rotarla invalida sesiones |
| `POSTGRES_OWNER_PASSWORD`, credenciales de `gestiaph_app` | DB | Ver [runbook del rol dueño](runbook-db-owner-role.md) |
| `POSTGRES_RELAY_PASSWORD`, login de `gestiaph_relay` (opcional) | DB | Ver [runbook del rol dueño](runbook-db-owner-role.md#rol-de-login-del-relay-gestiaph_relay) |
| `WOMPI_*` | API | Sandbox en desarrollo; producción solo en el gestor |
| `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | API, LiveKit | Mínimo 32 caracteres |
| `WIFI_GUEST_MASTER_KEY`, `RADIUS_NAS_SECRET_KEY` | API (M70) | Misma regla de custodia y rotación que arriba. `RADIUS_NAS_SECRET_KEY`: 32 bytes en base64 (`openssl rand -base64 32`); vacía = el registro del secreto de un NAS falla cerrado |
| `RELEASE_PLEASE_TOKEN` | GitHub Actions | Token de privilegio mínimo, caducidad corta |
