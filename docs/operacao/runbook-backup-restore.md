---
title: Runbook — backup y restauración de Postgres
status: draft
locale: es-CO
nfr: NFR-RPO (24 h), NFR-RTO (4 h)
scripts: scripts/backup/pg-backup.sh, scripts/backup/pg-restore-drill.sh
ci: job backup-restore-drill (.github/workflows/ci.yml)
---

# Runbook: backup y restauración de Postgres

Este runbook cubre el **stack Compose de desarrollo** y el job de CI. No cubre producción: el respaldo de producción es el
PITR gestionado de Postgres que propone el ADR-033 (en la rama `claude/sre-adr-033-deploy`, todavía no fusionado en
`main`). Los scripts de esta página nunca escriben en la base de origen y nunca tocan volúmenes existentes.

## 1. RPO y RTO

| Medida | Meta (NFR) | Desarrollo hoy (Compose) | Producción (meta, ADR-033) |
| --- | --- | --- | --- |
| RPO (pérdida máxima de datos) | 24 h ([mapa NFR](../architecture/mapa-contextos-nfr.md)) | **No garantizado.** El backup es manual; el RPO real es el tiempo desde el último dump correcto. | PITR gestionado, meta ≤ 5 min, a revisar contra el NFR de 24 h. |
| RTO (tiempo de restauración) | 4 h | **Medido solo por el drill** (`rto_seconds` del reporte JSON). Sin medición, no hay RTO declarado. | Meta 4 h, mantenida hasta medir en staging. |

Regla: el RTO de desarrollo es el último valor registrado en el checklist de la sección 5. Si no hay drill registrado en el
último trimestre, el RTO se considera **no verificado**.

## 2. Procedimiento de backup

Requisitos: `docker` activo, el `.env` del stack (`compose.yaml` exige `POSTGRES_PASSWORD` y `POSTGRES_OWNER_PASSWORD`
para interpolar) y el servicio `db` en ejecución (`docker compose up -d db`).

```bash
BACKUP_DIR=/ruta/fuera/del/repo BACKUP_RETENTION_DAYS=30 bash scripts/backup/pg-backup.sh
```

El script crea tres archivos con la hora UTC de inicio (`gestiaph-AAAAMMDDTHHMMSSZ`):

| Archivo | Contenido |
| --- | --- |
| `.dump` | `pg_dump -Fc` con snapshot serializable (`--no-owner`, con ACL). |
| `.dump.sha256` | Suma sha256. El script la verifica antes de terminar. |
| `.manifest.json` | Metadatos del dump y huella del origen: tablas públicas, tabla clave (`coproperties`) con sus filas, tablas de tenant y cuáles tienen `FORCE ROW LEVEL SECURITY`. |

Reglas:

- **Usuario del dump.** El dump usa el superusuario del Compose (`POSTGRES_USER`), solo para leer. Un rol con RLS (como
  `gestiaph_owner`) no sirve: pg_dump falla con `query would be affected by row-level security policy` y no deja archivo
  parcial. Si se usa `DATABASE_URL`, el rol debe tener `BYPASSRLS` o ser superusuario.
- **Dónde guardar.** Los dumps contienen datos personales de copropietarios y residentes (Ley 1581 de 2012). Guárdelos cifrados
  en reposo, fuera del repositorio y con acceso restringido. `backups/` está en `.gitignore`, pero eso no basta: no los
  adjunte a chats, tickets ni correos.
- **Retención.** `BACKUP_RETENTION_DAYS` borra solo archivos `gestiaph-*.dump`, `.dump.sha256` y `.manifest.json` del
  `BACKUP_DIR` con más días de antigüedad. No borra nada más, ni en subcarpetas.
- **Escrituras durante el backup.** El dump es consistente, pero el manifiesto se toma justo después. En desarrollo, haga
  el backup sin carga de escritura. Si el drill reporta diferencia de conteo, repita el backup antes de investigar.
- **Frecuencia en desarrollo.** Manual, antes de migraciones de riesgo y al menos una vez por semana de trabajo activo.

## 3. Restore drill trimestral

Frecuencia: **cada trimestre** y antes de cualquier migración que reescriba tablas de tenant. Es el único criterio que
respalda el RTO declarado.

```bash
BACKUP_DIR=/ruta/fuera/del/repo bash scripts/backup/pg-restore-drill.sh
```

Qué hace el drill:

1. Verifica el sha256 del dump más reciente. Si no coincide, falla antes de levantar nada.
2. Levanta un Postgres **efímero** (`postgres:19`, nombre único `gestiaph-restore-drill-*`, sin puerto publicado, sin volumen
   con nombre). Nunca usa el servicio `db` ni `gestiaph_db-data`.
3. Crea los roles de `infra/postgres/sql/owner-bootstrap.sql` y restaura con `pg_restore --role=gestiaph_owner`, para que los
   objetos queden en el dueño no superusuario, como en las migraciones.
4. Calcula la huella de la copia restaurada y la compara con el manifiesto: número de tablas públicas, nombre y número de
   filas de la tabla clave, lista de tablas de tenant y lista de tablas con `relforcerowsecurity = true`. Cualquier tabla de
   tenant sin FORCE RLS en la copia hace fallar el drill.
5. Escribe el reporte en `$BACKUP_DIR/drills/restore-drill-AAAAMMDDTHHMMSSZ.json` (`status`, `checks`, `rto_seconds`,
   `restore_seconds`, `dump_bytes`, `restored_database_bytes`, versiones) y elimina el contenedor, con sus volúmenes anónimos,
   al terminar, falle o no.

Salida: exit 0 solo si `status` es `pass`. Cualquier otro resultado (`fail` o `error`) es un incidente: no cierre el
trimestre, registre el reporte y avise al responsable de plataforma.

