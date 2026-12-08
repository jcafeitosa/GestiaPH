---
title: Red team — wave C (COO, CSO, CHRO, CCO, CCS)
status: accepted
owner: Crítico + CEO
locale: pt-BR
---

# Rodada 0 — gaps transversais (CEO pre-scan)

Enquanto workers wave C produzem debates, registro inicial para o Crítico consolidar.

| Área | Risco | Evidência | Decisão / owner |
| --- | --- | --- | --- |
| COO | M4/M6/M7 estavam Parcial | **Merged CEO 2026-12-09** — debate-coo-detalle + OPS-WF + G0-1 | Piloto campo SLAs; CSO OPS-WF01 |
| CSO | Biometría + CCTV vs Habeas | Dictamen legal externo pendiente | CSO alinea disclaimers con Legal |
| CHRO | GPS/check-in staff | Política consentimiento | CHRO + Legal rodada 5 |
| CCO | Ads en app residentes menores | Ley 1581 + reglamento conjunto | CCO + Legal G-ADS |
| CCS | M31 corte Wompi titular | ADR-002 | CCS checklist en playbook |
| Ops | G-OPS runbook ainda thin | Sin NOC piloto | COO rodada 5 |

**Próximo:** ~~Crítico worker expande tras `worker_done` de cada C-level.~~ **Hecho** — [critico-revisao-onda-2-m37-m38.md](critico-revisao-onda-2-m37-m38.md) → [critico-consolidado.md](critico-consolidado.md) + [debate-critic.md](debates/debate-critic.md) rodada 11.

---

---
title: Red team wave C — COO, CSO, CHRO, CCO, CCS
status: draft
locale: es-CO
last_updated: 2026-12-08
owner_role: critic
mandate: CEO — consolidar debates wave C; gates G-OPS, G-MARKETPLACE, G-MIGRATION-ADMIN
references:
  - docs/programa/critico-consolidado.md
  - docs/programa/debates/debate-critic.md
  - gestiaph-cto/docs/programa/catalogo-modulos.md (canónico main, lectura remota)
  - gestiaph-cco/docs/programa/debates/debate-ccs.md (parcial entregado)
---

# Red team wave C — Crítico consolidado

**Alcance:** cinco roles de operación/comercio/cliente (**COO, CSO, CHRO, CCO, CCS**). **No** reescribe [debate-critic.md](debates/debate-critic.md) transversal E0–E6.

**Estado (2026-12-08):** **rodada 0** — gaps desde canónico **main** (worktree `gestiaph-cto`: catálogo M1–M31, blueprint, Judge D1–D5). **Pendiente:** revisar `debate-coo.md`, `debate-cso.md`, `debate-chro.md`, `debate-cco.md`, `debate-ccs.md` en cada `gestiaph-*` tras `worker_done` de wave C.

**Specs workers:** no existen en repo `docs/programa/workers/spec-{coo,cso,chro,cco,ccs}.md` (git); mandato inferido de entregas parciales + catálogo main.

---

## Rodada 0 — Gaps transversales (pre-debate)

### G0-1 — Colisión de IDs M21–M26 (bloqueante doc)

| Fuente | M21 | M22 | M23 | M24 | M25 | M26 |
| --- | --- | --- | --- | --- | --- | --- |
| **Catálogo main / integraciones** (CTO) | Wompi titular | Pasarela checkout | Aliado PT DIAN | WhatsApp tx | Edge acceso | MQTT prod ACL |
| **Wireframes COO** (`gestiaph-coo`) | Handoff CSO seguridad | Bitácora M3 | Paquetería M4 | Reservas M7 | OT + activos | OC proveedores |

**Impacto:** gates **G-PAY**, **G-HW-OEM**, **G-OPS** y runbooks COO referencian el **mismo ID** con significados distintos. Riesgo en RLS, eventos y copy es-CO.

| Severidad | Mitigación propuesta (CEO) |
| --- | --- |
| **Alta** | Renumerar **o** prefijo de namespace (`INT-M21` vs `OPS-WF21`) en catálogo único antes de merge main; prohibir nuevos docs con M21–M26 hasta acta. |

### G0-2 — Colisión **M31** (bloqueante doc)

| Fuente | Significado M31 |
| --- | --- |
| **CCS** (`debate-ccs.md`, `modulo-cambio-administradora.md`) | **Cambio de administradora** (traspaso, tripartito) → gate **G-MIGRATION-ADMIN** |
| **Blueprint main** (`transfer/`, DB-F) | **Transferencias y conciliación** post-Wompi (lotes, excepciones cartera↔banco) |

**Impacto:** un solo `M31` en catálogo no puede alimentar blueprint RLS y módulo producto CCS sin split.

| Severidad | Mitigación propuesta |
| --- | --- |
| **Baja** — *mitigado main 2026-12-08* | **M31** = traspaso administradora; **M32** = rendición/licitación (catálogo main). Pendiente: alinear blueprint `transfer/` conciliación Wompi si queda fuera de M32. |

### G0-3 — Debates wave C incompletos

| Papel | Worktree | `debate-<papel>.md` | Evidencia alternativa |
| --- | --- | --- | --- |
| **COO** | `gestiaph-coo` | **Ausente** | Producto DPT-02/07, `departamento-administrativo-operaciones.md`, wireframes M21–M26 ops |
| **CSO** | `gestiaph-cso` | **Ausente** | Solo scaffold repo |
| **CHRO** | `gestiaph-chro` | **Ausente** | Solo scaffold repo |
| **CCO** | `gestiaph-cco` | **Ausente** | Solo scaffold repo |
| **CCS** | `gestiaph-ccs` | **Presente** (6 rondas) | M31 traspaso, playbook onboarding |

