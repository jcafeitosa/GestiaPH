---
title: Debate CSO — seguridad física, acceso y IoT
status: accepted
locale: pt-BR
rounds: 6
module_focus: M3,M12,M21
---

# Debate CSO (6 rodadas)

Detalle es-CO (6 rodadas propuesta → Crítico → decisión): [debate-cso-detalle-es-co.md](debate-cso-detalle-es-co.md) — merge CEO wave C 2026-12-08 (`gestiaph-cso-w3`).

Base competitiva: **Conjunto Cerrado** (HW acceso), **Homyco** (botón pánico), **Vecindapp/Portea** (citofonía), **SIPHO** (5 apps vigilante).

## R1 — Perímetro seguridad vs portería M3

**CSO propõe:** M21 incidentes/rondas; M3 visitas — CSO owns M21+M12; COO owns fluxo visitante (debate-coo).

**Crítico:** (1) Duplicação Edifia «portería+seguridad». (2) RLS vigilante só seu turno. (3) OK separação.

**Decisão:** Matriz RACI em [modulo-seguridad-conjunto](../../product/modulo-seguridad-conjunto.md) §RACI — CEO 2026-12-08.

## R2 — Cinco OEM (D3 moat)

**CSO propõe:** Paridad adapters ZKTeco, Hikvision, Dahua, HID, Suprema — **único** player CO com lista explícita em marketing.

**Crítico:** (1) G-HW-OEM acta lab vazia = NO-GO GA. (2) ADR-004 proposed. (3) Não prometer Dahua dia 1.

**Decisão:** Capa B = 1 OEM cert; demais roadmap ADR-004. Matriz certificado vs best effort + checklist **G-HW-1…7** en [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md).

## R3 — MQTT e ACL

**CSO propõe:** Topic `coproperty/{id}/access/#`; comando apertura auditado M34.

**Crítico:** (1) MQTT sem G-TENANT CI. (2) Replay attack — mTLS decisão D5 Judge. (3) OK evento audit.

**Decisão:** Alinhado ADR-004; sem código.

## R4 — Botón pánico (C-048)

**CSO propõe:** Pánico em PWA Campo + push consejo/admin; competidor Homyco.

**Crítico:** (1) Falso positivo — protocolo M21. (2) Ligação 123 opcional disclaimer Legal. (3) U27 coberto.

**Decisão:** Incluir fluxo M21 §emergencias; não substituir serviços públicos.

## R5 — CCTV referencial

**CSO propõe:** Sem streaming vídeo full V1 — só deep-link NVR/Hikvision como **Propiedata** não faz HW.

**Crítico:** (1) Expectativa mercado citofonía M15. (2) 1581 imagem. (3) Scope honesto.

**Decisão:** M21 CCTV = bookmark + incidente manual; citofonía = M15 debate separado.

## R6 — Síntesis CSO

Gates: **G-HW-OEM**, **G-DPA-BIO** (imagen portería/pánico). Status `accepted` (CEO 2026-12-08).

---

---
title: Debate — CSO (M21 seguridad física, M12 IoT)
status: draft
locale_debate: es-CO
role: cso
wave: C
last_updated: 2026-12-07
run_id: run_977cafea0571
references:
  - docs/programa/ceo-orquestracao.md
  - docs/product/modulo-seguridad-conjunto.md
  - docs/product/modulo-control-acceso-hardware.md
  - docs/engineering/integracion-hardware-acceso.md
  - docs/architecture/adr/ADR-004-access-oem-adapters.md
  - docs/programa/acta-lab-h1-hardware.md
  - docs/programa/debates/debate-critic.md
  - docs/programa/debates/debate-legal.md
---

# Debate CSO — GestiaPH (**M21** + **M12**)

> **Mandato wave C (CEO):** solo `docs/`; foco **M21** operación seguridad física y **M12** IoT/MQTT. **No** reescribir **ADR-001** (MQTT multi-tenant = CTO).

**Rol CSO:** incidentes, pánico, rondas, CCTV referencia, correlación alarmas/acceso, threat model **tenant** en producto (sin duplicar ADR-001).

