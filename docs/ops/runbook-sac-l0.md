---
title: Runbook — SAC nivel L0 (GestiaPH → clientes)
status: draft
locale: es-CO
gate: G-SAC-TIER
backlog: R33
owners: CPO, Ops, CTO
---

# Runbook SAC-L0 — soporte plataforma GestiaPH

Ámbito **M33** cola **SAC-L0**: clientes **L1** (administradora) y **L2** (copropiedad directa). **No** confundir con PQRS del conjunto (M5) ni SAC-L1/L2.

## Clasificación inicial

| Triage | Ejemplos | SLA primera respuesta | SLA resolución objetivo |
| --- | --- | --- | --- |
| **P0** | Caída total API, webhooks Wompi masivos fallidos, fuga datos sospechada | 15 min | Escalación CTO inmediata |
| **P1** | Login imposible tenant, MQTT portería masivo off, pago aprobado no reflejado | 1 h laborable | 8 h |
| **P2** | Bug módulo aislado, permiso RBAC, onboarding Wompi atascado | 4 h | 2 días laborables |
| **P3** | Consulta funcional, capacitación, mejora | 1 día | 5 días |

Horario referencia CO: Lun–Vie 8:00–18:00 COT para P1–P3; **P0 24×7** según roster abajo.

## Roster on-call P0 (24×7) — explícito

Roles, contactos corporativos y rotación. Los **nombres y móviles** de cada titular se registran en **[acta Ops SAC-L0](acta-ops-sac-l0-roster.md)**; sin acta firmada vigente → **NO-GO** declarar SAC-L0 en GA comercial (**G-SAC-TIER**, sin waiver CEO).

| Rol | Responsabilidad | Contacto primario | Escalada si sin ack 10 min | Ventana rotación |
| --- | --- | --- | --- | --- |
| **Pager primario L0** | Ack ≤15 min; abre incidente | `oncall-sac-l0-primary@gestiaph.co` + teléfono en acta | Pager secundario | Semanas impares (COT) |
| **Pager secundario L0** | Asume primario; ack ≤15 min | `oncall-sac-l0-secondary@gestiaph.co` + teléfono en acta | Eng lead on-call | Semanas impares (COT) |
| **Pager primario (par)** | Idem primario | Mismo buzón **secundario** como titular semana par | Pager primario (impar) como backup | Semanas pares (COT) |
| **Eng lead (delegado CTO)** | Rollback, mitigación técnica, postmortem técnico | `eng-oncall@gestiaph.co` | `cto@gestiaph.co` | 24×7 |
| **Ops incidentes** | Status page, banner DB-0/B, plantilla P0 clientes | `ops-incidents@gestiaph.co` | `cpo@gestiaph.co` (cliente L1 crítico) | 24×7 en P0 |
| **Break-glass reviewer** | Aprueba sesión `support_break_glass` (M34 audit) | `security-review@gestiaph.co` | CTO | Lun–Dom 24×7 solo P0 fuga datos |

**Canal war room:** `#incidentes-sac-l0` (interno). **Herramienta pager:** PagerDuty u equivalente — integración roadmap; hasta entonces ack manual por teléfono + registro ticket.

### Calendario y handoff

- Publicación del roster **viernes 17:00 COT** para la semana siguiente; evento auditoría M34 `oncall_roster_published` (hash PDF acta).
- Handoff obligatorio: tickets SAC-L0 **P0/P1** abiertos + incidentes sin cerrar.
- **Festivos Colombia:** misma cobertura P0; no reducir SLA.

### Secuencia ack P0

1. Pager primario confirma ack en ≤ **15 min** (ticket `INC-SAC-L0-YYYYMMDD-NN`).
2. A los **10 min** sin ack → alerta automática a secundario (config Ops; documentar en acta).
3. Invitar Eng lead + Ops incidentes; CPO si afecta >1 `management_company_id` o comunicación contractual.
4. CTO directo si: sospecha fuga multi-tenant, caída >30 min, o rollback producción.

### Vacío de cobertura

| Situación | Acción |
| --- | --- |
| Primario no disponible | Secundario asume; aviso en `#incidentes-sac-l0` |
| Primario + secundario no disponibles | Eng lead ack interino; notificar CEO si >1 h sin cobertura |
| Sin acta Ops vigente (nombres/tel) | Solo SAC-L0 **horario laboral**; P0 tratado como P1 hasta roster operativo |

## Colas y datos

