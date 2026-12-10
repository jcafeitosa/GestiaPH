# infra/tofu — base de IaC (ADR-033, I0)

**Estado: esqueleto. No aplicable.** Ver ADR-033 (provisorio). Este directorio no configura ningún proveedor, no contiene
credenciales y no crea recursos. Ejecutar `tofu apply` aquí no tiene efecto útil hoy, y no debe hacerse hasta que Julio
decida el proveedor, la región y la cuenta de cobranza.

## Qué hay

| Archivo / directorio | Contenido |
| --- | --- |
| `versions.tf` | Versión mínima de OpenTofu (v1.13.2, latest estable verificada el 2026-12-10). Lista de proveedores vacía. Backend remoto comentado. |
| `main.tf` | Módulo raíz sin llamadas a módulos. |
| `variables.tf` | Sin variables en I0. |
| `modules/network` | Placeholder: red, subredes por pool, exposición pública de `realtime`. |
| `modules/cluster` | Placeholder: clúster Kubernetes gestionado con pools `platform`, `realtime`, `agents`. |
| `modules/database` | Placeholder: PostgreSQL gestionado con PITR. |
| `modules/dns` | Placeholder: zonas y registros. Ningún registro antes de que exista el servicio. |
| `modules/secrets` | Placeholder: almacén de secretos y acceso vía External Secrets (I1). |
| `.gitignore` | Excluye `*.tfstate`, `.terraform/` y `*.tfvars`. Permite `*.tfvars.example`. |

## Reglas

1. Ningún provider con credenciales en el repositorio. Las credenciales entran por el entorno de quien aplica, nunca por archivo.
2. Valores reales (proyecto, región, presupuesto) van en `*.tfvars` locales, **no versionados**. Se versiona solo `*.tfvars.example` con valores ficticios.
3. El estado remoto (cifrado, con bloqueo) se configura cuando exista el bucket o equivalente. No se commitea `*.tfstate`.
4. Antes de agregar un provider: entrada en `docs/engineering/stack-catalog.md` con la versión verificada en la documentación oficial.

## Validación

- `tofu fmt -check -recursive` y `tofu init -backend=false && tofu validate` (sin provider no descarga nada; no requiere credenciales).
