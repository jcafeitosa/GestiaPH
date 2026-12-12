# Módulo `cluster`

**Estado:** modelado para DigitalOcean (DOKS). Validado con OpenTofu 1.13.2. No invocado desde la raíz.

**Recursos:** `digitalocean_kubernetes_cluster` (pool `platform`, autoescalado), `digitalocean_kubernetes_node_pool` (pool `realtime`, con IP pública para LiveKit UDP).

**Fuera de este módulo:** pool `agents`. Su sandbox (microVM o runtime sandboxed) es decisión abierta en ADR-033, sección 2.

**Pendiente antes de aplicar:** tamaño de nodos y presupuesto (Julio), región.
