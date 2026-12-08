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

---

---
title: Debate CCS — onboarding, P-AUTO y M31 traspaso administradora
status: accepted
locale: es-CO
dpt: DPT-17
playbooks: P-ADM, P-COP, P-AUTO, P-CTR
participantes: CCS, Crítico, CEO (síntesis)
fecha: 2026-12-08
references:
  - docs/programa/playbook-onboarding-cliente.md
  - docs/product/modulo-cambio-administradora.md
  - docs/programa/debates/debate-critic.md
---

# Debate CCS — 6 rodadas

**Rol CCS:** éxito del cliente L1/L2/L3 — onboarding **M1**, directorio **M28**, **M31** cambio de administradora con consentimiento tripartito.

**Fuente operativa canónica:** [playbook-onboarding-cliente.md](../playbook-onboarding-cliente.md) (draft programa). **Blueprint multi-tenant:** `coproperty_id` + `management_company_id` + RLS (E0; véase [debate-critic.md](debate-critic.md) R5–R7).

**Formato por rodada:** posición CCS → **Crítico (3 bullets)** → respuesta / mitigación → decisión provisional.

---

## Rodada 1 — Journey onboarding administradora (N copropiedades)

### Posición CCS

Buyer = **empresa administradora** (`management_company_id`). Un contrato GestiaPH, N copropiedades. Primer valor = piloto con **portería + PQRS** en ≤30 días ([playbook](../playbook-onboarding-cliente.md) P-ADM).

| Ventana | Hitos (alineado playbook) |
| --- | --- |
| D0–D7 | Kickoff, alta `management_company`, CSV piloto, capacitación portería/PQRS |
| D8–D30 | Portería operativa, ≥1 PQRS cerrado, bienvenida copropietarios |
| D31–D60 | PH 2..N + revisión memberships / RLS por conjunto |
| D61–D90 | Dashboard multi-PH + plan fase 2 (cartera, asambleas) |

Roles: **Company Admin** (todas las PH del `management_company_id`) vs **Property Manager** (subconjunto vía `coproperty_id` en membership). RLS: toda fila anclada en `coproperty_id`; agregados solo sobre PH explícitas.

### Crítico (3 bullets)

1. **Prometer cartera/Wompi en 90 días** sin **E3/E4** implementados (véase debate-critic R2/R7) convierte onboarding en venta tóxica.
2. **Onboarding serial de N PH** sin plantilla congelada multiplica horas CS y rompe SLA si cada conjunto exige custom CSV.
3. **Company Admin con vista total** sin auditoría de export es vector de fuga multi-tenant si un empleado despedido conserva sesión.

### Respuesta CCS

1. Playbook fija 90 días = *plan* cartera, no GA contable; KPI 30d solo portería+PQRS.
2. Una plantilla CSV + checklist P-ADM ≥80 % antes de D8; PH adicionales = replay sin re-kickoff comercial.
3. Membership revocable + sesión atada a lista de PH; logs de export como requisito E0 (handoff CTO).

### Decisión provisional

**GO** journey P-ADM del playbook; **NO-GO** prometer dashboard financiero integrado hasta gate **G-FISC** / **G-PAY**.

---

## Rodada 2 — Conjunto solo / P-AUTO vs copropiedad bajo L1 (P-COP)

### Posición CCS

| Código | Raíz cuenta | Soporte |
| --- | --- | --- |
| **P-AUTO** | `coproperty_id`; sin administradora externa | Self-serve + 2 office hours/mes; L2 solo add-on o severidad |
| **P-COP** | `coproperty_id` + `management_company_id` (M28) | Mismos hitos 30/60/90 que piloto P-ADM en esa PH |

P-CTR: titular Wompi en P-AUTO = representante legal del conjunto; en P-COP según contrato administradora vs conjunto — **no herencia implícita**.

### Crítico (3 bullets)

1. **P-AUTO con mismo portal que P-ADM** invita al consejero a abrir ticket de empresa grande y **colapsa** cola L1.
2. **Entidad sintética autogestionada** para `management_company_id` en reporting puede confundir RLS y directorio M28 (licencias duplicadas).
3. **Upgrade P-AUTO → L1** sin re-onboarding Wompi migra pagos al titular equivocado.

### Respuesta CCS

1. Colas CRM separadas + límite explícito en contrato P-AUTO; escalación comercial a add-on (playbook).
2. P-AUTO: `management_company_id` **null** en blueprint v1; reporting autogestionado vía flags, no licencia M28.
3. Upgrade = mini-M31 solo si ya existió administradora intermedia; si no, checklist P-CTR completo con nuevo titular.

### Decisión provisional

**GO** bifurcación P-AUTO / P-COP / P-ADM; **NO-GO** CSM dedicado ilimitado en P-AUTO sin add-on facturado.

---

## Rodada 3 — M31: migración datos, corte fiscal, Wompi titular

### Posición CCS

M31 = **traspaso** entre administradoras sobre el **mismo** `coproperty_id`. Tres vías paralelas:

