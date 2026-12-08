---
title: Personas — Consejo, síndico y revisor fiscal (RBAC)
status: accepted
locale_producto: es-CO
module_id: M2
shell: DB-D
acta: docs/programa/acta-personas-consejo-e-m43-m44-ceo.md
---

# RBAC consejo y fiscalización

Extiende [dashboards-personas.md](../programa/dashboards-personas.md). Código: `apps/api/src/auth/roles.ts`.

## Roles sistema (consejo)

| Rol (`role_id`) | UI es-CO | Permisos resumidos |
| --- | --- | --- |
| `presidente_consejo` | Presidente del consejo | Firma M36 pleno; convocatoria M10; aprueba urgencias |
| `consejero` | Consejero de administración | Lectura M32 A/C, M8 agregado; voto M10/M17; aprobación según política M36 |
| `tesorero_consejo` | Tesorero (consejo) | Lectura tesorería; aprueba pagos sobre umbral (M36 + M35 match) |
| `secretario_consejo` | Secretaría del consejo | Actas borrador M10; agenda M38; publicación M16 GOV |
| `revisor_fiscal` | Revisor fiscal | Lectura M13/M32; firma balance; export compliance M34 P6 |

**Nota:** un usuario puede tener **varios** roles en `memberships.roles[]` (ej. `consejero` + `copropietario`).

## Shell DB-D `/consejo`

| Tab | Roles típicos |
| --- | --- |
| Inicio | Todos consejo |
| Rendición y transparencia | consejero, presidente |
| Aprobaciones pendientes | presidente, tesorero |
| Asambleas | secretario, presidente |
| Tesorería (lectura) | tesorero, revisor_fiscal, consejero |
| Prestación administradora | presidente (M32 Parte C) |

`admin_ph` **no** sustituye consejo en votos M10; puede ver estado **sin** voto salvo delegación explícita (prohibido por defecto).

## Matriz acción × módulo

| Acción | M# | presidente | consejero | tesorero | secretario | revisor_fiscal |
| --- | --- | --- | --- | --- | --- | --- |
| Aprobar rendición período A | M32 | R/A | R | C | C | C |
| Votar asamblea | M10 | R | R* | R* | R | — |
| Firmar acta | M36 | A | C | C | R | — |
| Firmar balance | M13/M36 | C | — | C | — | **A** |
| Aprueba pago > umbral | M36 | A | C | R | — | C |

*R = responsable · A = aprueba · C = consulta · — = sin acceso*

## API E0

| Método | Ruta | Roles |
| --- | --- | --- |
| GET | `/v1/council/dashboard-summary` | council shell ∪ revisor_fiscal ∪ accountant ∪ admin_ph (lectura operativa) |

Mensajes error: es-CO vía `tenant/errors.ts`.

## Referencias

- [modulo-workflows-aprobacion-firma-electronica.md](modulo-workflows-aprobacion-firma-electronica.md)
- [matriz-portal-transparencia-m32.md](matriz-portal-transparencia-m32.md)
- ADR-001 RLS por `coproperty_id`