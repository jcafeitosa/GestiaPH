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

---

---
title: Debate COO — Operación conjunto y administradora
status: accepted
locale_debate: es-CO
role: coo
rodadas: 6
last_updated: 2026-12-08
wave: C
references:
  - docs/programa/modelo-clientes-dashboards-integrados.md
  - docs/product/modelo-departamentos-perfil-cliente.md
  - docs/product/departamento-administrativo-operaciones.md
  - docs/product/modulo-paqueteria.md
  - docs/product/modulo-comunicaciones.md
  - docs/product/modulo-reservas.md
  - docs/product/modulo-patrimonio-activos.md
  - docs/product/modulo-proveedores-contratos.md
  - docs/product/modulo-operacion-multi-sede.md
  - docs/programa/wireframes-texto-ops-wf.md
  - docs/programa/matriz-completude-documentacao.md
  - docs/programa/catalogo-modulos.md
run_id: run_977cafea0571
---

# Debate COO — operación PH Colombia (6 rodadas)

**Rol COO:** portería, paquetería, reservas, mantenimiento, patrimonio, proveedores y flujo administradora ↔ sede.

**Módulos:** M3, M4, M6, M7, M11, **M15** (patrimonio), **M16** (proveedores), **M17** (multi-sede). **M21–M26** = integraciones main (Wompi, DIAN, WhatsApp…) — **no** reutilizar para wireframes ops ([catálogo](../catalogo-modulos.md)).

**Alias históricos (mandato CEO wave C):** en debates antiguos **M23** = patrimonio → **M15**; **M24** proveedores → **M16**; **M18** multi-sede → **M17**. **M24 WhatsApp** en catálogo main permanece integración transaccional, distinto de M16 compras.

**Handoff CSO:** cola incidentes seguridad vía **OPS-WF01**, no el ID módulo M21 (Wompi).

```mermaid
flowchart TB
  subgraph sede [Sede DB-A]
    M3[M3 Portería]
    M4[M4 Paquetería]
    M7[M7 Reservas]
  end
  subgraph empresa [Administradora DB-B]
    M17[M17 Multi-sede]
    M14[M14 Dashboards SLA]
  end
  M17 --> sede
  M11[M11 OT] --> M15[M15 Activos]
  M11 --> M16[M16 Proveedores]
```

Formato: **Propuesta COO** → **Crítico (3 bullets)** → **Decisión COO**.

---

## Rodada 1 — SLA operación conjunto vs administradora multi-sede (DB-A → DB-B)

### Propuesta COO

| Tema | Tesis |
| --- | --- |
| Perfiles | **DB-A** = una `coproperty_id`; **DB-B** = portfolio con `ops_coordinator` (DPT-07). |
| SLA | Métricas por sede (visitante < 3 min, paquete 48 h, OT emergencia asignación < 2 h) + ranking DB-B sin mezclar bitácoras. |
| Plantillas | M17 empuja checklists y reglas M7; excepciones locales documentadas. |
| Dashboard | Extensión widgets en [modelo-clientes-dashboards-integrados.md](../modelo-clientes-dashboards-integrados.md). |

### Crítico (rodada 1)

- **Riesgos:** ranking entre sedes sin normalizar tamaño penaliza conjuntos pequeños y subregistro; SLA empresa únicos pueden chocar con reglamentos distintos.
- **Evidencia:** sin piloto CO de tiempos reales de portería; Legal sin ADR sobre mora vs visitantes.
- **Decisión:** SLA portfolio es KPI configurable interno, no penalización SaaS automática, hasta acta CEO+Legal.

### Decisión COO

1. SLA = **metas configurables** por `coproperty_id`.
2. Ranking DB-B: MVP crudo + disclaimer es-CO; percentil por tamaño en fase 2.
3. Perfiles DB-A/DB-B documentados en `modelo-clientes-dashboards-integrados.md`.
4. Sin bloqueo visitante por mora en M3 hasta ADR Legal.

---

## Rodada 2 — Portería M3 + paquetería M4 + reservas M7 — gaps de spec

### Propuesta COO

| Módulo | Spec canónica `product/` |
| --- | --- |
| **M4** | [modulo-paqueteria.md](../../product/modulo-paqueteria.md) — estados, SLA 48 h, eventos `Parcel*`. |
| **M6** | [modulo-comunicaciones.md](../../product/modulo-comunicaciones.md) — audiencias, urgentes, plantillas DB-B. |
| **M7** | [modulo-reservas.md](../../product/modulo-reservas.md) — conflicto atómico, `max_occupancy`, blackout. |
| **M3** | Bitácora **OPS-WF02** acoplada a reservas del día. |

