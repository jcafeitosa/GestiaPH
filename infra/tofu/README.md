# infra/tofu — base de IaC (ADR-033)

**Estado: modelado para DigitalOcean (provisorio), validado, no aplicado.** Ver ADR-033. DigitalOcean es el proveedor
principal y Cloudflare cubre borde, DNS y túnel. Este directorio no crea recursos hasta que Julio decida la cuenta, la
región y el presupuesto. No ejecutar `tofu apply` aquí.

## Qué hay

| Archivo / directorio | Contenido |
| --- | --- |
| `versions.tf` | OpenTofu >= 1.13.2. Providers fijados: `digitalocean/digitalocean` 2.111.0 y `cloudflare/cloudflare` 5.30.0 (últimas estables en el registro de OpenTofu, 2026-12-11). Backend S3 (DigitalOcean Spaces) comentado. |
| `main.tf` | Módulo raíz sin llamadas a módulos. Las llamadas van por entorno, cuando se apruebe la cuenta. |
| `variables.tf` | Variables de entorno, región, prefijo, CIDR de la VPC, zona y registros DNS. |
| `terraform.tfvars.example` | Valores ficticios. Los reales van en `staging.tfvars` / `production.tfvars`, fuera de git. |
| `modules/network` | VPC privada por ambiente (`digitalocean_vpc`). |
| `modules/cluster` | Clúster DOKS con pool `platform` y pool `realtime` (`digitalocean_kubernetes_node_pool`). El pool `agents` queda fuera: su runtime sandbox es una decisión abierta de ADR-033. |
| `modules/database` | Managed PostgreSQL privado en la VPC, con firewall que solo admite el clúster DOKS. Los roles de aplicación se crean por el SQL de bootstrap, no por Terraform. |
| `modules/dns` | Registros DNS en Cloudflare, vía `for_each`. Mapa vacío = ningún registro. |
| `.gitignore` | Excluye `*.tfstate`, `.terraform/` y `*.tfvars`. Permite `*.tfvars.example`. |

## Reglas

1. Ningún token en el repositorio. DigitalOcean lee `DIGITALOCEAN_TOKEN` y Cloudflare lee `CLOUDFLARE_API_TOKEN`, desde el entorno de quien aplica.
2. Valores reales en `*.tfvars` locales, no versionados.
3. Estado remoto en DigitalOcean Spaces (cifrado, con bloqueo), configurado con `tofu init -backend-config=...` cuando el Space exista.
4. Antes de subir la versión de un provider: confirmar la última estable en el registro oficial y actualizar `versions.tf` y `docs/engineering/stack-catalog.md`.

## Validación (sin credenciales)

```bash
tofu fmt -check -recursive
tofu init -backend=false
tofu validate
```

`validate` solo funciona si los módulos están invocados desde una raíz. Para validarlos sin tocar la raíz, se usa una raíz temporal fuera del repositorio que llama a `modules/*`. La última validación (2026-12-11, OpenTofu 1.13.2) pasó.
