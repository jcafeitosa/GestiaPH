# Módulo `database` (placeholder, I0)

**Estado:** vacío. Nenhum recurso definido.

**Responsabilidad prevista (ADR-033 sección 5):** PostgreSQL gestionado con PITR, réplica entre regiones, restore probado cada trimestre, usuario dueño no superusuario (G-TENANT), sin `BYPASSRLS`.

**Nota:** `infra/deploy/overlays/local-staging/db.yaml` es solo local y NO es el equivalente de nube.

**Bloqueado por:** proveedor y región.