### Crítico (rodada 2)

- **Riesgos:** WhatsApp paquetes (M24 integración) sin opt-in; OTP fricciona adultos mayores; auto-aprobación reservas ignora aforo físico.
- **Evidencia:** sin UX research portería CO; sin API courier — ventas no debe prometer tracking externo.
- **Decisión:** separar notificaciones M4 (push/in-app) de canal transaccional M24 hasta gate G-OPS integración.

### Decisión COO

1. M4/M6/M7 `source_of_truth: main` en `docs/product/` (merge wave C).
2. M4 entrega: OTP o firma configurable; WhatsApp vía M24 cuando exista.
3. M7: `max_occupancy` + reserva en nombre de residente con auditoría.
4. Orden épica doc: M4 → M6 → M7 tras M3 en E1.

---

## Rodada 3 — Mantenimiento M11 ↔ patrimonio M15 — activos y OT

### Propuesta COO

- **M15** inventario activos; OT M11 referencia `asset_id` en correctivos.
- Preventivo por plan; orígenes PQRS, MQTT (M26 prod), inspección.
- **OPS-WF05** ficha unificada.

### Crítico (rodada 3)

- **Riesgos:** inventario vacío → OT huérfanas; depreciación NIIF mezclada invade M13; tormenta OT por eventos MQTT.
- **Evidencia:** categorías activo no validadas en campo; OEM ascensor fuera horizonte E2 documentado.
- **Decisión:** renumerar ex‑«M23 patrimonio» a **M15** antes de merge catálogo main (G0-1 wave C).

### Decisión COO

1. **M15** canónico; `asset_id` nullable en OT con reporte mensual huecos.
2. Sin depreciación automática en M15.
3. MQTT → OT con debounce 15 min (G-OPS-02).
4. Baja activo: `admin_ph` + `board_acknowledged` opcional.

---

## Rodada 4 — Proveedores M16 y compras — aprobaciones y cartera

### Propuesta COO

- **M16** proveedor, contrato, OC, umbrales COP — [modulo-proveedores-contratos.md](../../product/modulo-proveedores-contratos.md).
- Separación estricta M16 vs M8 cartera residente.
- Ex‑«M24 proveedores» renumerado a **M16** (G0-1).

### Crítico (rodada 4)

- **Riesgos:** OC alta sin acta consejo; doble pago en export manual; monoproveedor ascensor sin alerta.
- **Evidencia:** umbrales COP no calibrados; pagos salientes fuera MVP.
- **Decisión:** M16 no comparte ID con M24 WhatsApp transaccional (main).

### Decisión COO

1. Estado `Requiere acta consejo` con adjunto manual.
2. `contract_id` recomendado sobre umbral 1.
3. Alerta contrato único por categoría crítica.
4. Widget proveedores en DB-A/DB-B usa M16 exclusivamente.

---

## Rodada 5 — Runbooks G-OPS (portería, MQTT incidentes operativos)

### Propuesta COO

G-OPS-01..04 en [departamento-administrativo-operaciones.md](../../product/departamento-administrativo-operaciones.md). MQTT producción = **M26** (CTO); COO opera impacto servicio vía OT. Escalado seguridad = **OPS-WF01** / CSO, no M21 Wompi.

### Crítico (rodada 5)

- **Riesgos:** runbook no entrenado inútil en apagón; sync offline duplica visitantes; escalar todo MQTT a CSO satura equipo.
- **Evidencia:** sin tabletop administradora; offline PWA no cerrada en blueprint.
- **Decisión:** plantilla contingencia en **M17** biblioteca, no ID M18 obsoleto.

### Decisión COO

1. Plantilla M17 «Contingencia portería» en onboarding DB-B.
2. Requisito doc `client_event_id` idempotencia (E1) hacia CTO.
3. Solo `service_impact` escala CSO automático.
4. Cierre turno: warning si checklist incompleto; supervisor fuerza con motivo.

---

## Rodada 6 — Síntesis + correcciones wave C

### Síntesis COO

1. **M4/M6/M7** en `docs/product/` alineados a catálogo main con links en tabla M1–M14.
2. **M15/M16/M17** sustituyen colisión errónea con M21–M26 y ex‑M23/M24 ops.
3. Wireframes **OPS-WF01–06** en `wireframes-texto-ops-wf.md` (retirado `wireframes-texto-m21-m26-operacion.md`).
4. **G-OPS** + debate en `docs/programa/debates/debate-coo.md` (nombre flat canónico).
5. Sin `apps/` — gate 4 bloqueado.