1. Datos operativos (unidades, PQRS abiertos, reservas, portería).
2. Corte fiscal / cartera (saldos, paz y salvo histórico) — coordinación CFO cliente.
3. Wompi: KYC titular + webhook **antes** del gate (véase [modulo-cambio-administradora.md](../../product/modulo-cambio-administradora.md)).

Co-visibilidad saliente: máx. **7 días**, **read-only**; entrante escribe post-corte; switch `management_company_id` solo tras **G-MIGRATION-ADMIN**.

### Crítico (3 bullets)

1. **Import CSV sin hash ni staging** permite rollback imposible y disputas entre administradoras (alta severidad datos).
2. **Corte en fin de mes** sin CFO alinea saldos incorrectos y reclamos de copropietarios ante la nueva adm.
3. **Cambiar webhook Wompi después del switch** deja pagos en cuenta de la saliente (riesgo financiero + narrativa fraude).

### Respuesta CCS

1. Obligatorio: export con hash, import en staging, evidencia en expediente `migration_admin_request`.
2. Playbook M31: ventana de corte evita cierre contable; CFO firma acta saldos en gate.
3. Checklist P-CTR: Wompi activo en sandbox + 1 pago real **antes** de G-MIGRATION-ADMIN (módulo M31).

### Decisión provisional

**GO** M31 tripartito + ventana read-only; **NO-GO** cutover sin tripartito archivado y Wompi validado o plan manual documentado.

---

## Rodada 4 — G-MIGRATION-ADMIN y handoffs Legal / CFO / CTO

### Posición CCS

| Handoff | Entrada | Salida |
| --- | --- | --- |
| **Legal** | Minuta asamblea / contrato administración | Consentimiento tripartito + firmantes |
| **CFO** | Cartera a fecha de corte | Acta saldos + reglas paz y salvo |
| **CTO** | Export saliente + mapping | Import OK, prueba RLS, runbook rollback |
| **CCS** | Fecha corte + plantillas es-CO | Comunicación T-24h + hypercare 14 días |

CCS **convoca** el gate; CTO no ejecuta `management_company_id` sin sign-offs Legal + CFO + checklist CCS (Wompi, comunicación).

```mermaid
flowchart TD
  A[Solicitud M31] --> B{Tripartito}
  B -->|No| Z[Legal]
  B -->|Sí| C[CFO corte]
  C --> D[CTO staging]
  D --> E[CCS Wompi + avisos]
  E --> F{G-MIGRATION-ADMIN}
  F -->|Go| G[Cutover]
  F -->|No| H[Rollback read-only]
  G --> I[Hypercare 14d L2]
```

### Crítico (3 bullets)

1. **Gate serial Legal→CFO→CTO** en fin de mes puede **bloquear** operación si una firma falta 48 h antes (debate-critic R9 ops).
2. **CTO como único ejecutor del switch** sin runbook compartido con CCS impide comunicación coordinada al corte.
3. **Hypercare 14 días sin criterio de cierre** convierte M31 en soporte perpetuo L2.

### Respuesta CCS

1. Ventana **negociada** (no último día hábil del mes); checklist G-MIGRATION-ADMIN con fecha tope T-5.
2. Runbook conjunto: CCS dispara cutover solo cuando CTO marca staging verde; plantillas post-cutover pre-aprobadas.
3. Cierre expediente M31 → `closed` con métricas: 0 rollbacks, PQRS críticos resueltos, rechazos Wompi = 0 en 72 h.

### Decisión provisional

**GO** gate tripartito interno + G-MIGRATION-ADMIN; owner checklist **CCS**; evidencia en DPT-17.

---

## Rodada 5 — Playbooks CS y SLA primer valor 30 / 60 / 90 días

### Posición CCS

Tabla canónica (copiada del playbook):

| Métrica | 30 días | 60 días | 90 días |
| --- | --- | --- | --- |
| **P-ADM** | Piloto portería+PQRS | +2 PH | Dashboard N PH |
| **P-COP** | Igual piloto en su PH | Comunicaciones | Reservas / avanzado |
| **P-AUTO** | 1 módulo core live | Pagos opcional | Evaluación upgrade M28 |

SLA respuesta (hora laboral CO):

| Severidad | L1 | L2 | L3 |
| --- | --- | --- | --- |
| Bloqueo portería / acceso | 4 h | 2 h | 1 h |
| M31 en ventana | 8 h | 4 h | Inmediato |
| Consulta configuración | 2 días | 1 día | — |

Métricas primer valor: tiempo a primer PQRS cerrado, primer ingreso portería, % datos maestros, M31 sin rollback.

### Crítico (3 bullets)

1. **SLA 4 h en portería** sin runbook L3 on-call es papel mojado si MQTT/hardware falla (debate-critic R5/R9).
2. **«+2 PH en 60 días»** asume plantilla madura; sin métrica de calidad del CSV, escala cantidad con deuda de datos.
3. **Dashboard N PH en 90 días** antes de **M14/E1** estable en código = expectativa de producto no construido.