| Regla | Implementación (design) |
| --- | --- |
| Aislamiento | Tickets `scope=platform`; **no** mezclar `coproperty_id` de clientes en misma vista sin sesión soporte |
| PII L0 | En pantalla: email/ tel enmascarados; documento parcial; ver completo solo rol `support_break_glass` auditado **M34** |
| Escalado | L0 → ingeniería (Jira/issue GPH) si plantilla agotada |
| Cierre | Motivo obligatorio; CSAT opcional solo tickets P2/P3 |

## Plantillas respuesta (es-CO) — extracto

**Wompi no reflejado (P1):** «Registramos su caso #[ticket]. Verificaremos el webhook y la conciliación de cartera según [checklist](../integrations/checklist-onboarding-wompi-coproperty.md). Le informamos en un plazo máximo de 8 horas hábiles.»

**Caída plataforma (P0):** comunicar en **status page** (GAP-18) + banner DB-0/B clientes afectados.

## Escalamiento

```mermaid
flowchart TD
  T[Ticket SAC-L0] --> C{¿P0/P1?}
  C -->|Sí| ON[On-call CTO]
  C -->|No| L1A[Gestor soporte L0]
  L1A --> ENG[Ingeniería si bug confirmado]
  ON --> INC[Incidente: status + postmortem M34]
```

## Status page (GAP-18)

Spec: **[status-page-publica-gestiaph.md](status-page-publica-gestiaph.md)** (plantillas, severidades, W-P9).

| Componente | Responsable |
| --- | --- |
| Subdominio `status.gestiaph.com` (roadmap) | Ops |
| Incidentes P0/P1 publicados en < 30 min | Ops + CTO |
| Histórico 90 días | Automático |

## Checklist cierre R33

- [x] Roster P0 explícito (roles, rotación, ack, vacío cobertura) en este runbook.
- [ ] Acta Ops vigente con **nombres, móviles y pager** por rol (sustituye placeholders `@gestiaph.co`).
- [ ] Roles `platform_operator` y `support_break_glass` documentados en ADR-001 anexo (futuro código).
- [ ] Plantillas completas en herramienta SAC (cuando exista).
- [ ] Crítico re-review **G-SAC-TIER** tras acta Ops + checklists Legal (sin waiver GA).

## Referencias

- [modulo-atencion-sac-multinivel.md](../product/modulo-atencion-sac-multinivel.md)
- [dashboard-plataforma-saas.md](../programa/dashboard-plataforma-saas.md)
- [critico-revisao-m32-m34.md](../programa/critico-revisao-m32-m34.md) R33

---

---
title: Runbook — SAC nivel L0 (GestiaPH → clientes)
status: draft
locale: es-CO
gate: G-SAC-TIER
backlog: R33
owners: CPO, Ops, CTO
---

# Runbook SAC-L0 — soporte plataforma GestiaPH

Ámbito **M33** cola **SAC-L0**: clientes **L1** (administradora) y **L2** (copropiedad directa). **No** confundir con PQRS del conjunto (M5) ni SAC-L1/L2.

## Clasificación inicial

| Triage | Ejemplos | SLA primera respuesta | SLA resolución objetivo |
| --- | --- | --- | --- |
| **P0** | Caída total API, webhooks Wompi masivos fallidos, fuga datos sospechada | 15 min | Escalación CTO inmediata |
| **P1** | Login imposible tenant, MQTT portería masivo off, pago aprobado no reflejado | 1 h laborable | 8 h |
| **P2** | Bug módulo aislado, permiso RBAC, onboarding Wompi atascado | 4 h | 2 días laborables |
| **P3** | Consulta funcional, capacitación, mejora | 1 día | 5 días |

Horario referencia CO: Lun–Vie 8:00–18:00 COT para P1–P3; **P0 24×7** según roster abajo.

## Roster on-call P0 (24×7) — explícito

Roles, contactos corporativos y rotación. Los **nombres y móviles** de cada titular se registran en **acta Ops** (anexo a este runbook); sin acta firmada vigente → **NO-GO** declarar SAC-L0 en GA comercial (**G-SAC-TIER**, sin waiver CEO).