### Crítico (rodada 6)

- **Riesgos:** «paper complete» sin piloto de portería; confundir **M24 WhatsApp** con proveedores **M16** en ventas.
- **Evidencia:** SLA 48 h paquetería y 2 h OT emergencia sin datos de campo CO; gate código CEO ítem 4 sigue bloqueado.
- **Decisión:** priorizar E1 ext. **M4** antes que M7 en implementación futura; Crítico humano valida wave C en `debate-critic.md`.

### Decisión COO

Orden MVP ops doc: M3 → M4 → M6 → M7 → M11+M15 → M16; M17 paralelo DB-B.

### Archivos tocados (wave C sync + worktree `gestiaph-coo-w3`, `run_977cafea0571`)

| Path | Acción |
| --- | --- |
| `docs/programa/debates/debate-coo.md` | 6 rodadas COO→Crítico→Decisión; alias M23/M24/M18; G0-1 |
| `docs/programa/catalogo-modulos.md` | Sync main M1–M31 + M15–M17 + links M4/M6/M7 |
| `docs/programa/debates/debate-critic.md` | Formato Crítico de referencia |
| `docs/programa/ceo-orquestracao.md` | Gate 4 bloqueado (solo doc) |
| `docs/product/modulo-paqueteria.md` | `source_of_truth: main`, SLA 48 h |
| `docs/product/modulo-comunicaciones.md` | `source_of_truth: main` |
| `docs/product/modulo-reservas.md` | `max_occupancy`, reserva en nombre, conflictos |
| `docs/product/modulo-personal-colaboradores.md` | **M11** OT + eventos dominio |
| `docs/product/modulo-patrimonio-activos.md` | M15 |
| `docs/product/modulo-proveedores-contratos.md` | M16 |
| `docs/product/modulo-operacion-multi-sede.md` | M17 |
| `docs/programa/wireframes-texto-ops-wf.md` | OPS-WF01–06 (sustituye wireframes M21–M26 ops) |
| `docs/programa/wireframes-texto-j1-j6.md` | Jornadas demo ops |
| `docs/programa/matriz-completude-documentacao.md` | M4–M7 Completo; M11 Completo |
| `docs/product/departamento-administrativo-operaciones.md` | G-OPS-01–04 + OPS-WF |
| `docs/product/modelo-departamentos-perfil-cliente.md` | DPT-02/07/09/10; OPS-WF01 ≠ M21 |
| `docs/programa/modelo-clientes-dashboards-integrados.md` | SLA DB-A/DB-B |
| `docs/index.md` | Enlaces programa + módulos COO |

### Pendientes

- CSO: `debate-cso.md` + OPS-WF01 spec.
- CEO: merge catálogo único main.

---

---
title: Debate COO — Operación conjunto y administradora
status: accepted
locale_debate: es-CO
role: coo
rodadas: 6
last_updated: 2026-12-08
wave: C
references:
  - docs/programa/modelo-clientes-dashboards-integrados.md
  - docs/product/modelo-departamentos-perfil-cliente.md
  - docs/product/departamento-administrativo-operaciones.md
  - docs/product/modulo-paqueteria.md
  - docs/product/modulo-comunicaciones.md
  - docs/product/modulo-reservas.md
  - docs/product/modulo-patrimonio-activos.md
  - docs/product/modulo-proveedores-contratos.md
  - docs/product/modulo-operacion-multi-sede.md
  - docs/programa/wireframes-texto-ops-wf.md
  - docs/programa/matriz-completude-documentacao.md
  - docs/programa/catalogo-modulos.md
run_id: run_977cafea0571
---

# Debate COO — operación PH Colombia (6 rodadas)

**Rol COO:** portería, paquetería, reservas, mantenimiento, patrimonio, proveedores y flujo administradora ↔ sede.

**Módulos:** M3, M4, M6, M7, M11, **M15** (patrimonio), **M16** (proveedores), **M17** (multi-sede). **M21–M26** = integraciones main (Wompi, DIAN, WhatsApp…) — **no** reutilizar para wireframes ops ([catálogo](../catalogo-modulos.md)).

**Handoff CSO:** cola incidentes seguridad vía **OPS-WF01**, no el ID módulo M21.

```mermaid
flowchart TB
  subgraph sede [Sede DB-A]
    M3[M3 Portería]
    M4[M4 Paquetería]
    M7[M7 Reservas]
  end
  subgraph empresa [Administradora DB-B]
    M17[M17 Multi-sede]
    M14[M14 Dashboards SLA]
  end
  M17 --> sede
  M11[M11 OT] --> M15[M15 Activos]
  M11 --> M16[M16 Proveedores]
```

