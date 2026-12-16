---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-16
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

Las fixtures de PQRS, paquetería, operations y governance se siembran en la
copropiedad A, la misma de los logins (`FIXTURE_COPROPERTY_ID` en
`apps/api/src/db/seed/roster.ts`).

Verificar la cobertura en una base ya sembrada (solo lectura; la role debe
tener BYPASSRLS, p. ej. el superusuario de bootstrap, porque `memberships`
es FORCE RLS):

```bash
DEMO_SEED_DATABASE_URL='<url con BYPASSRLS>' bun test --cwd apps/api src/db/seed/demo-coverage.db.test.ts
```

Sin `DEMO_SEED_DATABASE_URL` esa suite se omite; la parte pura
(`demo-coverage.test.ts`) corre siempre.

## Usuarios demo (12 roles de membership)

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
| `dev-director@gestiaph.local` | `director` | A | rol de administradora; login existe, pantallas por recorrer |
| `dev-presidente@gestiaph.local` | `presidente_consejo` | A | consejo: login existe, pantallas por recorrer |
| `dev-consejero@gestiaph.local` | `consejero` | A | consejo: login existe, pantallas por recorrer |
| `dev-tesorero@gestiaph.local` | `tesorero_consejo` | A | consejo: login existe, pantallas por recorrer |
| `dev-secretario@gestiaph.local` | `secretario_consejo` | A | consejo: login existe, pantallas por recorrer |
| `dev-revisor-fiscal@gestiaph.local` | `revisor_fiscal` | A | revisión fiscal: login existe, pantallas por recorrer |
| `dev-vinculo-suspendido@gestiaph.local` | `copropietario` | D (vínculo suspendido) | estado de vínculo suspendido en la sesión |

## Lo que todavía NO se puede mostrar (honesto)

- **Login de consejo, director y revisor fiscal existe, pero no hay demo
  validada.** Los logins están en la copropiedad A; las pantallas de
  consejo no se han recorrido con estos usuarios. No prometer demo de
  consejo hasta la auditoría de jornadas (ver
  `DEC-2026-12-16-auditoria-chatgpt-triagem`, providencia 4).
- **`supervisor_seguridad` sin login demo.** La constraint
  `memberships_roles_check` (migración 0008) no acepta ese papel. Darle
  login exige cambiar el schema, fuera de este cambio. La spec M12:65 marca
  el papel como "(propuesto)". Decisión de schema: GES-229 (dueño:
  systemdesigner), que decide según la spec M12.
- Cartera con mora realista, pago Wompi de demo y conjunto vitrina
  (≥60 unidades) son handoff FDE-13..17, no estado actual.

Cuando el handoff de seed cierre, esta tabla se actualiza en el mismo PR.
