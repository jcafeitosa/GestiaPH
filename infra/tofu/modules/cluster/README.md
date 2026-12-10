# Módulo `cluster` (placeholder, I0)

**Estado:** vacío. Nenhum recurso definido.

**Responsabilidad prevista (ADR-033 sección 1):** cluster Kubernetes gestionado con tres pools de nodos: `platform` (api, web, site, workers), `realtime` (LiveKit y MQTT) y `agents` (sandbox fuerte, puede escalar a cero).

**Requisitos ya fijados por el ADR:** sandbox fuerte en el pool `agents` (gVisor o Kata), plano de control gestionado, sin socket de Docker.

**Bloqueado por:** proveedor y región (ADR-033 provisorio).
