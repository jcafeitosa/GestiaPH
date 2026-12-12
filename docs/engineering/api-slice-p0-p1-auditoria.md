---
title: API slice P0/P1 — auditoría personas
status: accepted
locale: pt-BR
date: 2026-12-08
---

# Rotas E1 (fixtures in-memory)

Módulos atendidos conforme [auditoria-individual-modulos-personas.md](../archive/2026-12/programa/auditoria-individual-modulos-personas.md).

| Módulo | Método | Ruta | Roles típicos |
| --- | --- | --- | --- |
| M14/M36/M32 | GET | `/v1/council/dashboard-summary` | consejo, RF, admin_ph |
| M36 | GET | `/v1/governance/approvals` | consejo, admin_ph, RF |
| M36 | POST | `/v1/governance/approvals/:id/vote` | consejo |
| M32 | GET | `/v1/governance/rendicion-status` | consejo, admin_ph, RF |
| M35 | GET | `/v1/finance/month-close?period=` | consejo, RF, admin_ph, director |
| M44 | GET | `/v1/obligations` | consejo, admin_ph, RF |
| M5 | GET/POST | `/v1/pqrs` | admin, residente, consejo (lectura) |
| M33 | GET | `/v1/sac/tickets` | admin_ph, director, staff |
| M3 | GET | `/v1/porteria/visitors` | portería, admin_ph |
| M4 | GET | `/v1/parcels/pending` | portería, admin_ph |
| M43 | GET | `/v1/public/vendor-bids/:token` | público (token) |

**Código:** `apps/api/src/modules/domain/dev-fixtures.ts`, handlers em `governance/`, `finance/`, `operations/`, `procurement/`.

**Contratos Zod:** `@gestiaph/contracts/{governance,finance,operations,council}`.

**UI:** `apps/web` rotas `/consejo/*`, `/admin`, `/porteria`.

## Slice E2 operações (2026-12-08)

| Módulo | Método | Rota | Notas |
| --- | --- | --- | --- |
| M5 | POST | `/v1/pqrs` | `type_code` + `routed_to` (M11 se asunto mantenimiento) |
| M7 | GET/POST | `/v1/common-areas`, `/v1/reservations` | Overlap → 409 es-CO |
| M11 | GET/PATCH | `/v1/workforce/tasks`, `.../:id` | Tablero fixtures |
| M21 | GET/POST | `/v1/security/incidents` | Portería / admin |

Enrutamiento: [submodulo-enrutamiento-novedades-m5-m21-m11.md](../product/submodulo-enrutamiento-novedades-m5-m21-m11.md).

**UI:** `/admin/reservas`, `/admin/tareas`, incidentes en `/porteria`.

**Próximo:** persistência Drizzle por `coproperty_id` + RLS; remover dependência de `GESTIAPH_E0_DEV_AUTH` em staging (E1 Better Auth).