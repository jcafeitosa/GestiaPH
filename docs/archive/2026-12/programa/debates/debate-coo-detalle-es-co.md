---
title: Debate COO — Operación conjunto y administradora (detalle es-CO)
status: accepted
locale_debate: es-CO
hub_pt_br: docs/programa/debates/debate-coo.md
role: coo
rodadas: 6
last_updated: 2026-12-08
wave: C
references:
  - docs/programa/modelo-clientes-dashboards-integrados.md
  - docs/product/modelo-departamentos-perfil-cliente.md
  - docs/product/departamento-administrativo-operaciones.md
  - docs/product/modulo-paqueteria-correspondencia.md
  - docs/product/modulo-comunicaciones-conjunto.md
  - docs/product/modulo-reservas-zonas-comunes.md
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

**Módulos:** M3, M4, M6, M7, M11, **M23** (patrimonio), **M24** (proveedores), **portfolio ops** (ext. M14 — ver G0-1). **M21–M26** en catálogo = áreas conjunto (seguridad, jurídico, patrimonio, proveedores, convivencia, seguros) — wireframes ops usan prefijo **OPS-WF** ([catálogo](../catalogo-modulos.md)).

**G0-1 (CEO merge wave C):** IDs canónicos **main** — **M23** patrimonio · **M24** proveedores · **M15–M18** reservados (citofonía, documentos, encuestas, mudanzas). **Portfolio multi-sede** = extensión **M14** ([modulo-operacion-multi-sede.md](../../../../product/modulo-operacion-multi-sede.md)), no sustituye M17 encuestas. **Colisión resuelta:** wireframes ops = **OPS-WF01–06**; **M21** en catálogo = Seguridad (no Wompi); integraciones Wompi/DIAN/WhatsApp/edge/MQTT = namespace **INT-\*** en [blueprint](../../../../architecture/blueprint-desenvolvimento.md).

**Handoff CSO:** cola incidentes seguridad vía **OPS-WF01** (spec M21 Seguridad en `debate-cso`).

```mermaid
flowchart TB
  subgraph sede [Sede DB-A]
    M3[M3 Portería]
    M4[M4 Paquetería]
    M7[M7 Reservas]
  end
  subgraph empresa [Administradora DB-B]
    P14[M14 Portfolio ops]
    M14[M14 Dashboards SLA]
  end
  P14 --> sede
  M11[M11 OT] --> M23[M23 Activos]
  M11 --> M24[M24 Proveedores]
```

Formato: **Propuesta COO** → **Crítico (3 bullets)** → **Decisión COO**.

---

## Rodada 1 — SLA operación conjunto vs administradora multi-sede (DB-A → DB-B)

### Propuesta COO

| Tema | Tesis |
| --- | --- |
| Perfiles | **DB-A** = una `coproperty_id`; **DB-B** = portfolio con `ops_coordinator` (DPT-07). |
| SLA | Métricas por sede (visitante < 3 min, paquete 48 h, OT emergencia asignación < 2 h) + ranking DB-B sin mezclar bitácoras. |
| Plantillas | Portfolio ops (M14 ext.) empuja checklists y reglas M7; excepciones locales documentadas. |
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
| **M4** | [modulo-paqueteria-correspondencia.md](../../../../product/modulo-paqueteria-correspondencia.md) — estados, SLA 48 h, eventos `Parcel*`. |
| **M6** | [modulo-comunicaciones-conjunto.md](../../../../product/modulo-comunicaciones-conjunto.md) — audiencias, urgentes, plantillas DB-B. |
| **M7** | [modulo-reservas-zonas-comunes.md](../../../../product/modulo-reservas-zonas-comunes.md) — conflicto atómico, `max_occupancy`, blackout. |
| **M3** | Bitácora **OPS-WF02** acoplada a reservas del día. |

### Crítico (rodada 2)

- **Riesgos:** WhatsApp paquetes (M24 integración) sin opt-in; OTP fricciona adultos mayores; auto-aprobación reservas ignora aforo físico.
- **Evidencia:** sin UX research portería CO; sin API courier — ventas no debe prometer tracking externo.
- **Decisión:** separar notificaciones M4 (push/in-app) de canal transaccional **INT-WhatsApp** hasta gate G-OPS integración.

### Decisión COO

1. M4/M6/M7 `source_of_truth: main` en `docs/product/` (merge wave C).
2. M4 entrega: OTP o firma configurable; WhatsApp vía integración transaccional cuando exista.
3. M7: `max_occupancy` + reserva en nombre de residente con auditoría.
4. Orden épica doc: M4 → M6 → M7 tras M3 en E1.

---

## Rodada 3 — Mantenimiento M11 ↔ patrimonio M23 — activos y OT

### Propuesta COO

- **M23** inventario activos; OT M11 referencia `asset_id` en correctivos.
- Preventivo por plan; orígenes PQRS, MQTT (M26 prod), inspección.
- **OPS-WF05** ficha unificada.

### Crítico (rodada 3)

