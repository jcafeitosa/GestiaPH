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

---

---
title: Debate DPT-17 — CCS (Chief Customer Success)
status: accepted
dpt: DPT-17
tracks: P-ADM, P-COP, P-AUTO, P-CTR
---

# Debate CCS — onboarding, M28/M31 y playbooks CS

**Papel:** CCS — éxito del cliente L1/L2/L3.  
**Entradas:** [ceo-orquestracao](../ceo-orquestracao.md), módulos product M1/L1/M28/M31, [modelo clientes](../modelo-clientes-dashboards-integrados.md), [Wompi](../../integrations/checklist-onboarding-wompi-coproperty.md), [wireframes M31](../wireframes-texto-m31-traspaso-administradora.md), [debate Crítico](debate-critic.md).

**Árvore de decisão (resumo):**

```mermaid
flowchart TD
  A[Lead cliente] --> B{¿Administradora N conjuntos?}
  B -->|Sí| PADM[P-ADM]
  B -->|No| C{¿Administradora externa?}
  C -->|Sí| PCOP[P-COP]
  C -->|No| PAUTO[P-AUTO]
  PADM --> D{¿Cambio administradora?}
  PCOP --> D
  PAUTO --> D
  D -->|Sí| M31[M31 + G-MIGRATION-ADMIN]
  D -->|No| E[Onboarding estándar]
  M31 --> F[RLS_SWITCH + Wompi]
```

---

## Rodada 1 — Journey onboarding administradora (N copropiedades)

**CCS (tese):** Onboarding P-ADM es **una cuenta L1 + N oleadas copropiedad** en paralelo, no N tenants aislados.

| Etapa | CS hace | Cliente hace | Riesgo si falla |
| --- | --- | --- | --- |
| D0–2 | Kickoff, owner L1, plantilla datos | Confirma lista conjuntos y contactos | Scope creep (N no contratado) |
| D3–10 | Alta `management_company_id`, roles | Carga copropiedad #1 (piloto) | Abandono si piloto no llega a 30 días |
| D11–30 | Replica playbook por conjunto | Portería o PQRS live en ≥1 | Percepción «software vacío» |
| D31–90 | QBR portafolio, upsell cartera | Adopción por conjunto | Churn L1 |

**Decisión rodada 1:** Piloto obligatorio en **un** `coproperty_id` antes de abrir más de tres conjuntos en paralelo (CS L2). Vínculo `coproperty_management` en `PENDING_ONBOARDING` hasta hito operativo.

**Corrección aplicada:** Reflejada en [playbook-onboarding-cliente.md](../playbook-onboarding-cliente.md) § P-ADM y [modulo-empresa-administradora.md](../../product/modulo-empresa-administradora.md).

---

## Rodada 2 — Onboarding conjunto solo / P-AUTO vs bajo L1

**CCS (tese):** P-AUTO y P-COP comparten **mismo núcleo operativo** (portería, PQRS); difieren en **agregación L1** y facturación comercial.

| Dimensión | P-AUTO (`SELF`) | P-COP / P-ADM |
| --- | --- | --- |
| `management_company_id` | Ausente | Activo (L1 o vínculo) |
| Dashboard | Solo un conjunto | Portafolio si L1 |
| Escalación CS | L1 directo | L1 coordinado con contacto portafolio |
| Conversión futura | M31 lite al contratar administradora | M31 pleno si cambia de L1 |

**Posición Crítico (entrada):** No recrear `coproperty_id` al pasar P-AUTO → P-ADM; cambiar `management_mode` + caso M31.

**Decisión rodada 2:** Aceptar conversión sin nuevo tenant; playbook § P-AUTO documenta oferta de upgrade.

---

## Rodada 3 — M31: checklist migración, corte fiscal, Wompi titular

**CCS (tese):** M31 es el mayor riesgo de churn y litigio; debe ser **caso único** con estados, no email informal.

**Checklist obligatorio (síntesis):**

1. **Datos:** inventario 7 ítems (unidades, personas, PQRS, cartera, documentos, usuarios, IoT).
2. **Corte fiscal T0:** período cerrado; sin edición retroactiva (CFO gate).
3. **Wompi:** comercio atado a `coproperty_id`; handoff explícito si cambia beneficiario; ventana sin cobros si cambia MID.

**Decisión rodada 3:** Bloquear `RLS_SWITCH` hasta PAYMENT_HANDOFF firmado por CS con prueba de cobro o acta de «sin pagos en línea» documentada.

**Corrección aplicada:** [modulo-cambio-administradora.md](../../product/modulo-cambio-administradora.md) (estados, tablas, Wompi) + [blueprint RLS](../../architecture/blueprint-tenant-rls.md).

---

## Rodada 4 — G-MIGRATION-ADMIN + handoffs Legal / CFO / CTO

