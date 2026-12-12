---
title: Acta — plan ejecución lab H1 (hardware)
status: accepted
locale: pt-BR
decision_date: 2026-12-08
gate: G-HW-OEM
parent: acta-lab-h1-hardware.md
authority: Judge D4
---

# Resolución lab H1 — plan y alcance Capa B

## 1. Modelo de entrega (D4)

| Elemento | Decisión |
| --- | --- |
| Edge en campo | **Agente GestiaPH** (`gestiaph-access-agent`); instalador solo obra/VLAN |
| OEM fase piloto comercial | **ZKTeco (PUSH HTTP)** + **Hikvision (ISAPI)** |
| Dahua / HID / Suprema | Backlog ADR-004; marketing solo «roadmap» hasta acta H1 extendida |

## 2. Cronograma

| Hito | Fecha objetivo | Owner |
| --- | --- | --- |
| H1-P0 Procurement lista | 2026-12-22 | Integrações + Ops |
| H1-P1 VLAN lab montada | 2026-01-15 | Ops |
| H1-P2 Sesión pruebas H1-T1…T6 | 2026-01-22 a 2026-01-24 | CSO + Platform |
| H1-P3 Acta resultados + `supported_models[]` | ≤5 días post sesión | Integrações |
| H1-P4 Drill MQTT ACL (T6) con broker staging | Con G-STAGING | CTO |

## 3. Capa comercial hasta cerrar H1-P3

| Mensaje | Permitido |
| --- | --- |
| Demo interna / administradora design partner | Sí, con disclaimer hardware piloto |
| «5 OEM certificados» en web/ads | **No** (R36 Crítico) |
| Portería producción multi-OEM | No sin acta GO |

## 4. Evidencia mínima cierre gate (física)

Completar tabla «Registro de sesión» y métricas en [acta-lab-h1-hardware.md](acta-lab-h1-hardware.md). Adjuntar logs sanetizados fuera del repo.

## 5. Desarrollo software (paralelo)

Implementar adaptadores ZKTeco/Hikvision según [integracion-hardware-acceso.md](../../../engineering/integracion-hardware-acceso.md) en **entorno lab**; no prometer latencias KPI-S5/S6 en GA hasta métricas medidas.

## 6. CEO

| | |
| --- | --- |
| Aprobación plan | ✅ 2026-12-08 |
| Presupuesto lab | Owner finanzas interno (fuera repo) |