**M21 (namespace operación):** módulo canónico CSO — escalado e investigación de seguridad; handoff desde portería COO (**OPS-WF01**, bitácora **M3**). Ruta producto: `/admin/seguridad/*` (spec COO: `wireframes-texto-ops-wf.md`, worktree `gestiaph-coo`).

**Colisión IDs (G0-1 wave C):** en catálogo **integraciones** main, M21–M26 = Wompi/MQTT/etc. Este debate usa **M21 = seguridad OPS** y **INT-M25 / INT-M26** cuando habla de edge/MQTT ACL hasta acta CEO de renumeración.

**Formato:** propuesta CSO → **Crítico** (3 bullets) → decisión.

---

## Rodada 1 — Incidentes, pánico y escalamiento a autoridades (CO)

### CSO propone

- **M21** — taxonomía `security_incident`: `intrusion`, `domestic`, `medical`, `fire`, `panic_button`, `equipment_failure`, `other`; severidad `low` | `medium` | `high` | `critical`.
- Botón pánico PWA Campo → incidente `critical`; confirmación UI; bitácora quién disparó (`staff_id`).
- Escalamiento **123 / CAI / bomberos**: solo **registro manual** + minuta exportable; GestiaPH no despacha autoridades.
- Prefill desde handoff COO (**OPS-WF01**): hora y puerta desde bitácora portería **M3** / formulario `/admin/seguridad/escalar`.
- Eventos **M12** (puerta forzada, alarma) sugieren «Abrir incidente M21».

### Crítico

1. Pánico sin capacitación genera fatiga y falsos positivos que saturan junta y filtran datos en push.
2. Copy «conectamos con la Policía» traslada responsabilidad penal/civil al SaaS ante demora del 123.
3. Tipos `domestic`/`medical` sin minimización de datos (menores, salud) chocan con Ley 1581.

### Decisión

| Ítem | Elección |
| --- | --- |
| M21 pánico | Confirmación + roles `supervisor_seguridad`, `admin_ph` |
| Autoridades | Checklist bitácora; copy: *«El conjunto gestiona el despacho externo»* |
| M12 → M21 | Sugerencia automática opcional por regla conjunto |
| Gates | **G-OPS**, **G-LEGAL-MKT** |

---

## Rodada 2 — Rondas y bitácora: PWA Campo vs web **M21**

### CSO propone

- **PWA Campo (P-CAM):** rol `vigilancia` — rondas con checklist; rol `porteria` — bitácora **M3** (COO); PIN al cambiar shell.
- **Web M21:** `/admin/seguridad` — rutas, KPI rondas, cola incidentes, salud **M12**; wireframe escalado `/admin/seguridad/escalar`.
- Bitácora operativa COO (**M3**) alimenta **OPS-WF01** → cola **M21**; stream seguridad con filtros `high/critical`.
- Offline checkpoints en PWA (cola idempotente) — alineado CTO; sin tocar ADR-001.

### Crítico

1. Un solo vigilante en conjuntos pequeños rompe separación COO/CSO si los permisos no son compuestos explícitos.
2. Geovalla/GPS en ronda sin política CHRO es riesgo laboral y de privacidad del colaborador.
3. Mezclar paquetes y pánico en la misma lista sin pin visual oculta emergencias.

### Decisión

| Ítem | Elección |
| --- | --- |
| P-CAM | Shells `porteria` / `vigilancia` / `supervisor_seguridad` |
| M21 web | Supervisor configura; COO no investiga incidentes |
| Handoff | Desde bitácora COO → **M21** prefill (wireframe COO) |
| Rondas QR | E2 tras **M12** piloto |

---

## Rodada 3 — **M12** y cinco OEM: certificado vs best effort

### CSO propone

- **M12** ingesta eventos acceso/alarma vía adaptadores [ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md); topología **INT-M25** edge + **INT-M26** ACL (cto); CSO **no** edita ADR-001.
- **Certificado H1:** ZKTeco + Hikvision — acta lab + KPI evento → UI &lt; 5 s.
- **Best effort:** Dahua H2, Suprema H3, HID H4 — sin SLA comercial; sin «5 OEM listos» en landing.
- Escritura (visitante QR, apertura remota) solo OEM certificado tras **G-HW-OEM**.