**CCS (tese):** Plantilla **G-MIGRATION-ADMIN** = mismo esqueleto para todo M31; CS es **dueño del caso**, no de la decisión legal/fiscal/técnica.

| Hito | Legal | CFO | CTO | CS |
| --- | --- | --- | --- | --- |
| Triple consent | Valida acta | — | — | Recolecta firmas |
| DATA_EXPORT | Retención / PII | — | Formato export | Coordina plazos |
| FISCAL_CUT | — | Cierra T0 | — | Comunica T0 al conjunto |
| PAYMENT_HANDOFF | Contrato pagos | Conciliación | Webhooks Wompi | Prueba cobro |
| RLS_SWITCH | — | — | Cutover + rollback | War room 24h |

**Handoff SLA interno:** CFO y Legal **48 h hábiles** para dictamen en FISCAL_CUT; CTO **ventana acordada** (mín. nocturna) para RLS_SWITCH.

**Decisión rodada 4:** Ticket paralelo por función en herramienta interna; caso M31 en producto solo avanza con gates registrados.

---

## Rodada 5 — Playbooks CS, SLA primer valor 30 / 60 / 90 días

**CCS (tese):** SLA de **primer valor** es operativo (portería o PQRS en producción), no «login creado».

| Track | Día 30 | Día 60 | Día 90 |
| --- | --- | --- | --- |
| P-ADM | ≥1 copropiedad live | 50% conjuntos con uso semanal | Cartera/contable piloto si contrato |
| P-AUTO | Portería o PQRS live | ≥3 roles activos | Asamblea/comunicaciones |
| P-COP | Mismo hito conjunto | Alineado con P-ADM | Idem portafolio |
| P-CTR | Dispositivo en línea MQTT | 2 conjuntos referencia | Runbook entregado |

**SLA respuesta CS:** ver [playbook](../playbook-onboarding-cliente.md) §7.

**Decisión rodada 5:** Métricas ligadas a eventos `first_visitor_checkin` o `pqrs_created` (definición CTO en fase implementación); hasta entonces, checklist manual CS en cierre 30 días.

---

## Rodada 6 — Síntesis y correcciones aplicadas

### Síntesis

- Un **blueprint** único separa `coproperty_id` (datos) de `management_company_id` (agregación L1).
- **P-ADM** onborda por piloto + paralelo controlado; **P-AUTO** puede migrar a L1 via M31 sin nuevo tenant.
- **M31** exige tripartito, G-MIGRATION-ADMIN, corte fiscal y Wompi por conjunto antes de RLS_SWITCH.
- **Playbook CS** unificado cubre P-ADM, P-AUTO, P-COP, P-CTR y M31.

### Correções / artefatos tocados

| Artefato | Ação |
| --- | --- |
| `modulo-cambio-administradora.md` | Reescrito: estados, checklist, RLS, Wompi, G-MIGRATION |
| `playbook-onboarding-cliente.md` | **Criado** — operação CS es-CO |
| `blueprint-tenant-rls.md` | **Criado** — referência `management_company_id` + M31 |
| `modulo-empresa-administradora.md` | **Criado** — alinhado L1/N copropiedades |
| `modulo-directorio-administradoras-licenciadas.md` | **Criado** — M28 → M31 |
| `checklist-onboarding-wompi-coproperty.md` | **Criado** — titular por conjunto |

### Resposta ao [debate Crítico](debate-critic.md)

- Lectura saliente post-corte: **30 días**, solo documentos y PQRS cerrados (aceite CCS; Legal confirma en implementación).
- Wompi nunca en `management_company_id` solo — **aceite**.

---

## Proposta CCS → Crítico (3 bullets)

1. **M31 como máquina de estados obligatoria** con bloqueo en `PAYMENT_HANDOFF` y `RLS_SWITCH`, y ventana de lectura 30 días para administradora saliente (no escritura).
2. **Onboarding P-ADM con piloto único** antes de escalar paralelismo (>3 conjuntos) y SLA 30/60/90 medido por uso real (portería/PQRS), no por altas de usuario.
3. **Blueprint documental** fijando `coproperty_id` + RLS por vínculo `coproperty_management` y Wompi siempre por conjunto, como prerequisito de qualquer implementação tenant.

---

## Decisão (CEO / programa DPT-17)

**Estado:** **APROBADA** para fase documental y siguiente debate CTO (RLS implementación).

| Ponto | Decisión |
| --- | --- |
| Proposta 3 bullets | **Aceptada** sin veto Crítico pendiente |
| Escopo código | **Fuera** de esta entrega; referencia blueprint antes de migraciones |
| Próximo paso | DPT-CTO: validar eventos telemetría 30 días y rollback RLS_SWITCH |

---

*Fin debate CCS — worker entrega documental completa.*