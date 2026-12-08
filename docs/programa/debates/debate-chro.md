---
title: Debate CHRO — talento humano y app Campo
status: accepted
locale: pt-BR
rounds: 6
module_focus: M11,DPT-05,M3
detalle_es_co: docs/programa/debates/debate-chro-detalle-es-co.md
---

# Debate CHRO (6 rodadas)

**Transcrição expandida (rodadas 1–6, propuesta Crítico, gates G-RH-* / G-DPA-GEO):** [debate-chro-detalle-es-co.md](debate-chro-detalle-es-co.md).

Base competitiva: **iHabitar** (3 apps + Staff), **SIPHO** (app vigilante + nómina territory), **SmartPH** (U42 capacitación), moat GestiaPH **U25–U26** evaluación desempeño com trazabilidade.

## R1 — RH administradora vs empleados del conjunto

**CHRO propõe:** Um módulo com `employment_type` (`direct` / `management_company` / `vendor`), NIT empleador por fila, RBAC **P-ADM** / **P-COP** / **P-CAM**; copropietario só agregados.

**Crítico:** (1) Portfolio sem RLS = Habeas. (2) Outsourcing vigilância — dictamen Legal. (3) Rol `hr_coordinator` P2.

**Decisão:** Directorio unificado con etiquetas es-CO; export nómina **por empleador**; matriz DPT-05 publicada.

## R2 — Tablero, agenda, evaluación y trazabilidad

**CHRO propõe:** Taskboard + `TaskActivity` P1–P2; evaluación formal **P3**; KPIs só insumo; sin 360 residente sobre vigilancia.

**Crítico:** (1) Evaluación em P0 dilui portería. (2) G-RH-EVAL antes copy landing. (3) Auditoría expediente.

**Decisão:** Estados Kanban es-CO; gate **G-RH-EVAL**; cierre humano obrigatório.

## R3 — Turnos M3 + M11 + App Campo

**CHRO propõe:** `StaffShift` + `TimeEntry`; minuta **RH-M3** ligada `shift_id`; UX-D6 PIN portería/staff; E5 inclui turnos.

**Crítico:** (1) Tablet sem PIN. (2) E5 só M11 = Excel paralelo. (3) Offline RH fora GA.

**Decisão:** Shell único + PIN; offline documentado antes promessa.

## R4 — Contratistas (RH-EXT) vs planta

**CHRO propõe:** `vendor` com App limitada; `VendorScorecard`; **M24** catálogo = WhatsApp (não confundir); enlace **M27**.

**Crítico:** (1) Export misto = erro PILA. (2) Badge Proveedor. (3) Sem `PerformanceReview` em vendor.

**Decisão:** Horas vendor → factura/M13; nunca arquivo PILA del conjunto.

## R5 — Límites PILA y export nómina

**CHRO propõe:** Export CSV/API + reconciliação DB-F; sem liquidador; disclaimer permanente; integração **off** até partner.

**Crítico:** (1) G-RH-LABORAL. (2) G-RH-PAYROLL-EXPORT. (3) Copy «nómina integrada» proibido sem PT.

**Decisão:** [departamento-rh](../../product/departamento-rh-recursos-humanos.md) § Límites PILA; eventos `payroll.export.generated` em P4.

## R6 — Síntesis + GPS Habeas

**CHRO propõe:** KPI-RH-B01–B10 (DB-B) e F01–F07 (DB-F); GPS/geofence **opt-in**, turno activo, default off; proposta Crítico **aceptada**.

**Crítico:** (1) G-DPA-GEO no consolidado. (2) Widgets M14 RH. (3) Path canónico `modulo-personal-colaboradores.md`.

**Decisão:** Gates **G-DPA-GEO**, **G-RH-EVAL**, **G-RH-PAYROLL-EXPORT** em [critico-consolidado](../critico-consolidado.md); merge producto wave C CEO 2026-12-08.