### Crítico

1. «Certificado» sin acta lab física es paridad ficticia frente a competidores single-OEM.
2. Cinco SDKs en paralelo disuelve soporte L1; el cliente espera un solo responsable.
3. Apertura remota fallida en incidente `critical` atribuye culpa al SaaS si el OEM era best effort.

### Decisión

| Ítem | Elección |
| --- | --- |
| M12 GA lectura | Tras 1 OEM ref en campo |
| Matriz OEM | [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) |
| MQTT ACL | CTO / ADR-001 + ADR-004; CSO solo requisitos M21/M12 |
| Gate | **G-HW-OEM** |

---

## Rodada 4 — Biometría, Habeas Data y retención CCTV (**M21**)

### CSO propone

- Biometría **off** por defecto (**G-DPA-BIO**); activación M12/OEM con checklist [debate-legal](debate-legal.md) R2.
- Visitantes: documento + nombre; foto TTL configurable; templates biométricos **on-device**, no en PostgreSQL GestiaPH.
- **M21 CCTV:** referencia (bookmark RTSP/VMS on-prem); log de reproducción; sin almacenamiento continuo en nube GestiaPH.
- Retención metadatos incidente default 60 días (subir solo con asesoría).

### Crítico

1. Bookmark CCTV sin auditoría de quién vio qué habilita abuso interno en portería.
2. TTL corto en fotos visitante destruye evidencia post-delito sin política conjunto clara.
3. Facial Hikvision en **M12** sin DPIA expone narrativa SIC contra administrador y GestiaPH.

### Decisión

| Ítem | Elección |
| --- | --- |
| M21 evidencia | Paquete export hash + disclaimer no cadena judicial |
| CCTV | Metadatos + URL time-limited |
| Gates | **G-DPA-BIO**; sin gate nuevo |

---

## Rodada 5 — CSO (**M21**) vs COO (portería **M3** / wireframes ops)

### CSO propone

| | **COO** | **CSO (M21)** |
| --- | --- | --- |
| Scope | M3, M4, M7, M11 — visitantes, paquetes, reservas, OT | Incidentes, rondas, escalamiento, **M12** |
| Superficie | PWA bitácora **M3** (portería) | PWA vigilancia + web `/admin/seguridad` |
| Handoff | Botón «Escalar seguridad» → cola **M21** | Toma incidente; cierra con minuta |
| KPIs | Ingresos, paquetes pendientes | KPI-S1 rondas, KPI-S2 MTTA pánico |

- PQRS tema seguridad → cola **M21**, no portería por defecto.

### Crítico

1. Conjuntos &lt; 80 unidades colapsan roles; UI debe permitir RBAC compuesto sin dos apps.
2. Apertura remota **M12** sin motivo en bitácora COO deja hueco forense.
3. Dashboard M14 mezcla KPI portería y seguridad si no hay widgets separados.

### Decisión

| Ítem | Elección |
| --- | --- |
| Frontera | COO no cierra incidentes **M21** |
| Timeline | Etiquetas `ops` vs `security` en stream compartido |
| Doc | [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) = spec **M21** |

---

## Rodada 6 — Síntesis y correcciones (**M21**, **M12**)

### CSO propone

1. **M21** cerrado en producto: escalado, incidentes, rondas, CCTV ref, KPIs.
2. **M12** acoplado a **M21** y portería con matriz OEM y **G-HW-OEM**.
3. Namespaces **INT-*** para MQTT/edge hasta acta CEO G0-1.
4. ADR-001 intacto; postura tenant vía **G-TENANT** + requisitos ACL citados en ADR-004.

### Crítico

1. Entregar pánico **M21** en E1 sin **G-OPS** runbook es GO documental frágil.
2. Colisión M21–M26 persiste en main hasta CEO renumerar — riesgo de implementación prematura.
3. Falta `debate-critic.md` en este worktree para trazabilidad red team (merge wave C).

### Decisión