Formato: **Propuesta COO** → **Crítico (3 bullets)** → **Decisión COO**.

---

## Rodada 1 — SLA operación conjunto vs administradora multi-sede (DB-A → DB-B)

### Propuesta COO

| Tema | Tesis |
| --- | --- |
| Perfiles | **DB-A** = una `coproperty_id`; **DB-B** = portfolio con `ops_coordinator` (DPT-07). |
| SLA | Métricas por sede (visitante < 3 min, paquete 48 h, OT emergencia asignación < 2 h) + ranking DB-B sin mezclar bitácoras. |
| Plantillas | M17 empuja checklists y reglas M7; excepciones locales documentadas. |
| Dashboard | Extensión widgets en [modelo-clientes-dashboards-integrados.md](../modelo-clientes-dashboards-integrados.md). |

### Crítico (rodada 1)

- **Riesgos:** ranking entre sedes sin normalizar tamaño penaliza conjuntos pequeños y subregistro; SLA empresa únicos pueden chocar con reglamentos distintos.
- **Evidencia:** sin piloto CO de tiempos reales de portería; Legal sin ADR sobre mora vs visitantes.
- **Decisión:** SLA portfolio es KPI configurable interno, no penalización SaaS automática, hasta acta CEO+Legal.

### Decisión COO

1. SLA = **metas configurables** por `coproperty_id`.
2. Ranking DB-B: MVP crudo + disclaimer es-CO; percentil por tamaño en fase 2.
3. Perfiles DB-A/DB-B documentados en `modelo-clientes-dashboards-integrados.md`.
4. Sin bloqueo visitante por mora en M3 hasta ADR Legal.

---

## Rodada 2 — Portería M3 + paquetería M4 + reservas M7 — gaps de spec

### Propuesta COO

| Módulo | Spec canónica `product/` |
| --- | --- |
| **M4** | [modulo-paqueteria.md](../../product/modulo-paqueteria.md) — estados, SLA 48 h, eventos `Parcel*`. |
| **M6** | [modulo-comunicaciones.md](../../product/modulo-comunicaciones.md) — audiencias, urgentes, plantillas DB-B. |
| **M7** | [modulo-reservas.md](../../product/modulo-reservas.md) — conflicto atómico, `max_occupancy`, blackout. |
| **M3** | Bitácora **OPS-WF02** acoplada a reservas del día. |

### Crítico (rodada 2)

- **Riesgos:** WhatsApp paquetes (M24 integración) sin opt-in; OTP fricciona adultos mayores; auto-aprobación reservas ignora aforo físico.
- **Evidencia:** sin UX research portería CO; sin API courier — ventas no debe prometer tracking externo.
- **Decisión:** separar notificaciones M4 (push/in-app) de canal transaccional M24 hasta gate G-OPS integración.

### Decisión COO

1. M4/M6/M7 `source_of_truth: main` en `docs/product/` (merge wave C).
2. M4 entrega: OTP o firma configurable; WhatsApp vía M24 cuando exista.
3. M7: `max_occupancy` + reserva en nombre de residente con auditoría.
4. Orden épica doc: M4 → M6 → M7 tras M3 en E1.

---

## Rodada 3 — Mantenimiento M11 ↔ patrimonio M15 — activos y OT

### Propuesta COO

- **M15** inventario activos; OT M11 referencia `asset_id` en correctivos.
- Preventivo por plan; orígenes PQRS, MQTT (M26 prod), inspección.
- **OPS-WF05** ficha unificada.

### Crítico (rodada 3)

- **Riesgos:** inventario vacío → OT huérfanas; depreciación NIIF mezclada invade M13; tormenta OT por eventos MQTT.
- **Evidencia:** categorías activo no validadas en campo; OEM ascensor fuera horizonte E2 documentado.
- **Decisión:** renumerar ex‑«M23 patrimonio» a **M15** antes de merge catálogo main (G0-1 wave C).

### Decisión COO

1. **M15** canónico; `asset_id` nullable en OT con reporte mensual huecos.
2. Sin depreciación automática en M15.
3. MQTT → OT con debounce 15 min (G-OPS-02).
4. Baja activo: `admin_ph` + `board_acknowledged` opcional.

---

## Rodada 4 — Proveedores M16 y compras — aprobaciones y cartera

### Propuesta COO

