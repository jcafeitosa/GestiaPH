---
title: Acta — P0/P1 auditoría personas implementado (slice código)
status: accepted
locale: pt-BR
decision_date: 2026-12-08
owner: CEO
---

# Escopo atendido

Decisão do owner: **acatar sugestões P0/P1** da [auditoria individual](auditoria-individual-modulos-personas.md) em **código demonstrável** + documentação.

## Entregue

| Prioridade | Item | Evidência |
| --- | --- | --- |
| P0 | DB-D + widgets M32/M36 | `GET /v1/council/dashboard-summary`, fixtures |
| P0 | Cola aprobaciones + voto | `/v1/governance/approvals*` |
| P0 | Rendición status | `/v1/governance/rendicion-status` |
| P0 | Cierre mes M35 | `/v1/finance/month-close` |
| P1 | Calendario M44 | `/v1/obligations` + UI `/consejo/calendario` |
| P1 | PQRS M5 + SAC M33 | `/v1/pqrs`, `/v1/sac/tickets` + `/admin` |
| P1 | Portería M3 + paquetería M4 | `/porteria` |
| P1 | Portal proveedor M43 stub | `/v1/public/vendor-bids/:token` |

## Ainda não GA (honestidade)

- Marketplace P2 (M27–M30), IA/GAOS (M19/M42): só doc.
- M13 DIAN, banco MCP, GestiaPH Sign completo, PostgreSQL domain tables.
- Gates humanos: Legal, Ops SAC-L0, G-FISC.

## Usuarios dev nuevos

Ver `apps/api/src/tenant/dev-store.ts`: `DEV_USER_DELTA` (portería), `DEV_USER_EPSILON` (revisor fiscal), `DEV_USER_ZETA` (residente).

## Verificación

`npm run test:api`, `npm run test:contracts`, `npm run build:web`.