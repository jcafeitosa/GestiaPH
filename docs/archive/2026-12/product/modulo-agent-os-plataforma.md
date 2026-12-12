---
title: Módulo — Agent OS plataforma (GAOS)
status: accepted
locale_producto: es-CO
module_id: M42
aliases: [GAOS, Agent OS]
profiles: P-ADM, P-COP, P-PLT
integrations: M19, M40, M33, M38, INT-WA
adr: ADR-013
capa: C
---

# M42 — Sistema operativo de agentes (plataforma)

**Nombre producto (es-CO):** «**Centro de agentes GestiaPH**» (no exponer jerga «GAOS» al usuario final).

## Qué es

Capa **en la nube** que orquesta trabajos de IA y automatización **asistida** para cada cliente (administradora, conjunto, L0). **Motor GestiaPH** (`apps/api` + Redis + PostgreSQL) para web, WhatsApp y escritorio nativo. **OpenBot** solo como host externo vía [plugin ADR-015](../../../architecture/adr/ADR-015-integracao-openbot-plugin.md) (tools comparten registry). Sin Orca ([ADR-014](../../../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md)).

## Qué no es

- No reemplaza `apps/api` ni duplica contabilidad/DIAN.
- No permite al residente ejecutar shell ni agentes Codex.
- No incorpora Orca ni runtimes de terceros tipo «agent IDE».

## Capacidades (por fase)

| Fase | ID | Capacidad usuario (es-CO) |
| --- | --- | --- |
| G1 | AOS-01 | Ver cola de tareas de asistencia («**Mis tareas de IA**») |
| G1 | AOS-02 | Pausar / cancelar trabajo en curso |
| G2 | AOS-03 | Asistente con consultas PQRS, cartera, visitas (**solo lectura** sin confirmación) |
| G2 | AOS-04 | Borradores PQRS/comunicaciones (IA-02/04) — **aplicar** tras botón «Confirmar» |
| G3 | AOS-05 | Varios trabajos en paralelo por portafolio (límite plan) |
| G4 | AOS-06 | Mismo estado en web y **GestiaPH Escritorio** |
| G5 | AOS-07 | Plantillas por departamento (RH, jurídico, finanzas) con tools acotados |

## Superficies

| Superficie | Rol |
| --- | --- |
| Web M19 | Inbox + panel agente |
| M40 nightly | Cola, alertas OS, browser módulos |
| WhatsApp | Intents acotados vía worker |
| Dashboard L0 | Métricas `AiRun`, costos, abusos |

## Tools (ejemplos v1)

| Tool | Tipo | Módulo |
| --- | --- | --- |
| `list_pqrs_open` | read | M5 |
| `portfolio_delinquency_summary` | read | M8 |
| `draft_pqrs_reply` | suggest | M5/M19 |
| `create_communication_draft` | suggest | M6 |
| `trigger_niif_pack` | suggest + approval | M4/M32 |

## Operación por agente (ADR-019)

| Opera el agente (dentro de mandato) | Escala a humano con evidencia | Sólo humano (`HUMAN_ONLY`) |
| --- | --- | --- |
| Tareas de módulos M7, M11, M5/M25, cobranza, conciliación, reportes, soporte nivel 1 | Monto o riesgo sobre umbral; incertidumbre; acción fuera de política | Firma legal, dictámenes, traspaso de administradora, presencia física, certificación DIAN, decisiones de precio (lista completa en ADR-019 §3) |

- Cada agente tiene mandato (tenant, `coproperty_id`, módulos, herramientas, límite de monto).
- Escalamiento genera `ApprovalRequest` con dueño y plazo; nunca decisión silenciosa.
- Kill switch por módulo y por tenant.
- Trazabilidad en `AiRun`/`ToolCall`, append-only.
- Umbrales de monto: pendientes de CFO y Legal (no definidos).

## Gates

**G-AGENT-OS**, **G-IA**, políticas **G-LEGAL-MKT** en copy «automatización».

## Referencias

- [debate CTO](../../../archive/2026-12/programa/debates/debate-cto-agent-os-plataforma.md)
- [ADR-013](../../../architecture/adr/ADR-013-agent-os-platform-runtime.md)
- [M19 IA](modulo-ia-canales-multicanal.md)
- [M40 Escritorio](modulo-cliente-escritorio.md)