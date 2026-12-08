---
title: Debate CCS — customer success, onboarding y traspaso
status: accepted
locale: pt-BR
rounds: 6
dpt: DPT-17
module_focus: M1,M31,M33,M38
detalle_es_co: docs/programa/debates/debate-ccs-detalle-es-co.md
---

# Debate CCS (6 rodadas)

**Transcrição expandida (DPT-17, árvore de decisão, handoffs Legal/CFO/CTO, 30/60/90):** [debate-ccs-detalle-es-co.md](debate-ccs-detalle-es-co.md).

Base competitiva: **Properix/Copropiedad.co** (multi-edificio onboarding), **PH Fácil/SIPHO** (constructora U48), moat **M31** traspaso tripartito.

## R1 — Perfiles P-ADM / P-COP / P-AUTO / P-CTR

**CCS propõe:** Uma conta L1 + N oleadas `coproperty_id`; piloto obrigatório antes de >3 conjuntos paralelos; `coproperty_management` = `PENDING_ONBOARDING` até portería ou PQRS live.

**Crítico:** (1) P-COP sem admin L1 — Google modo A. (2) Wompi checklist por conjunto. (3) P-CTR não misturar com traspaso M31.

**Decisão:** [playbook-onboarding-cliente.md](../playbook-onboarding-cliente.md) § classificação 24 h + §Google Workspace (modos A/C).

## R2 — P-AUTO → P-ADM sem novo tenant

**CCS propõe:** Mesmo núcleo operativo; diferença é agregação L1; conversão via M31 lite.

**Crítico:** (1) Não recriar `coproperty_id`. (2) `management_mode` + M31. (3) Playbook § P-AUTO upgrade.

**Decisão:** Aceite; wireframes M31 inalterados em `coproperty_id`.

## R3 — M31 máquina de estados + Wompi + RLS

**CCS propõe:** Caso único com `DATA_EXPORT` → `FISCAL_CUT` → `PAYMENT_HANDOFF` → `RLS_SWITCH`; Wompi ligado a `coproperty_id`.

**Crítico:** (1) **G-MIGRATION-ADMIN** + acta Legal pendente. (2) Bloquear RLS até pagos handoff. (3) [blueprint-tenant-rls.md](../../architecture/blueprint-tenant-rls.md).

**Decisão:** Merge em [modulo-cambio-administradora.md](../../product/modulo-cambio-administradora.md); revoke **M38** no traspaso.

## R4 — Handoffs Legal / CFO / CTO

**CCS propõe:** CS dono do caso; dictames 48 h úteis Legal/CFO em corte fiscal; war room CTO em `RLS_SWITCH`.

**Crítico:** (1) **G-SAC-TIER** separado de M31. (2) Tickets paralelos por função. (3) R33 roster Ops.

**Decisão:** SAC em [runbook-sac-l0.md](../../ops/runbook-sac-l0.md); L0 24×7 só plataforma interna.

## R5 — Primeiro valor 30 / 60 / 90

**CCS propõe:** Métricas por uso real (`first_visitor_checkin`, `pqrs_created`); telemetria **M37** pós-implementação.

**Crítico:** (1) Até E0, checklist manual CS. (2) KPIs no playbook. (3) Privacidade NPS.

**Decisão:** Playbook § KPIs + § SLA internos; CEO aceita bullets Crítico (lectura saliente **30 días** sujeita a Legal).

## R6 — Síntesis

Merge debate + playbook + blueprint RLS. Status `accepted` (CEO 2026-12-08). Gates: **G-MIGRATION-ADMIN**, **G-GOOGLE-WORKSPACE** (revoke traspaso), **G-SAC-TIER**.

**Próximo passo documental:** CTO validar eventos 30/60/90 e rollback RLS; Legal formalizar 30 días lectura saliente.