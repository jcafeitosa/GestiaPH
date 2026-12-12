---
title: Acta Ops — Roster SAC-L0 P0 (24×7)
status: in_progress
locale: es-CO
gate: G-SAC-TIER
backlog: R33
parent: runbook-sac-l0.md
disclaimer: Completar nombres y móviles reales; archivar PDF con hash en M34. Sin acta vigente → SAC-L0 P0 degradado a P1 (runbook).
---

# Acta — designación on-call SAC nivel L0

| Metadato | Valor |
| --- | --- |
| Versión acta | `ROSTER-SAC-L0-v1` |
| Vigencia desde | 2026-02-01 (objetivo GA SAC) |
| Vigencia hasta | 2026-02-28 (+ renovación quincenal) |
| Aprobó (Ops) | Pendiente firma humana |
| Aprobó (CPO) | Pendiente firma humana |
| Conocimiento CTO | Sí (CEO 2026-12-08) |
| Plan CEO | [acta-ops-runbooks-aceptacion-ceo.md](acta-ops-runbooks-aceptacion-ceo.md); drill 2026-02-15 |

## 1. Alcance

Cobertura **P0** definida en [runbook-sac-l0.md](runbook-sac-l0.md): caída plataforma, webhooks masivos, fuga datos sospechada.

## 2. Roster semanal (completar)

### Semanas impares (ejemplo plantilla)

| Rol | Nombre completo | Móvil E.164 | Email | Backup |
| --- | --- | --- | --- | --- |
| Pager primario L0 | _Asignar nombre_ | _+57_________ | oncall-sac-l0-primary@gestiaph.co | Secundario semana |
| Pager secundario L0 | _Asignar nombre_ | _+57_________ | oncall-sac-l0-secondary@gestiaph.co | Eng lead |
| Eng lead delegado | _Asignar nombre_ | _+57_________ | eng-oncall@gestiaph.co | cto@gestiaph.co |

### Semanas pares

| Rol | Nombre completo | Móvil E.164 | Email | Backup |
| --- | --- | --- | --- | --- |
| Pager primario L0 | _Asignar nombre_ | _+57_________ | oncall-sac-l0-secondary@gestiaph.co | Primario semana impar |
| Pager secundario L0 | _Asignar nombre_ | _+57_________ | oncall-sac-l0-primary@gestiaph.co | Eng lead |
| Eng lead delegado | _Asignar nombre_ | _+57_________ | eng-oncall@gestiaph.co | cto@gestiaph.co |

## 3. Compromisos del titular

1. Ack ticket P0 ≤ **15 min**.
2. Escalación a backup ≤ **10 min** sin ack.
3. Handoff viernes 17:00 COT documentado en ticket.
4. No compartir credenciales break-glass; usar flujo M34.

## 4. Publicación

- PDF almacenado: `ops/rosters/` interno + evento `oncall_roster_published` en audit log.
- Enlace desde DB-0 solo staff L0 rol `platform_ops`.

## 5. Checklist cierre G-SAC-TIER (R33)

| # | Ítem | Estado |
| --- | --- | --- |
| O1 | Nombres y teléfonos reales en tabla §2 | ⬜ — due **2026-01-25** |
| O2 | Firma Ops + CPO en PDF | ⬜ — post O1 |
| O3 | Drill P0 simulado | 📅 **2026-02-15** (CEO acta Ops) |
| O4 | Legal revisa copy SLA comercial vs runbook | ⬜ — con dictamen CO |

## Referencias

- [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md) **G-SAC-TIER**
- [modulo-atencion-sac-multinivel.md](../product/modulo-atencion-sac-multinivel.md)