- **M16** proveedor, contrato, OC, umbrales COP — [modulo-proveedores-contratos.md](../../product/modulo-proveedores-contratos.md).
- Separación estricta M16 vs M8 cartera residente.
- Ex‑«M24 proveedores» renumerado a **M16** (G0-1).

### Crítico (rodada 4)

- **Riesgos:** OC alta sin acta consejo; doble pago en export manual; monoproveedor ascensor sin alerta.
- **Evidencia:** umbrales COP no calibrados; pagos salientes fuera MVP.
- **Decisión:** M16 no comparte ID con M24 WhatsApp transaccional (main).

### Decisión COO

1. Estado `Requiere acta consejo` con adjunto manual.
2. `contract_id` recomendado sobre umbral 1.
3. Alerta contrato único por categoría crítica.
4. Widget proveedores en DB-A/DB-B usa M16 exclusivamente.

---

## Rodada 5 — Runbooks G-OPS (portería, MQTT incidentes operativos)

### Propuesta COO

G-OPS-01..04 en [departamento-administrativo-operaciones.md](../../product/departamento-administrativo-operaciones.md). MQTT producción = **M26** (CTO); COO opera impacto servicio vía OT. Escalado seguridad = **OPS-WF01** / CSO, no M21 Wompi.

### Crítico (rodada 5)

- **Riesgos:** runbook no entrenado inútil en apagón; sync offline duplica visitantes; escalar todo MQTT a CSO satura equipo.
- **Evidencia:** sin tabletop administradora; offline PWA no cerrada en blueprint.
- **Decisión:** plantilla contingencia en **M17** biblioteca, no ID M18 obsoleto.

### Decisión COO

1. Plantilla M17 «Contingencia portería» en onboarding DB-B.
2. Requisito doc `client_event_id` idempotencia (E1) hacia CTO.
3. Solo `service_impact` escala CSO automático.
4. Cierre turno: warning si checklist incompleto; supervisor fuerza con motivo.

---

## Rodada 6 — Síntesis + correcciones wave C

### Síntesis COO

1. **M4/M6/M7** en `docs/product/` alineados a catálogo main con links en tabla M1–M14.
2. **M15/M16/M17** sustituyen colisión errónea con M21–M26 y ex‑M23/M24 ops.
3. Wireframes **OPS-WF01–06** en `wireframes-texto-ops-wf.md` (retirado `wireframes-texto-m21-m26-operacion.md`).
4. **G-OPS** + debate en `docs/programa/debates/debate-coo.md` (nombre flat canónico).
5. Sin `apps/` — gate 4 bloqueado.

### Crítico (rodada 6)

- **Riesgos:** «paper complete» sin piloto; M11 OT sigue Parcial en matriz.
- **Evidencia:** CEO debe merge `gestiaph-coo` → main; Crítico humano wave C pendiente.
- **Decisión:** priorizar E1 ext. **M4** antes que M7 en implementación futura.

### Decisión COO

Orden MVP ops doc: M3 → M4 → M6 → M7 → M11+M15 → M16; M17 paralelo DB-B.

### Archivos tocados (wave C sync)

| Path | Acción |
| --- | --- |
| `docs/programa/debates/debate-coo.md` | Actualizado M15–M17, Crítico 3 bullets, G0-1 |
| `docs/programa/catalogo-modulos.md` | Sync main M1–M31 + M15–M17 + links M4/M6/M7 |
| `docs/product/modulo-paqueteria.md` | `source_of_truth: main` |
| `docs/product/modulo-comunicaciones.md` | `source_of_truth: main` |
| `docs/product/modulo-reservas.md` | `source_of_truth: main` |
| `docs/product/modulo-patrimonio-activos.md` | M15 |
| `docs/product/modulo-proveedores-contratos.md` | M16 |
| `docs/product/modulo-operacion-multi-sede.md` | M17 |
| `docs/programa/wireframes-texto-ops-wf.md` | Creado OPS-WF |
| `docs/programa/wireframes-texto-m21-m26-operacion.md` | Eliminado (colisión IDs) |
| `docs/programa/matriz-completude-documentacao.md` | Renumeración + M4–M7 main |
| `docs/product/departamento-administrativo-operaciones.md` | OPS-WF + M15–M17 |
| `docs/product/modelo-departamentos-perfil-cliente.md` | M15–M17 |
| `docs/programa/modelo-clientes-dashboards-integrados.md` | Nota M21–M26 integración |

### Pendientes

- CSO: `debate-cso.md` + OPS-WF01 spec.
- CEO: merge catálogo único main.