| Ítem | Elección |
| --- | --- |
| Épica | **GO** doc M21 E1; **NO-GO** GA **M12** escritura sin G-HW-OEM |
| ADR-001 | Sin cambios CSO |
| Merge | `debate-cso.md` canónico flat en `programa/debates/` |

### Correcciones aplicadas (`docs/`)

| Archivo | Cambio wave C |
| --- | --- |
| [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) | ID **M21**, KPIs, P-CAM, integración **M12**, INT-M25/M26 |
| [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) | Matriz OEM + G-HW-OEM; ACL vía ADR-004 (no ADR-001) |
| [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) | Puente **M12** ↔ **M21** |

### Threat model tenant (doc CSO — sin ADR-001)

```mermaid
flowchart LR
  subgraph tenant [coproperty_id]
    M21UI[M21 web + PWA]
    M12E[M12 devices]
    EDGE[INT-M25 edge]
  end
  API[API GestiaPH]
  MQ[INT-M26 MQTT]
  M21UI --> API
  API --> MQ
  M12E --> EDGE --> MQ
```

- **G-TENANT:** RLS incidentes y visitantes.
- **M12:** apertura remota con motivo + rate limit.
- **Degradado:** runbook G-OPS si MQTT cae.

---

## Referencias

- [Debate Crítico transversal](debate-critic.md) — merge worktree `gestiaph-critic-wave-c`
- [Acta lab H1](../acta-lab-h1-hardware.md)
- [CEO orquestração](ceo-orquestracao.md) — mandato doc-only wave C; merge `gestiaph-critic-wave-c` para `debate-critic.md`
- Wireframes **OPS-WF01** — worktree COO (`wireframes-texto-ops-wf.md`)

---

---
title: Debate — CSO (M21 seguridad física, M12 IoT)
status: draft
locale_debate: es-CO
role: cso
wave: C
last_updated: 2026-12-08
run_id: run_977cafea0571
references:
  - docs/product/modulo-seguridad-conjunto.md
  - docs/product/modulo-control-acceso-hardware.md
  - docs/engineering/integracion-hardware-acceso.md
  - docs/architecture/adr/ADR-004-access-oem-adapters.md
  - docs/programa/acta-lab-h1-hardware.md
  - docs/programa/debates/debate-critic.md
  - docs/programa/debates/debate-legal.md
---

# Debate CSO — GestiaPH (**M21** + **M12**)

> **Mandato wave C (CEO):** solo `docs/`; foco **M21** operación seguridad física y **M12** IoT/MQTT. **No** reescribir **ADR-001** (MQTT multi-tenant = CTO).

**Rol CSO:** incidentes, pánico, rondas, CCTV referencia, correlación alarmas/acceso, threat model **tenant** en producto (sin duplicar ADR-001).

**M21 (namespace operación):** módulo canónico CSO — escalado e investigación de seguridad; handoff desde bitácora COO (**wireframe ops M22**, catálogo **M3**). Ruta producto: `/admin/seguridad/*` (ver merge `wireframes-texto-m21-m26-operacion.md` en worktree COO).

**Colisión IDs (G0-1 wave C):** en catálogo **integraciones** main, M21–M26 = Wompi/MQTT/etc. Este debate usa **M21 = seguridad OPS** y **INT-M25 / INT-M26** cuando habla de edge/MQTT ACL hasta acta CEO de renumeración.

**Formato:** propuesta CSO → **Crítico** (3 bullets) → decisión.

---

## Rodada 1 — Incidentes, pánico y escalamiento a autoridades (CO)

### CSO propone

- **M21** — taxonomía `security_incident`: `intrusion`, `domestic`, `medical`, `fire`, `panic_button`, `equipment_failure`, `other`; severidad `low` | `medium` | `high` | `critical`.
- Botón pánico PWA Campo → incidente `critical`; confirmación UI; bitácora quién disparó (`staff_id`).
- Escalamiento **123 / CAI / bomberos**: solo **registro manual** + minuta exportable; GestiaPH no despacha autoridades.
- Prefill desde handoff COO (wireframe **M21**): hora y puerta desde bitácora **M22** ops / **M3**.
- Eventos **M12** (puerta forzada, alarma) sugieren «Abrir incidente M21».

