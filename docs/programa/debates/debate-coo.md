---
title: Debate COO — operaciones conjunto y administradora
status: accepted
locale: pt-BR
rounds: 6
module_focus: M3,M4,M6,M7,M11,M23,M24,M14-portfolio
detalle_es_co: docs/programa/debates/debate-coo-detalle-es-co.md
---

# Debate COO (6 rodadas)

**Transcrição expandida (rodadas 1–6, propuesta → Crítico 3 bullets → decisión; G0-1 / OPS-WF01–06):** [debate-coo-detalle-es-co.md](debate-coo-detalle-es-co.md).

Base competitiva: **Portea** (portería virtual, paquetes), **PH Fácil** (mantenimiento, reservas), **Homyco** (operación diaria), **SIPHO** (5 apps operativas).

## R1 — SLA conjunto (DB-A) vs portfolio administradora (DB-B)

**COO propõe:** Metas configuráveis por `coproperty_id` (visitante ≤3 min, paquete 48 h, OT emergência assign ≤2 h); ranking DB-B sem misturar bitácora.

**Crítico:** (1) Ranking sem normalizar tamanho penaliza conjuntos pequenos. (2) Sem piloto CO — SLA numérico só anexo interno (**G-OPS**). (3) Bloqueio visitante por mora → ADR Legal.

**Decisão:** Copy es-CO qualitativo em marketing; SLA quantificado em [modelo-clientes-dashboards-integrados.md](../modelo-clientes-dashboards-integrados.md) § SLA COO; portfolio ops via [modulo-operacion-multi-sede.md](../../product/modulo-operacion-multi-sede.md) (ext. **M14**).

## R2 — Portería M3 + paquetería M4 + comunicações M6 + reservas M7

**COO propõe:** Specs canónicas em `main`: [paquetería](../../product/modulo-paqueteria-correspondencia.md), [comunicaciones](../../product/modulo-comunicaciones-conjunto.md), [reservas](../../product/modulo-reservas-zonas-comunes.md). M7: `max_occupancy`, reserva em nome do residente.

**Crítico:** (1) Foto paquete — **G-DPA-BIO**. (2) WhatsApp paquetes sem opt-in. (3) Auto-aprovação ignora aforo físico.

**Decisão:** M4 timeline M3+M4; notificações M4 separadas de BSP WhatsApp até **G-OPS**; M7 completeness **CEO merge wave C**.

## R3 — Mantenimiento M11 ↔ patrimonio M23

**COO propõe:** OT com `asset_id` opcional (obrigatório se activo catalogado); MQTT → OT com debounce 15 min (**G-OPS-02**).

**Crítico:** (1) Inventário vazio → OT órfãs. (2) Depreciação só **M13**. (3) Worker propôs M15 — **G0-1** mantém **M23**.

**Decisão:** Secção OT em [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md); patrimônio [M23](../../product/modulo-patrimonio-activos.md).

## R4 — Proveedores M24 e compras

**COO propõe:** Umbrales COP → M32 licitação + M36 firma; separação M24 vs M8 cartera.

**Crítico:** (1) M24 (proveedores) ≠ **M16** (documentos). (2) Cross-link **M35**. (3) OC sem acta consejo.

**Decisão:** Estado `Requiere acta consejo`; widget DB-A/DB-B só **M24**.

## R5 — Runbooks G-OPS

**COO propõe:** G-OPS-01..04 portería offline, MQTT impacto serviço, OT emergência, paquetes >72 h; escala segurança = **OPS-WF01** (não confundir com M21 Seguridad).

**Crítico:** (1) Runbook sem treino inútil. (2) Offline PWA — idempotência `client_event_id`. (3) G-HW-OEM pendente.

**Decisão:** [runbook-porteria-mqtt](../../ops/runbook-porteria-mqtt.md) + [departamento-administrativo-operaciones.md](../../product/departamento-administrativo-operaciones.md) § G-OPS.

## R6 — Síntesis

| Correção | Path |
| --- | --- |
| OPS-WF01–06 | [wireframes-texto-ops-wf.md](../wireframes-texto-ops-wf.md) |
| M4/M6/M7 Completo | matriz + specs product |
| G0-1 IDs | M23/M24 canónicos; portfolio **M14 ext.** |
| Ordem épica doc E1 | M3 → M4 → M6 → M7 → M11+M23 → M24 |

**Status debate:** `accepted` (CEO merge wave C 2026-12-08) — pendiente: piloto campo SLAs; **debate-cso** OPS-WF01; Crítico humano wave C.