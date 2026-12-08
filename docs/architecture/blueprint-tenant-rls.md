---
title: Blueprint — tenant, management_company_id y RLS
status: accepted
locale_producto: es-CO
gates: G-MIGRATION-ADMIN
related_adr: ADR-001
---

# Blueprint — aislamiento multi-tenant (referencia documental)

Documento de **referencia** para producto, CS y arquitectura. No sustituye implementación en `apps/` ni migraciones. Decisión normativa de implementación: [ADR-001-multi-tenant-rls.md](adr/ADR-001-multi-tenant-rls.md). Panorama E0: [blueprint-desenvolvimento.md](blueprint-desenvolvimento.md).

## Jerarquía de tenant

| Nivel | Identificador | Rol típico |
| --- | --- | --- |
| **Copropiedad** | `coproperty_id` | Unidad de aislamiento **primaria** de datos transaccionales (PQRS, visitantes, unidades, cartera). |
| **Empresa administradora** | `management_company_id` | Cuenta L1 que opera **N** copropiedades bajo contrato de administración. |
| **Conjunto autogestionado** | `coproperty_id` con `management_mode = SELF` | Sin `management_company_id` activo; consejo/administrador interno (P-AUTO). |

Regla: **toda fila de dominio pertenece a exactamente un `coproperty_id`**. La administradora es una **capa de agregación y permisos**, no un segundo silo de datos operativos.

```mermaid
flowchart TB
  MC[management_company_id]
  C1[coproperty_id A]
  C2[coproperty_id B]
  MC --> C1
  MC --> C2
  U[Usuario L1] --> MC
  U -->|RLS| C1
  U -->|RLS| C2
```

## Row-Level Security (RLS) — políticas objetivo

1. **Usuario copropietario / residente / empleado conjunto:** `WHERE coproperty_id = current_coproperty_id()`.
2. **Usuario administradora L1:** `WHERE coproperty_id IN (SELECT coproperty_id FROM coproperty_management WHERE management_company_id = current_management_company_id() AND status = 'ACTIVE')`.
3. **Usuario staff GestiaPH (soporte):** acceso break-glass auditado; nunca en política por defecto de cliente.
4. **Durante M31 (cambio de administradora):** ventana `migration_window` con doble visibilidad **solo lectura** para administradora saliente (documentos + PQRS cerrados; **30 días** propuesta CCS — confirmación Legal **G-LEGAL-OPS**); escritura restringida a roles `MIGRATION_COORDINATOR` y entrante tras hito **corte operativo**.

## Campos de enlace M31

| Campo | Uso |
| --- | --- |
| `coproperty.management_company_id` | Administradora **vigente** tras go-live M31. |
| `coproperty_management_history` | Traza: saliente, entrante, fechas, acta/consentimiento. |
| `payment_merchant.coproperty_id` | Titular Wompi / medio de pago por conjunto (**nunca** solo `management_company_id`). |
| `fiscal_period.closed_at` | **Corte fiscal** — no reabrir períodos cerrados salvo Legal + CFO. |

## Módulos que consumen el blueprint

- [M31 — Cambio de administradora](../product/modulo-cambio-administradora.md)
- [Empresa administradora (L1)](../product/modulo-empresa-administradora.md)
- [Directorio de administradoras licenciadas (M28)](../product/modulo-directorio-administradoras-licenciadas.md)
- [Playbook onboarding CS](../programa/playbook-onboarding-cliente.md)

## Agentes

Cualquier spec que mencione “tenant” en Colombia debe distinguir `coproperty_id` vs `management_company_id`. UI y mensajes: [glossario es-CO](../product/glossario-es-co.md).

---

---
title: Blueprint — tenant, management_company_id y RLS
status: draft
locale_producto: es-CO
---

# Blueprint — aislamiento multi-tenant (referencia documental)

Documento de **referencia** para producto, CS y arquitectura. No sustituye implementación en `apps/` ni migraciones.

## Jerarquía de tenant

| Nivel | Identificador | Rol típico |
| --- | --- | --- |
| **Copropiedad** | `coproperty_id` | Unidad de aislamiento **primaria** de datos transaccionales (PQRS, visitantes, unidades, cartera). |
| **Empresa administradora** | `management_company_id` | Cuenta L1 que opera **N** copropiedades bajo contrato de administración. |
| **Conjunto autogestionado** | `coproperty_id` con `management_mode = SELF` | Sin `management_company_id` activo; consejo/administrador interno (P-AUTO). |

Regla: **toda fila de dominio pertenece a exactamente un `coproperty_id`**. La administradora es una **capa de agregación y permisos**, no un segundo silo de datos operativos.

```mermaid
flowchart TB
  MC[management_company_id]
  C1[coproperty_id A]
  C2[coproperty_id B]
  MC --> C1
  MC --> C2
  U[Usuario L1] --> MC
  U -->|RLS| C1
  U -->|RLS| C2
```

## Row-Level Security (RLS) — políticas objetivo

1. **Usuario copropietario / residente / empleado conjunto:** `WHERE coproperty_id = current_coproperty_id()`.
2. **Usuario administradora L1:** `WHERE coproperty_id IN (SELECT coproperty_id FROM coproperty_management WHERE management_company_id = current_management_company_id() AND status = 'ACTIVE')`.
3. **Usuario staff GestiaPH (soporte):** acceso break-glass auditado; nunca en política por defecto de cliente.
4. **Durante M31 (cambio de administradora):** ventana `migration_window` con doble visibilidad **solo lectura** para administradora saliente; escritura restringida a roles `MIGRATION_COORDINATOR` y entrant tras hito **Corte operativo**.

## Campos de enlace M31

| Campo | Uso |
| --- | --- |
| `coproperty.management_company_id` | Administradora **vigente** tras go-live M31. |
| `coproperty_management_history` | Traza: saliente, entrante, fechas, acta/consentimiento. |
| `payment_merchant.coproperty_id` | Titular Wompi / medio de pago por conjunto. |
| `fiscal_period.closed_at` | **Corte fiscal** — no reabrir períodos cerrados salvo Legal + CFO. |

## Módulos que consumen el blueprint

- [M31 — Cambio de administradora](../product/modulo-cambio-administradora.md)
- [Empresa administradora (L1)](../product/modulo-empresa-administradora.md)
- [Directorio de administradoras licenciadas (M28)](../product/modulo-directorio-administradoras-licenciadas.md)

## Agentes

Cualquier spec que mencione “tenant” en Colombia debe distinguir `coproperty_id` vs `management_company_id`. UI y mensajes: [glossario es-CO](../product/glossario-es-co.md).