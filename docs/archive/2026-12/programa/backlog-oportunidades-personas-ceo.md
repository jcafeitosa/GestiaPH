---
title: Backlog — oportunidades por persona (CEO 2026-12-08)
status: accepted
locale: pt-BR
wave: personas-consejo-admin
---

# Plano personas administradora + consejo

Origem: auditoria CEO (gestor P-ADM, departamentos DPT-01–20, síndico/consejo P-COP).

## Objetivos desta onda

| # | Entregável | Estado |
| --- | --- | --- |
| 1 | Papéles RBAC conselho + revisor fiscal | [personas-consejo-roles-rbac.md](../../../product/personas-consejo-roles-rbac.md) |
| 2 | **DB-D** promovido P1 (não fase 2) | [wireframes-texto-db-d-consejo.md](wireframes-texto-db-d-consejo.md) |
| 3 | Jornadas **J21–J24** | [jornadas-usuario.md](jornadas-usuario.md) |
| 4 | **M43** portal proveedor | [modulo-portal-proveedor-cotizaciones.md](../../../product/modulo-portal-proveedor-cotizaciones.md) |
| 5 | **M44** calendario obligaciones | [modulo-calendario-obligaciones-regulatorias.md](../../../product/modulo-calendario-obligaciones-regulatorias.md) |
| 6 | Comité convivencia (ext. M25) | [modulo-comite-convivencia-workflow.md](../../../product/modulo-comite-convivencia-workflow.md) |
| 7 | DPT-03 + **M35** + jornada fecho mes | [departamento-financiero-contabilidad.md](../../../product/departamento-financiero-contabilidad.md) · J24 |
| 8 | API E0 `GET /v1/council/dashboard-summary` | `apps/api/src/modules/council/` |
| 9 | Backlog crítico **R42–R47** | [critico-consolidado.md](critico-consolidado.md) |
| 10 | Acta aceite | [acta-personas-consejo-e-m43-m44-ceo.md](acta-personas-consejo-e-m43-m44-ceo.md) |

## Priorização implementação (código)

| Fase | Épica | Escopo |
| --- | --- | --- |
| **E0.2** ✅ slice | E0 | Roles + council summary stub + tests |
| **E0.3** ✅ slice | E0 | `apps/web` Vite+React `/consejo`, `packages/contracts`, nginx `/v1` proxy |
| **E1 slice P0/P1** [OK] | M32,M36,M35,M44,M5,M33,M3,M4,M43 | API fixtures + web `/consejo/*` `/admin` `/porteria` |
| **E1** | M2 | Better Auth login + quitar dev headers em prod; persistência Drizzle |
| **E4 ext.** | M32/M36/M35 | Widgets reais DB-D + fecho mes |
| **E4 ext.** | M43 | Token proveedor + upload cotización |
| **E5 ext.** | M44 | Jobs vencimientos + checklist M34 |

## Gates novos (doc)

| Gate | Módulo | Owner |
| --- | --- | --- |
| **G-COUNCIL-SHELL** | DB-D personas | CPO + Legal |
| **G-VENDOR-PORTAL** | M43 | Legal + CFO |
| **G-OBLIGATIONS-CAL** | M44 | Legal + Ops |

## Não escopo desta onda

- Liquidador PILA (GAP-10 export only)
- Siigo núcleo obligatorio (U32 migração)
- Código completo M32/M43 — só stubs API alinhados ADR-001