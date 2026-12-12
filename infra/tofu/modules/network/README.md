# Módulo `network` (placeholder, I0)

**Estado:** vacío. Nenhum recurso definido.

**Responsabilidade prevista (ADR-033 secciones 1 y 4b):** VPC o red equivalente, subredes por pool (`platform`, `realtime`, `agents`), reglas de salida por defecto denegada, IP público para el pool `realtime` (LiveKit UDP) y límites de exposición de MQTT (8883).

**Entradas previstas:** proyecto/cuenta (pendiente de decisión de Julio), región (pendiente, revisión de transferencia internacional), rangos CIDR.

**Salidas previstas:** IDs de red y subredes para el módulo `cluster` y `database`.

**Bloqueado por:** elección de proveedor y región (ADR-033 "Decisões que exigem Julio").
