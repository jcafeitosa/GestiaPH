---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-12
---

# Manual — Consejo de administración

Absorbe `docs/product/personas-consejo-roles-rbac.md` (ahora ponteiro).
Código de roles: `apps/api/src/auth/roles.ts`.

**Honesto:** el consejo **no tiene login demo todavía** (handoff
FDE-11/12) y los widgets de rendición del shell devuelven `null` hasta
que la persistencia de rendición aterrice; aprobaciones pendientes (M36)
sí vienen de Postgres. No prometer demo de consejo hoy.

| Rol | Qué hace en la plataforma |
| --- | --- |
| `presidente_consejo` | firma/aprueba según política M36, convoca, aprueba urgencias |
| `consejero` | lectura de rendición/cartera agregada, voto, aprobaciones |
| `tesorero_consejo` | lectura de tesorería, aprueba pagos sobre umbral |
| `secretario_consejo` | actas borrador, agenda, publicación |
| `revisor_fiscal` | ver [contador-revisor.md](contador-revisor.md) |

Un usuario puede tener varios roles (ej. `consejero` + `copropietario`).

## Excepciones

- **Asamblea sin quórum**: no hay decisión válida; se registra y se
  reconvoca según ley/reglamento.
- **Urgencia sin consejo reunido**: aprueba quien la política M36
  autorice y queda registrado para ratificación.
- **Información de un residente**: el consejo ve agregados; el detalle
  personal solo con motivo y registro.