### Crítico

1. Pánico sin capacitación genera fatiga y falsos positivos que saturan junta y filtran datos en push.
2. Copy «conectamos con la Policía» traslada responsabilidad penal/civil al SaaS ante demora del 123.
3. Tipos `domestic`/`medical` sin minimización de datos (menores, salud) chocan con Ley 1581.

### Decisión

| Ítem | Elección |
| --- | --- |
| M21 pánico | Confirmación + roles `supervisor_seguridad`, `admin_ph` |
| Autoridades | Checklist bitácora; copy: *«El conjunto gestiona el despacho externo»* |
| M12 → M21 | Sugerencia automática opcional por regla conjunto |
| Gates | **G-OPS**, **G-LEGAL-MKT** |

---

## Rodada 2 — Rondas y bitácora: PWA Campo vs web **M21**

### CSO propone

- **PWA Campo (P-CAM):** rol `vigilancia` — rondas con checklist; rol `porteria` — bitácora **M3** (COO); PIN al cambiar shell.
- **Web M21:** `/admin/seguridad` — rutas, KPI rondas, cola incidentes, salud **M12**; wireframe escalado `/admin/seguridad/escalar`.
- Bitácora operativa COO (**M22** ops) alimenta handoff **M21**; stream seguridad con filtros `high/critical`.
- Offline checkpoints en PWA (cola idempotente) — alineado CTO; sin tocar ADR-001.

### Crítico

1. Un solo vigilante en conjuntos pequeños rompe separación COO/CSO si los permisos no son compuestos explícitos.
2. Geovalla/GPS en ronda sin política CHRO es riesgo laboral y de privacidad del colaborador.
3. Mezclar paquetes y pánico en la misma lista sin pin visual oculta emergencias.

### Decisión

| Ítem | Elección |
| --- | --- |
| P-CAM | Shells `porteria` / `vigilancia` / `supervisor_seguridad` |
| M21 web | Supervisor configura; COO no investiga incidentes |
| Handoff | Desde bitácora COO → **M21** prefill (wireframe COO) |
| Rondas QR | E2 tras **M12** piloto |

---

## Rodada 3 — **M12** y cinco OEM: certificado vs best effort

### CSO propone

- **M12** ingesta eventos acceso/alarma vía adaptadores [ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md); topología **INT-M25** edge + **INT-M26** ACL (cto); CSO **no** edita ADR-001.
- **Certificado H1:** ZKTeco + Hikvision — acta lab + KPI evento → UI &lt; 5 s.
- **Best effort:** Dahua H2, Suprema H3, HID H4 — sin SLA comercial; sin «5 OEM listos» en landing.
- Escritura (visitante QR, apertura remota) solo OEM certificado tras **G-HW-OEM**.

### Crítico

1. «Certificado» sin acta lab física es paridad ficticia frente a competidores single-OEM.
2. Cinco SDKs en paralelo disuelve soporte L1; el cliente espera un solo responsable.
3. Apertura remota fallida en incidente `critical` atribuye culpa al SaaS si el OEM era best effort.

### Decisión

| Ítem | Elección |
| --- | --- |
| M12 GA lectura | Tras 1 OEM ref en campo |
| Matriz OEM | [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) |
| MQTT ACL | CTO / ADR-001 + ADR-004; CSO solo requisitos M21/M12 |
| Gate | **G-HW-OEM** |

---

## Rodada 4 — Biometría, Habeas Data y retención CCTV (**M21**)

### CSO propone

- Biometría **off** por defecto (**G-DPA-BIO**); activación M12/OEM con checklist [debate-legal](debate-legal.md) R2.
- Visitantes: documento + nombre; foto TTL configurable; templates biométricos **on-device**, no en PostgreSQL GestiaPH.
- **M21 CCTV:** referencia (bookmark RTSP/VMS on-prem); log de reproducción; sin almacenamiento continuo en nube GestiaPH.
- Retención metadatos incidente default 60 días (subir solo con asesoría).

### Crítico

