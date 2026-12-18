# Módulo `database`

**Estado:** modelado para DigitalOcean Managed PostgreSQL. Validado con OpenTofu 1.13.2. No invocado desde la raíz.

**Recursos:** `digitalocean_database_cluster` privado en la VPC y `digitalocean_database_firewall` que solo admite el clúster DOKS.

**Roles:** `gestiaph_owner`, `gestiaph_api` y el rol del relay se crean con `infra/postgres/sql/owner-bootstrap.sql`, no aquí, para que ninguna contraseña entre al estado.

**Pendiente antes de aplicar:** versión mayor de PostgreSQL disponible en DigitalOcean (el proyecto apunta a 19 en local), retención de PITR para el RPO/RTO del plano de backup, tamaño y presupuesto.
