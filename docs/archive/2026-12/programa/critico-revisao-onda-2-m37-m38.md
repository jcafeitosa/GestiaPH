---
title: Crítico — revisão onda 2 + M37/M38
status: accepted
locale: pt-BR
date: 2026-12-08
---

# Red team — debates COO–CCS e M37/M38

## Veredicto resumen

| Área | GO doc | NO-GO GA |
| --- | --- | --- |
| Debates onda 2 | ✅ síntesis CEO `accepted` condicionado | — |
| M37 observabilidad | ✅ | hasta G-OBS-DASHBOARD retención + OTel ADR |
| M38 Google L1/L2 | ✅ | hasta G-GOOGLE-WORKSPACE DPA + scopes |

## Debates C-level (severidade)

### debate-coo

| Sev | Hallazgo | Mitigação |
| --- | --- | --- |
| Media | SLA numérico marketing | Qualitativo até piloto; [runbook-porteria-mqtt](../../../ops/runbook-porteria-mqtt.md) |
| Baja | M4 timeline M3 | Cross-link em paquetería ✅ fila COO |

### debate-cso

| Sev | Hallazgo | Mitigação |
| --- | --- | --- |
| Alta | 5 OEM prometidos GA | 1 OEM lab G-HW-OEM |
| Media | CCTV streaming | Bookmark v1 documentado |

### debate-chro

| Sev | Hallazgo | Mitigação |
| --- | --- | --- |
| Media | PILA/nómina | G-RH-LABORAL export only |

### debate-cco

| Sev | Hallazgo | Mitigação |
| --- | --- | --- |
| Alta | Ads sectoriales | G-ADS checklist |
| Media | Patrocinio M28 | Label obligatorio |

### debate-ccs

| Sev | Hallazgo | Mitigação |
| --- | --- | --- |
| Alta | M31 acta tipo sin firma abogado | G-MIGRATION-ADMIN — [acta-tipo-traspaso-administradora.md](acta-tipo-traspaso-administradora.md) |
| Media | SAC 24x7 comercial | Solo L0 interno |

## M37 / M38

| Sev | Hallazgo | Gate |
| --- | --- | --- |
| Alta | PII em log dashboard | G-OBS-DASHBOARD mascaramento |
| Alta | Gmail indexação 1581 | G-GOOGLE-WORKSPACE |
| Media | Dois OAuth L1/L2 confusión UI | Copy modos A–D en onboarding |

**Gate item 4 código:** NO-GO sin cambio.

## Próximo

Workers onda 2 aplicam correções em `docs/`; Crítico re-review após merge main.

## Consolidación (Crítico 2026-12-08)

Notas em gates y backlog **R36–R40** en [critico-consolidado.md](critico-consolidado.md); cross-ref [debate-critic.md](debates/debate-critic.md) rodada 11.