### Respuesta CCS

1. Escalación M31 y bloqueo portería: playbook ya enruta a L2+CTO; G-OPS pendiente no bloquea compromiso documental CS.
2. Añadir gate **≥80 % datos maestros** antes de contar PH 2 y 3 en SLA 60d.
3. Dashboard 90d = **vista operativa mínima** (PQRS, portería, adopción) — no M14 paridad; renombrar en playbook si CEO exige.

### Decisión provisional

**GO** SLA documentados; registrar excepciones DPT-17; **ajuste menor playbook:** clarificar “dashboard” 90d = informe CS interno hasta GA M14.

---

## Rodada 6 — Síntesis y correcciones aplicadas

### Síntesis CCS

1. **P-ADM** es el journey principal N PH; primer valor medible = portería + PQRS en piloto (30 días).
2. **P-AUTO** y **P-COP** ramas explícitas; Wompi y soporte no se mezclan con enterprise administradora.
3. **M31** con tripartito, corte fiscal, Wompi pre-gate, **G-MIGRATION-ADMIN**, hypercare acotado.
4. Alineación **RLS** + `management_company_id`: switch único post-corte; co-visibilidad saliente read-only 7d.

### Correcciones aplicadas (wave C)

| Documento | Cambio |
| --- | --- |
| [playbook-onboarding-cliente.md](../playbook-onboarding-cliente.md) | Mantener como draft canónico; SLA respuesta referenciados desde este debate (ronda 5). |
| [modulo-cambio-administradora.md](../../product/modulo-cambio-administradora.md) | Coherente con gates y Wompi pre-cutover (ronda 3–4). |
| debate-ccs.md | Crítico **3 bullets por rodada**; decisiones provisionales por ronda. |
| Playbook (pendiente merge CEO) | Aclarar “dashboard 90d” = informe operativo CS, no M14 (ronda 5 decisión). |

### Crítico (3 bullets) — cierre transversal

1. Documentación CS **adelanta** producto E0–E1; riesgo de contrato que cite SLA sin G-TENANT en CI.
2. M31 sin **MSA/DPA** (debate-critic R3) expone GestiaPH si datos copropietarios se exportan mal.
3. P-AUTO limitado puede **churnear** micro-conjuntos que esperan paridad PH Fácil día 1.

### Respuesta CCS / CEO

1. Ventas: matriz disponibilidad + playbook tipo antes de firmar (G-SCOPE).
2. M31 solo con plantilla Legal y expediente; bloquear cutover sin anexo datos v0.1.
3. P-AUTO: mensaje honesto es-CO + office hours; add-on soporte en pricing.

### Decisión CEO (programa)

| Tema | Decisión |
| --- | --- |
| Journey P-ADM + SLA 30/60/90 | **Aprobada** — KPIs en CRM CS; excepciones DPT-17. |
| P-AUTO separado | **Aprobada** — add-on soporte opcional. |
| M31 tripartito + G-MIGRATION-ADMIN | **Aprobada** — Colombia obligatorio; Wompi pre-gate. |
| Dashboard 90d | **Ajustada** — informe operativo hasta M14 GA. |

---

## Propuesta CCS → Crítico (3 bullets) → Decisión final

| # | Propuesta CCS |
| --- | --- |
| 1 | **G-MIGRATION-ADMIN** y tripartito antes de cualquier cambio de `management_company_id` en producción. |
| 2 | Playbooks **P-ADM / P-COP / P-AUTO / P-CTR** con colas y titular Wompi **no interchangeables**. |
| 3 | Primer valor **30 días** = portería + PQRS en piloto; N PH reutiliza plantilla CSV sin proyecto custom. |

**Crítico — objeciones finales (3 bullets)**

1. Gates legales/fiscales **ralentizan** M31 en temporada alta de cambios de administradora (Q1).
2. SLA portería 4 h **sin** equipo ops 24/7 en IoT crea incumplimiento sistemático.
3. Separación P-AUTO **reduce** TAM si pricing no refleja esfuerzo real de onboarding asistido.

**Decisión CEO**

| # | Resultado |
| --- | --- |
| 1 | **Aprobada** — plantilla Legal versionada; ventana corte negociada T-5. |
| 2 | **Aprobada con riesgo** — revisar SLA L1 cuando G-OPS publique runbook hardware. |
| 3 | **Aprobada** — paquete P-AUTO self-serve + add-on soporte en GTM. |

---

## Escalación

Hallazgos **alta** de este debate → [critico-consolidado.md](../critico-consolidado.md) cuando exista merge programa; gates cruzados: **G-MIGRATION-ADMIN**, **G-PAY** (Wompi), **G-TENANT** (RLS), **G-SCOPE** (ventas vs playbook).

*Mantenimiento:* tras cambios en playbook-onboarding-cliente o modulo-cambio-administradora; nombre plano `debate-ccs.md` en `docs/programa/debates/`.*