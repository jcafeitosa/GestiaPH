# Módulo `dns` (placeholder, I0)

**Estado:** vacío. Ningún registro DNS se crea aquí.

**Responsabilidad prevista (ADR-033 sección 4b):** zonas y registros para `gestiaph.co`, `*.staging.gestiaph.co`, CAA, y registros de `nats.gestiaph.co` y `agents.gestiaph.co` solo cuando exista el servicio.

**Regla del ADR:** ningún registro se crea antes de que exista el servicio (riesgo de takeover, ADR-029).

**Bloqueado por:** acceso al registrador de dominio (decisión de Julio).