| Severidad | Mitigación |
| --- | --- |
| **Media** | No merge a main hasta 5 ficheros debate + bloque Crítico 3 bullets/rodada. |

### G0-4 — Gates wave C no reflejados en `critico-consolidado.md` (este worktree)

| Gate | Estado actual | Gap |
| --- | --- | --- |
| **G-OPS** | `en progreso` (debate-critic R9) | Falta unión runbooks COO (G-OPS-01..04) + SLA CCS (portería 4h) + ownership único |
| **G-MARKETPLACE** | **No registrado** | M27–M30 en main sin gate; Judge D1 prohíbe agregador v1; riesgo copy «marketplace» |
| **G-MIGRATION-ADMIN** | **No registrado** (solo debate CCS) | Tripartito, corte fiscal, switch `management_company_id` sin fila en tabla gates |

| Severidad | Mitigación |
| --- | --- |
| **Alta** | Sincronizar tabla gates post wave C (sección siguiente); owners: COO+CCS (G-OPS), CCO+CFO+Legal (G-MARKETPLACE), CCS+Legal+CFO+CTO (G-MIGRATION-ADMIN). |

### G0-5 — Scope «soma» vs departamentos nuevos

Posicionamiento U1–U32 + moat D1–D10 ya excede M1–M14; main añade **M15–M31** (marketplace, transfer, integraciones). Sin capa **C** explícita para COO/CSO/CHRO/CCO, ventas puede prometer M27–M30 y Staff 360 en la misma onda que portería.

| Severidad | Mitigación |
| --- | --- |
| **Alta** | Anexar a **G-SCOPE** matriz onda ↔ M15–M31; demo P0 sigue M3/M5/M14 (debate-critic). |

### G0-6 — Handoffs COO ↔ CSO sin spec CSO

COO documenta escalado «M21» seguridad; no existe módulo **`debate-cso`** ni doc M21 seguridad física (CCTV, biometría, G-DPA-BIO).

| Severidad | Mitigación |
| --- | --- |
| **Alta** | CSO define cola incidentes + límites vs M3/M12; COO solo cuenta operativa en G-OPS-02. |

### G0-7 — CHRO / workforce fragmentado

M11 staff en catálogo base; CHRO sin debate → evaluación desempeño (U26), turnos y Ley laboral CO no gateados.

| Severidad | Mitigación |
| --- | --- |
| **Media** | Gate documental **G-HR-CO** (propuesto) tras debate CHRO; hasta entonces no prometer «Staff 360» (D5). |

### G0-8 — P-AUTO vs P-ADM (CCS) vs modelo cliente COO

CCS separa playbooks; COO asume DB-A/DB-B en operación multi-sede. Riesgo: mismo conjunto con **dos** narrativas de onboarding (CS vs ops).

| Severidad | Mitigación |
| --- | --- |
| **Media** | CEO: una tabla `modalidad_cliente` en programa; COO y CCS citan la misma fila. |

---

## Gates wave C (borrador — sincronizar con critico-consolidado tras rodada 1)

| Gate | Dimensión | Criterio GO (resumen) | Estado | Owner |
| --- | --- | --- | --- | --- |
| **G-OPS** | Operaciones / CS | Runbooks COO G-OPS-01..04 publicados; SLA CCS L1 portería; export offboarding PQRS/visitantes; métricas 30/60/90 | `en progreso` | COO + CCS |
| **G-MARKETPLACE** | Comercial M27–M30 | Listings tenant-scoped; sin GestiaPH merchant of record (Judge D1); términos proveedor + Ley 1581; sin pagos marketplace hasta G-PAY | `abierto` | CCO + CFO + Legal |
| **G-MIGRATION-ADMIN** | Traspaso M31 | Tripartito + sign-off Legal/CFO/CTO; ventana read-only saliente ≤7d; Wompi titular pre-cutover; auditoría `management_company_id` | `en progreso` | CCS + Legal + CFO + CTO |

---

## Rodada 1+ (placeholder — completar tras `worker_done`)

Por cada papel: **3 bullets severidad** (alta / media / baja) + mitigación. Formato:

```markdown
### COO — Crítico (3 bullets)
- **Alta:** …
- **Media:** …
- **Baja:** …
```

| Papel | Fuente debate | Estado revisión Crítico |
| --- | --- | --- |
| COO | `gestiaph-coo/.../debate-coo.md` | Pendiente worker |
| CSO | `gestiaph-cso/.../debate-cso.md` | Pendiente worker |
| CHRO | `gestiaph-chro/.../debate-chro.md` | Pendiente worker |
| CCO | `gestiaph-cco/.../debate-cco.md` | Pendiente worker |
| CCS | `gestiaph-ccs/.../debate-ccs.md` | Prelectura: tripartito/M31 **alta** aprobada CEO; validar colisión ID M31 vs blueprint |

---

## Crítico (rodada 0) — registro CEO

- **Riscos:** colisión M21–M26 y M31 bloquean merge doc main; G-MARKETPLACE ausente con M27–M30 ya en blueprint.
- **Evidência em falta:** cinco debates wave C (salvo CCS); specs formales workers; acta renumeración módulos.
- **Decisões:** **seguir** wave C; **pausar** merge catálogo COO↔CTO hasta CEO resuelva G0-1/G0-2; **no-GO** copy marketplace agregador (Judge D1).
- **Veredicto:** seguir documentación; no código `apps/`.

---

## Historial

| Fecha | Cambio |
| --- | --- |
| 2026-12-08 | Rodada 0: gaps transversales wave C; gates G-OPS / G-MARKETPLACE / G-MIGRATION-ADMIN borrador |