Lo que el drill **no** prueba: la aplicación, el PITR, los volúmenes de agentes ni NATS, ni la igualdad de datos fila a fila.
Prueba que el respaldo es legible, completo en estructura y conteo, y que el aislamiento RLS sobrevive a la restauración.

El job `backup-restore-drill` del CI ejecuta el mismo flujo en cada PR: migra, hace el backup con el superusuario del servicio
y corre el drill. Ese job valida la cadena de scripts; no reemplaza el drill trimestral sobre un backup real.

## 4. Restauración real

Principios, sin excepción:

- **Nunca** restaure sobre la base de origen. Restaure en una instancia **nueva**, valide y solo después cambie la conexión.
- **Nunca** ejecute `docker volume rm`, ni borre `gestiaph_db-data`, sin aprobación explícita de **Julio**. Esto incluye
  volúmenes anónimos que no sean del drill.
- Conserve la base original intacta hasta que Julio apruebe su eliminación. Es la evidencia del incidente y el plan de
  retorno.

Pasos:

1. **Declarar el incidente** y anotar la hora de inicio. Esa hora marca el RTO.
2. **Detener escrituras** de la API para que no siga cambiando el origen: `docker compose stop api`. No borra datos.
3. **Elegir el dump** y verificar su suma:
   ```bash
   cd /ruta/del/backup && sha256sum -c gestiaph-AAAAMMDDTHHMMSSZ.dump.sha256
   ```
4. **Levantar una instancia nueva** con nombre y volumen nuevos (no reutilice `gestiaph_db-data`), sin puerto publicado en
   `5432`:
   ```bash
   export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
   docker run -d --name gestiaph-restore-AAAAMMDD \
     -e POSTGRES_PASSWORD -e POSTGRES_USER=postgres -e POSTGRES_DB=gestiaph \
     -v gestiaph_restore_AAAAMMDD:/var/lib/postgresql postgres:19
   ```
5. **Crear los roles** con el mismo SQL del owner (la contraseña viene del entorno, no de la línea de comandos):
   ```bash
   export DRILL_OWNER_PASSWORD="$(openssl rand -hex 24)"
   docker exec -i -e DRILL_OWNER_PASSWORD gestiaph-restore-AAAAMMDD sh -c \
     'exec psql -X -v ON_ERROR_STOP=1 -v owner_password="$DRILL_OWNER_PASSWORD" -U postgres -d gestiaph -f -' \
     < infra/postgres/sql/owner-bootstrap.sql
   ```

El script `scripts/backup/pg-restore-drill.sh` también genera `DRILL_RELAY_PASSWORD` y crea `gestiaph_relay` con login, para ejercitar el relay.
6. **Restaurar** (el dump se copia dentro del contenedor):
   ```bash
   docker cp gestiaph-AAAAMMDDTHHMMSSZ.dump gestiaph-restore-AAAAMMDD:/tmp/restore.dump
   docker exec gestiaph-restore-AAAAMMDD sh -c \
     'exec pg_restore --exit-on-error --no-owner --role=gestiaph_owner -U postgres -d gestiaph /tmp/restore.dump'
   ```
7. **Validar** con la misma huella y el mismo manifiesto que el drill. Todas las comparaciones deben coincidir. Si alguna falla,
   no siga: el backup o la restauración están mal.
   ```bash
   docker exec -i gestiaph-restore-AAAAMMDD sh -c \
     'exec psql -X -A -t -v ON_ERROR_STOP=1 -v key_table=coproperties -U postgres -d gestiaph -f -' \
     < scripts/backup/fingerprint.sql
   ```
   Compare `public_table_count`, `key_table_rows`, `tenant_tables` y `tenant_tables_force_rls` con
   `source` en `.manifest.json`. Confirme también que el owner es `gestiaph_owner` y que sus tablas son `relforcerowsecurity`.
8. **Validar la aplicación** contra la instancia nueva en un entorno no productivo: arranque la API con `DATABASE_URL`
   apuntando a la copia y ejecute el `GET /health` y el flujo de lectura que Julio indique.
9. **Cambiar la conexión solo con aprobación de Julio.** Cambie `DATABASE_URL` de la API a la instancia nueva. El cambio es de
   configuración, no de datos. Deje la base original detenida y sin borrar.
10. **Registrar** la restauración en el checklist de la sección 5, con la hora de fin. El RTO real es la diferencia entre
    los pasos 1 y 9.

Retorno (rollback): si la validación del paso 8 falla, o si la copia resulta incorrecta, la API sigue apuntando al origen y no
hay que hacer nada más. Si el cambio del paso 9 ya se hizo, vuelva `DATABASE_URL` al origen y reanude la API.

## 5. Checklist de registro del drill y de restauraciones

Copie una fila por cada drill o restauración real. Guarde el reporte JSON junto al backup, nunca en el repositorio si contiene
datos reales.

| Fecha (UTC) | Tipo (drill / real) | Dump (nombre) | sha256 (primeros 12) | Resultado (`status`) | `rto_seconds` | `dump_bytes` | `restored_database_bytes` | Operador | Reporte JSON | Observaciones |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |  |  |  |

Criterio de cierre de un drill: `status = pass`, RTO registrado, y el responsable de plataforma firma la fila. Un drill sin fila
registrada no cuenta para el trimestre.

## Referencias

- [Runbook del rol dueño de base de datos](../ops/runbook-db-owner-role.md) (G-TENANT, `gestiaph_owner` y FORCE RLS)
- [Mapa de contextos y NFR](../architecture/mapa-contextos-nfr.md) (NFR-RPO 24 h, NFR-RTO 4 h)
- ADR-033, orquestador, deploy y ambientes: propuesta en la rama `claude/sre-adr-033-deploy` (sección de backup, DR y PITR)