1. Bookmark CCTV sin auditoría de quién vio qué habilita abuso interno en portería.
2. TTL corto en fotos visitante destruye evidencia post-delito sin política conjunto clara.
3. Facial Hikvision en **M12** sin DPIA expone narrativa SIC contra administrador y GestiaPH.

### Decisión

| Ítem | Elección |
| --- | --- |
| M21 evidencia | Paquete export hash + disclaimer no cadena judicial |
| CCTV | Metadatos + URL time-limited |
| Gates | **G-DPA-BIO**; sin gate nuevo |

---

## Rodada 5 — CSO (**M21**) vs COO (portería **M3** / wireframes ops)

### CSO propone

| | **COO** | **CSO (M21)** |
| --- | --- | --- |
| Scope | M3, M4, M7, M11 — visitantes, paquetes, reservas, OT | Incidentes, rondas, escalamiento, **M12** |
| Superficie | PWA bitácora **M22** ops | PWA vigilancia + web `/admin/seguridad` |
| Handoff | Botón «Escalar seguridad» → cola **M21** | Toma incidente; cierra con minuta |
| KPIs | Ingresos, paquetes pendientes | KPI-S1 rondas, KPI-S2 MTTA pánico |

- PQRS tema seguridad → cola **M21**, no portería por defecto.

### Crítico

1. Conjuntos &lt; 80 unidades colapsan roles; UI debe permitir RBAC compuesto sin dos apps.
2. Apertura remota **M12** sin motivo en bitácora COO deja hueco forense.
3. Dashboard M14 mezcla KPI portería y seguridad si no hay widgets separados.

### Decisión

| Ítem | Elección |
| --- | --- |
| Frontera | COO no cierra incidentes **M21** |
| Timeline | Etiquetas `ops` vs `security` en stream compartido |
| Doc | [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) = spec **M21** |

---

## Rodada 6 — Síntesis y correcciones (**M21**, **M12**)

### CSO propone

1. **M21** cerrado en producto: escalado, incidentes, rondas, CCTV ref, KPIs.
2. **M12** acoplado a **M21** y portería con matriz OEM y **G-HW-OEM**.
3. Namespaces **INT-*** para MQTT/edge hasta acta CEO G0-1.
4. ADR-001 intacto; postura tenant vía **G-TENANT** + requisitos ACL citados en ADR-004.

### Crítico

1. Entregar pánico **M21** en E1 sin **G-OPS** runbook es GO documental frágil.
2. Colisión M21–M26 persiste en main hasta CEO renumerar — riesgo de implementación prematura.
3. Falta `debate-critic.md` en este worktree para trazabilidad red team (merge wave C).

### Decisión

| Ítem | Elección |
| --- | --- |
| Épica | **GO** doc M21 E1; **NO-GO** GA **M12** escritura sin G-HW-OEM |
| ADR-001 | Sin cambios CSO |
| Merge | `debate-cso.md` canónico flat en `programa/debates/` |

### Correcciones aplicadas (`docs/`)

| Archivo | Cambio wave C |
| --- | --- |
| [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) | ID **M21**, KPIs, P-CAM, integración **M12**, INT-M25/M26 |
| [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) | Matriz OEM + G-HW-OEM; ACL vía ADR-004 (no ADR-001) |
| [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) | Puente **M12** ↔ **M21** |

### Threat model tenant (doc CSO — sin ADR-001)

```mermaid
flowchart LR
  subgraph tenant [coproperty_id]
    M21UI[M21 web + PWA]
    M12E[M12 devices]
    EDGE[INT-M25 edge]
  end
  API[API GestiaPH]
  MQ[INT-M26 MQTT]
  M21UI --> API
  API --> MQ
  M12E --> EDGE --> MQ
```

- **G-TENANT:** RLS incidentes y visitantes.
- **M12:** apertura remota con motivo + rate limit.
- **Degradado:** runbook G-OPS si MQTT cae.

---

## Referencias

- [Debate Crítico transversal](debate-critic.md) — merge worktree `gestiaph-critic-wave-c`
- [Acta lab H1](../acta-lab-h1-hardware.md)
- Wireframes ops M21–M26 — worktree COO (handoff **M21**)