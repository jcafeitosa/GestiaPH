---
title: Debate DPT-17 — CCS (detalle es-CO)
status: accepted
dpt: DPT-17
tracks: P-ADM, P-COP, P-AUTO, P-CTR
locale: es-CO
---

# Debate CCS — onboarding, M28/M31 y playbooks CS

**Papel:** CCS — éxito del cliente L1/L2/L3.  
**Entradas:** [ceo-orquestracao](../ceo-orquestracao.md), módulos product M1/L1/M28/M31, [modelo clientes](../modelo-clientes-dashboards-integrados.md), [Wompi](../../../../integrations/checklist-onboarding-wompi-coproperty.md), [wireframes M31](../wireframes-texto-m31-traspaso-administradora.md), [debate Crítico](debate-critic.md).

**Árbol de decisión (resumen):**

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

**Corrección aplicada:** Reflejada en [playbook-onboarding-cliente.md](../../../../implantacion/playbook-onboarding.md) § P-ADM y [modulo-empresa-administradora.md](../../../../product/modulo-empresa-administradora.md).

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

**Corrección aplicada:** [modulo-cambio-administradora.md](../../../../product/modulo-cambio-administradora.md) (estados, tablas, Wompi) + [blueprint RLS](../../../../architecture/blueprint-tenant-rls.md).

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

**SLA respuesta CS:** ver [playbook](../../../../implantacion/playbook-onboarding.md) § SLA internos.

**Decisión rodada 5:** Métricas ligadas a eventos `first_visitor_checkin` o `pqrs_created` (definición CTO en fase implementación); hasta entonces, checklist manual CS en cierre 30 días.

---

## Rodada 6 — Síntesis y correcciones aplicadas

### Síntesis

- Un **blueprint** único separa `coproperty_id` (datos) de `management_company_id` (agregación L1).
- **P-ADM** onborda por piloto + paralelo controlado; **P-AUTO** puede migrar a L1 vía M31 sin nuevo tenant.
- **M31** exige tripartito, G-MIGRATION-ADMIN, corte fiscal y Wompi por conjunto antes de RLS_SWITCH.
- **Playbook CS** unificado cubre P-ADM, P-AUTO, P-COP, P-CTR y M31.

### Artefactos (merge CEO 2026-12-08)

| Artefato | Acción |
| --- | --- |
| `modulo-cambio-administradora.md` | Estados, checklist, RLS, Wompi, G-MIGRATION |
| `playbook-onboarding-cliente.md` | Operación CS (UI es-CO) |
| `blueprint-tenant-rls.md` | Referencia `management_company_id` + M31 |
| M28 / L1 / Wompi | Ya canónicos en `main`; sin colisión de IDs |

### Respuesta al [debate Crítico](debate-critic.md)

- Lectura saliente post-corte: **30 días**, solo documentos y PQRS cerrados (aceite CCS; **Legal** confirma en gate G-LEGAL-OPS).
- Wompi nunca atado solo a `management_company_id` — **aceite**.

---

## Propuesta CCS → Crítico (3 bullets)

1. **M31 como máquina de estados obligatoria** con bloqueo en `PAYMENT_HANDOFF` y `RLS_SWITCH`, y ventana de lectura 30 días para administradora saliente (no escritura).
2. **Onboarding P-ADM con piloto único** antes de escalar paralelismo (>3 conjuntos) y SLA 30/60/90 medido por uso real (portería/PQRS), no por altas de usuario.
3. **Blueprint documental** fijando `coproperty_id` + RLS por vínculo `coproperty_management` y Wompi siempre por conjunto, como prerequisito de cualquier implementación tenant.

---

## Decisión (CEO / programa DPT-17)

**Estado:** **APROBADA** para fase documental; implementación bloqueada hasta gate 4.

| Punto | Decisión |
| --- | --- |
| Propuesta 3 bullets | **Aceptada** (CEO 2026-12-08) |
| Código / migraciones | **Fuera** de alcance; [blueprint-tenant-rls.md](../../../../architecture/blueprint-tenant-rls.md) antes de E0 |
| Próximo paso | CTO: eventos telemetría 30/60/90 y rollback `RLS_SWITCH`; Legal: dictamen 30 días lectura saliente |