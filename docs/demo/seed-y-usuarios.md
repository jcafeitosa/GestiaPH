---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-12
---

# Demo: seed y usuarios

Cómo sembrar los datos de demostración y con qué usuario entrar para ver
cada persona. Fuente de verdad del seed:
`apps/api/src/db/seed/modules/users.ts` (usuarios/memberships) y
[seed-demo.md](../engineering/banco-de-dados/seed-demo.md) (guardas,
estructura, idempotencia).

## Sembrar

```bash
SEED_DEV_PASSWORD='<contraseña de ≥12 caracteres>' bun run --cwd apps/api seed
```

Solo corre con `NODE_ENV=development|test`; la contraseña del seed es la
de **todos** los usuarios demo y nunca se imprime. Re-ejecutar no duplica
(IDs estables). Estructura: 2 administradoras; copropiedades A y B de la
administradora A, C de la administradora B, D con vínculo SUSPENDIDO.

## Usuarios demo (6 roles hoy)

| Login | Rol | Copropiedad | Qué ve |
| --- | --- | --- | --- |
| `dev-admin@gestiaph.local` | `admin_ph` | A | administración de la copropiedad A |
| `dev-admin-norte@gestiaph.local` | `admin_ph` | C (administradora B) | el mismo rol en otro tenant: aislamiento entre administradoras |
| `dev-porteria@gestiaph.local` | `porteria` | A | turno de portería, visitantes, paquetería |
| `dev-a@gestiaph.local` | `copropietario` | A | residente propietario: cuota, PQRS, reservas |
| `dev-b@gestiaph.local` | `copropietario` | B | otra copropiedad de la misma administradora |
| `dev-c@gestiaph.local` | `copropietario` | C | tenant de la otra administradora (no ve A/B) |
| `dev-residente@gestiaph.local` | `residente` | A | residente no propietario |
| `dev-accountant@gestiaph.local` | `accountant` | A | contabilidad |
| `dev-staff@gestiaph.local` | `staff` | A | personal de la copropiedad |
| `dev-vinculo-suspendido@gestiaph.local` | `copropietario` | D (vínculo suspendido) | estado de vínculo suspendido en la sesión |

## Lo que todavía NO se puede mostrar (honesto)

- **Consejo, director de administradora y revisor fiscal no tienen login
  demo** (6 de 13 roles). Handoff de código FDE-11/12: sembrar
  director/presidente_consejo/consejero/tesorero/secretario/
  revisor_fiscal/supervisor. Hasta que cierre, no prometer demo de
  consejo.
- Las fixtures de operations/governance siembran en un tenant distinto al
  de los logins (`DEV_COPROPERTY_A`); por eso aprobaciones/cartera de demo
  pueden no aparecer con estos usuarios. Mismo handoff.
- Cartera con mora realista, pago Wompi de demo y conjunto vitrina
  (≥60 unidades) son handoff FDE-13..17, no estado actual.

Cuando el handoff de seed cierre, esta tabla se actualiza en el mismo PR.