| Rol | Responsabilidad | Contacto primario | Escalada si sin ack 10 min | Ventana rotación |
| --- | --- | --- | --- | --- |
| **Pager primario L0** | Ack ≤15 min; abre incidente | `oncall-sac-l0-primary@gestiaph.co` + teléfono en acta | Pager secundario | Semanas impares (COT) |
| **Pager secundario L0** | Asume primario; ack ≤15 min | `oncall-sac-l0-secondary@gestiaph.co` + teléfono en acta | Eng lead on-call | Semanas impares (COT) |
| **Pager primario (par)** | Idem primario | Mismo buzón **secundario** como titular semana par | Pager primario (impar) como backup | Semanas pares (COT) |
| **Eng lead (delegado CTO)** | Rollback, mitigación técnica, postmortem técnico | `eng-oncall@gestiaph.co` | `cto@gestiaph.co` | 24×7 |
| **Ops incidentes** | Status page, banner DB-0/B, plantilla P0 clientes | `ops-incidents@gestiaph.co` | `cpo@gestiaph.co` (cliente L1 crítico) | 24×7 en P0 |
| **Break-glass reviewer** | Aprueba sesión `support_break_glass` (M34 audit) | `security-review@gestiaph.co` | CTO | Lun–Dom 24×7 solo P0 fuga datos |

**Canal war room:** `#incidentes-sac-l0` (interno). **Herramienta pager:** PagerDuty u equivalente — integración roadmap; hasta entonces ack manual por teléfono + registro ticket.

### Calendario y handoff

- Publicación del roster **viernes 17:00 COT** para la semana siguiente; evento auditoría M34 `oncall_roster_published` (hash PDF acta).
- Handoff obligatorio: tickets SAC-L0 **P0/P1** abiertos + incidentes sin cerrar.
- **Festivos Colombia:** misma cobertura P0; no reducir SLA.

### Secuencia ack P0

1. Pager primario confirma ack en ≤ **15 min** (ticket `INC-SAC-L0-YYYYMMDD-NN`).
2. A los **10 min** sin ack → alerta automática a secundario (config Ops; documentar en acta).
3. Invitar Eng lead + Ops incidentes; CPO si afecta >1 `management_company_id` o comunicación contractual.
4. CTO directo si: sospecha fuga multi-tenant, caída >30 min, o rollback producción.

### Vacío de cobertura

| Situación | Acción |
| --- | --- |
| Primario no disponible | Secundario asume; aviso en `#incidentes-sac-l0` |
| Primario + secundario no disponibles | Eng lead ack interino; notificar CEO si >1 h sin cobertura |
| Sin acta Ops vigente (nombres/tel) | Solo SAC-L0 **horario laboral**; P0 tratado como P1 hasta roster operativo |

## Colas y datos

| Regla | Implementación (design) |
| --- | --- |
| Aislamiento | Tickets `scope=platform`; **no** mezclar `coproperty_id` de clientes en misma vista sin sesión soporte |
| PII L0 | En pantalla: email/ tel enmascarados; documento parcial; ver completo solo rol `support_break_glass` auditado **M34** |
| Escalado | L0 → ingeniería (Jira/issue GPH) si plantilla agotada |
| Cierre | Motivo obligatorio; CSAT opcional solo tickets P2/P3 |

## Plantillas respuesta (es-CO) — extracto

**Wompi no reflejado (P1):** «Registramos su caso #[ticket]. Verificaremos el webhook y la conciliación de cartera según [checklist](../integrations/checklist-onboarding-wompi-coproperty.md). Le informamos en un plazo máximo de 8 horas hábiles.»

**Caída plataforma (P0):** comunicar en **status page** (GAP-18) + banner DB-0/B clientes afectados.

## Escalamiento

```mermaid
flowchart TD
  T[Ticket SAC-L0] --> C{¿P0/P1?}
  C -->|Sí| ON[On-call CTO]
  C -->|No| L1A[Gestor soporte L0]
  L1A --> ENG[Ingeniería si bug confirmado]
  ON --> INC[Incidente: status + postmortem M34]
```

## Status page (GAP-18)

| Componente | Responsable |
| --- | --- |
| Subdominio `status.gestiaph.com` (roadmap) | Ops |
| Incidentes P0/P1 publicados en < 30 min | Ops + CTO |
| Histórico 90 días | Automático |

## Checklist cierre R33

- [x] Roster P0 explícito (roles, rotación, ack, vacío cobertura) en este runbook.
- [ ] Acta Ops vigente con **nombres, móviles y pager** por rol (sustituye placeholders `@gestiaph.co`).
- [ ] Roles `platform_operator` y `support_break_glass` documentados en ADR-001 anexo (futuro código).
- [ ] Plantillas completas en herramienta SAC (cuando exista).
- [ ] Crítico re-review **G-SAC-TIER** tras acta Ops + checklists Legal (sin waiver GA).

## Referencias

- [modulo-atencion-sac-multinivel.md](../product/modulo-atencion-sac-multinivel.md)
- [dashboard-plataforma-saas.md](../programa/dashboard-plataforma-saas.md)
- [critico-revisao-m32-m34.md](../programa/critico-revisao-m32-m34.md) R33