- **Riesgos:** inventario vacío → OT huérfanas; depreciación NIIF mezclada invade M13; tormenta OT por eventos MQTT.
- **Evidencia:** categorías activo no validadas en campo; OEM ascensor fuera horizonte E2 documentado.
- **Decisión:** mantener **M23** patrimonio en catálogo main (G0-1 CEO); worker corrige borrador M15→M23.

### Decisión COO

1. **M23** canónico; `asset_id` nullable en OT con reporte mensual huecos.
2. Sin depreciación automática en M23 (NIIF solo M13).
3. MQTT → OT con debounce 15 min (G-OPS-02).
4. Baja activo: `admin_ph` + `board_acknowledged` opcional.

---

## Rodada 4 — Proveedores M24 y compras — aprobaciones y cartera

### Propuesta COO

- **M24** proveedor, contrato, OC, umbrales COP — [modulo-proveedores-contratos.md](../../../../product/modulo-proveedores-contratos.md).
- Separación estricta M24 vs M8 cartera residente.

### Crítico (rodada 4)

- **Riesgos:** OC alta sin acta consejo; doble pago en export manual; monoproveedor ascensor sin alerta.
- **Evidencia:** umbrales COP no calibrados; pagos salientes fuera MVP.
- **Decisión:** M24 (proveedores) ≠ M16 (documentos conjunto) en catálogo main.

### Decisión COO

1. Estado `Requiere acta consejo` con adjunto manual.
2. `contract_id` recomendado sobre umbral 1.
3. Alerta contrato único por categoría crítica.
4. Widget proveedores en DB-A/DB-B usa M24 exclusivamente.

---

## Rodada 5 — Runbooks G-OPS (portería, MQTT incidentes operativos)

### Propuesta COO

G-OPS-01..04 en [departamento-administrativo-operaciones.md](../../../../product/departamento-administrativo-operaciones.md). MQTT producción = **INT-M26** / M12 (CTO); COO opera impacto servicio vía OT. Escalado seguridad = **OPS-WF01** / CSO (M21).

### Crítico (rodada 5)

- **Riesgos:** runbook no entrenado inútil en apagón; sync offline duplica visitantes; escalar todo MQTT a CSO satura equipo.
- **Evidencia:** sin tabletop administradora; offline PWA no cerrada en blueprint.
- **Decisión:** plantilla contingencia en biblioteca **portfolio ops (M14 ext.)**.

### Decisión COO

1. Plantilla «Contingencia portería» en onboarding DB-B (portfolio ops).
2. Requisito doc `client_event_id` idempotencia (E1) hacia CTO.
3. Solo `service_impact` escala CSO automático.
4. Cierre turno: warning si checklist incompleto; supervisor fuerza con motivo.

---

## Rodada 6 — Síntesis + correcciones wave C

### Síntesis COO

1. **M4/M6/M7** en `docs/product/` alineados a catálogo main con links en tabla M1–M14.
2. **OPS-WF01–06** sustituyen wireframes ops que colisionaban con integraciones **INT-\*** / M21 seguridad.
3. Wireframes **OPS-WF01–06** en `wireframes-texto-ops-wf.md` (retirado `wireframes-texto-m21-m26-operacion.md`).
4. **G-OPS** + debate en `docs/programa/debates/debate-coo.md` (nombre flat canónico).
5. Sin `apps/` — gate 4 bloqueado.

### Crítico (rodada 6)

- **Riesgos:** «paper complete» sin piloto de portería; confundir **M24 proveedores** con **M16 documentos** en ventas.
- **Evidencia:** SLA 48 h paquetería y 2 h OT emergencia sin datos de campo CO; gate código CEO ítem 4 sigue bloqueado.
- **Decisión:** priorizar E1 ext. **M4** antes que M7 en implementación futura; Crítico humano valida wave C en `debate-critic.md`.

### Decisión COO

Orden MVP ops doc: M3 → M4 → M6 → M7 → M11+M23 → M24; portfolio ops (M14 ext.) paralelo DB-B.

### Archivos tocados (wave C sync + worktree `gestiaph-coo-w3`, `run_977cafea0571`)

| Path | Acción |
| --- | --- |
| `docs/programa/debates/debate-coo.md` | 6 rodadas COO→Crítico→Decisión; alias M23/M24/M18; G0-1 |
| `docs/programa/catalogo-modulos.md` | G0-1: M23/M24 canónicos; links M4/M6/M7 |
| `docs/programa/debates/debate-critic.md` | Formato Crítico de referencia |
| `docs/programa/ceo-orquestracao.md` | Gate 4 bloqueado (solo doc) |
| `docs/product/modulo-paqueteria-correspondencia.md` | SLA 48 h, estados, eventos Parcel* |
| `docs/product/modulo-comunicaciones-conjunto.md` | Audiencias, urgentes, plantillas DB-B |
| `docs/product/modulo-reservas-zonas-comunes.md` | `max_occupancy`, reserva en nombre, conflictos |
| `docs/product/modulo-personal-colaboradores.md` | **M11** OT + eventos dominio |
| `docs/product/modulo-patrimonio-activos.md` | M23 + OT cross-link |
| `docs/product/modulo-proveedores-contratos.md` | M24 + umbrales OC |
| `docs/product/modulo-operacion-multi-sede.md` | Portfolio ops (M14 ext.) |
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