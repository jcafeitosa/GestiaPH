# Módulo `dns`

**Estado:** modelado para Cloudflare (`cloudflare_dns_record`). Validado con OpenTofu 1.13.2. No invocado desde la raíz.

**Regla:** ningún registro antes de que exista el servicio (ADR-029). Con `dns_records` vacío, el módulo no crea nada.
