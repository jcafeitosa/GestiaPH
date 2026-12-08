---
title: Módulo — Atención al cliente (SAC) multinivel
status: accepted
locale_producto: es-CO
module_id: M33
department_id: DPT-18
capa: B
prioridad_demo: P2
profiles: P-PLT, P-ADM, P-COP, P-RES
---

# SAC completo en tres niveles (M33)

**Servicio de Atención al Cliente (SAC)** omnicanal con **tres colas aisladas** que reflejan la cadena L0 → L1 → L2 → L3. Un mismo motor de tickets, SLAs y escalamiento; **datos estrictamente segmentados** por `platform_id`, `management_company_id` y `coproperty_id`.

> **Distinción de M5 PQRS:** en L2→L3, **PQRS** (M5) es radicado regulatorio del conjunto (plazos Ley / reglamento). **SAC M33** es mesa de servicio operativa (incidencias app, facturación SaaS, soporte administradora). Los tickets pueden **vincularse** (escalar PQRS → SAC interno) sin mezclar colas.

## Los tres niveles

| Nivel | De → Para | Cliente percibido | Ejemplos |
| --- | --- | --- | --- |
| **SAC-L0** | GestiaPH → clientes L1/L2 | «Soporte GestiaPH» | Caída plataforma, onboarding Wompi, factura SaaS, permisos `/director` — runbook [docs/ops/runbook-sac-l0.md](../ops/runbook-sac-l0.md) |
| **SAC-L1** | Administradora → copropiedades/consejos | «Mesa [Administradora]» | Emergencia portfolio, cambio admin sede, capacitación staff conjunto |
| **SAC-L2** | Copropiedad → residentes/copropietarios | «Servicio al residente» | App no entra, pago no reflejado, reservas, ruido (si no es PQRS formal) |

```mermaid
flowchart LR
  subgraph L3[L3 Residente]
    R[Residente]
  end
  subgraph L2[L2 Conjunto]
    SAC2[SAC-L2]
    PQRS[M5 PQRS]
  end
  subgraph L1[L1 Administradora]
    SAC1[SAC-L1]
  end
  subgraph L0[L0 Plataforma]
    SAC0[SAC-L0]
  end
  R --> SAC2
  R --> PQRS
  SAC2 -->|escalacion contractual| SAC1
  SAC1 -->|incidente producto| SAC0
  SAC0 -->|nunca ve PQRS contenido sin sesion soporte auditada| SAC2
```

## Canales

| Canal | SAC-L0 | SAC-L1 | SAC-L2 |
| --- | --- | --- | --- |
| Web in-app (widget) | DB-0, DB-A, DB-B | DB-A, DB-B | DB-B, DB-E |
| Email | soporte@gestiaph.co | {admin}@{dominio} | conjunto@{dominio} |
| WhatsApp (Baileys) | roadmap L0 | por administradora | por conjunto (M6) |
| Teléfono / callback | cola ops | central administradora | portería / admin (horario) |
| Chat en vivo | horario comercial L0 | horario L1 | opcional L2 |

## Ticket — modelo común

| Campo | Descripción |
| --- | --- |
| `tier` | `L0` \| `L1` \| `L2` |
| `scope_id` | `platform` \| `management_company_id` \| `coproperty_id` |
| `category` | Catálogo por tier (configurable) |
| `priority` | P1 crítico … P4 informativo |
| `sla_policy_id` | Reloj primer respuesta / resolución |
| `status` | `nuevo` → `en_proceso` → `pendiente_cliente` → `escalado` → `resuelto` → `cerrado` |
| `linked_pqrs_id` | Opcional M5 |
| `linked_payment_intent_id` | Opcional M9 |

### SLA por tier (defaults CEO)

| Tier | Primera respuesta | Resolución objetivo |
| --- | --- | --- |
| SAC-L0 P1 | 1 h laboral | 8 h |
| SAC-L0 P3 | 8 h | 72 h |
| SAC-L1 P1 | 2 h | 24 h |
| SAC-L2 P1 | 4 h | 48 h |

Calendario laboral y festivos Colombia por `coproperty` / `management_company`.

## Roles y permisos

| Rol | Cola |
| --- | --- |
| `platform_support`, `platform_operator` | SAC-L0; impersonación auditada hacia L1/L2 |
| `director`, `helpdesk_admin` (P-ADM) | SAC-L1 + lectura tickets L2 de su portfolio |
| `admin_ph`, `sac_agent` (P-COP) | SAC-L2 del conjunto activo |
| Residente | Crear y ver propios SAC-L2; no ve L1/L0 |

**RLS:** agente L2 no lista tickets de otro `coproperty_id`; agente L1 no ve tickets L0 de otra administradora.

## Escalamiento

1. **L2 → L1:** botón «Escalar a administradora» + categoría obligatoria; copia read-only para director asignado.
2. **L1 → L0:** solo categorías allowlist («Error plataforma», «Integración DIAN», «Wompi webhook»).
3. **L0 → ingeniería:** integración con incident management interno (roadmap PagerDuty-like en DB-0).

## Base de conocimiento (KB)

| KB | Audiencia |
| --- | --- |
| **KB-0** | artículos GestiaPH (onboarding, planes, status page) |
| **KB-1** | playbooks administradora (replicables a conjuntos) |
| **KB-2** | FAQ conjunto (reglamento, horarios, pagos) |

Deflexión en widget antes de crear ticket; métricas **deflection rate** en M14.

## Encuestas CSAT

Al cierre: 1–5 + comentario opcional; NPS trimestral por tier en dashboard director y DB-0.

## Superficies

| Shell | SAC |
| --- | --- |
| **DB-0** | Cola L0, telemetría SLA global, KB-0 |
| **DB-A** | Cola L1, vista tickets escalados desde L2 del portfolio |
| **DB-B** | Cola L2, configuración categorías/KB-2 |
| **DB-E** | Crear ticket, seguimiento, adjuntos |
| **DB-F** | SAC-L2 categoría «operación campo» (acceso, paquetería) |

## Integraciones

M5 PQRS (enlace) · M9 pagos · M6 notificaciones · M14 widgets W-SAC-* · M31 traspaso (cola SAC-L1 handover) · M34 auditoría sesiones soporte L0.

## Paridad mercado

Competidores ofrecen soporte por WhatsApp y PQRS; **pocos** separan **SAC SaaS B2B** (administradora↔plataforma) de **SAC residente**. Moat **D17** (conjunto con rendición + SAC trazable).

## Operación por agente (ADR-019)

| Opera el agente | Escala a humano | Sólo humano |
| --- | --- | --- |
| Nivel 1: respuesta, KB, enrutamiento de PQRS a M5/M11/M25 | Caso sin respuesta en KB; queja que pide decisión de administración o plataforma | Nivel 2 con decisión de política (G-SAC-TIER) y cualquier acción de firma o legal |

Escalamiento en niveles L0/L1/L2 se mantiene (ver §Escalamiento); el agente no cierra un caso escalado sin dueño humano asignado.

## Gate

**G-SAC-TIER** — matriz escalamiento; PII en tickets L0 enmascarada; política retención Habeas Data por tier.

## Crítico (rodada CEO M33)

- **Riesgos:** mezclar colas y filtrar datos entre conjuntos; soporte L0 sin auditoría lee mora residente.
- **Evidencia faltante:** dictamen **G-LEGAL-WHATSAPP** (Baileys); runbook QR sesión L1/L2; runbook P1 SAC-L0.
- **Decisión:** un bounded context `support` con `tier` + RLS; PQRS permanece en `operations`.

---

---
title: Módulo — Atención al cliente (SAC) multinivel
status: accepted
locale_producto: es-CO
module_id: M33
department_id: DPT-18
capa: B
prioridad_demo: P2
profiles: P-PLT, P-ADM, P-COP, P-RES
---

# SAC completo en tres niveles (M33)

**Servicio de Atención al Cliente (SAC)** omnicanal con **tres colas aisladas** que reflejan la cadena L0 → L1 → L2 → L3. Un mismo motor de tickets, SLAs y escalamiento; **datos estrictamente segmentados** por `platform_id`, `management_company_id` y `coproperty_id`.

> **Distinción de M5 PQRS:** en L2→L3, **PQRS** (M5) es radicado regulatorio del conjunto (plazos Ley / reglamento). **SAC M33** es mesa de servicio operativa (incidencias app, facturación SaaS, soporte administradora). Los tickets pueden **vincularse** (escalar PQRS → SAC interno) sin mezclar colas.

## Los tres niveles

| Nivel | De → Para | Cliente percibido | Ejemplos |
| --- | --- | --- | --- |
| **SAC-L0** | GestiaPH → clientes L1/L2 | «Soporte GestiaPH» | Caída plataforma, onboarding Wompi, factura SaaS, permisos `/director` |
| **SAC-L1** | Administradora → copropiedades/consejos | «Mesa [Administradora]» | Emergencia portfolio, cambio admin sede, capacitación staff conjunto |
| **SAC-L2** | Copropiedad → residentes/copropietarios | «Servicio al residente» | App no entra, pago no reflejado, reservas, ruido (si no es PQRS formal) |

```mermaid
flowchart LR
  subgraph L3[L3 Residente]
    R[Residente]
  end
  subgraph L2[L2 Conjunto]
    SAC2[SAC-L2]
    PQRS[M5 PQRS]
  end
  subgraph L1[L1 Administradora]
    SAC1[SAC-L1]
  end
  subgraph L0[L0 Plataforma]
    SAC0[SAC-L0]
  end
  R --> SAC2
  R --> PQRS
  SAC2 -->|escalacion contractual| SAC1
  SAC1 -->|incidente producto| SAC0
  SAC0 -->|nunca ve PQRS contenido sin sesion soporte auditada| SAC2
```

## Canales

| Canal | SAC-L0 | SAC-L1 | SAC-L2 |
| --- | --- | --- | --- |
| Web in-app (widget) | DB-0, DB-A, DB-B | DB-A, DB-B | DB-B, DB-E |
| Email | soporte@gestiaph.co | {admin}@{dominio} | conjunto@{dominio} |
| WhatsApp (BSP) | roadmap L0 | por administradora | por conjunto (M6) |
| Teléfono / callback | cola ops | central administradora | portería / admin (horario) |
| Chat en vivo | horario comercial L0 | horario L1 | opcional L2 |

## Ticket — modelo común

| Campo | Descripción |
| --- | --- |
| `tier` | `L0` \| `L1` \| `L2` |
| `scope_id` | `platform` \| `management_company_id` \| `coproperty_id` |
| `category` | Catálogo por tier (configurable) |
| `priority` | P1 crítico … P4 informativo |
| `sla_policy_id` | Reloj primer respuesta / resolución |
| `status` | `nuevo` → `en_proceso` → `pendiente_cliente` → `escalado` → `resuelto` → `cerrado` |
| `linked_pqrs_id` | Opcional M5 |
| `linked_payment_intent_id` | Opcional M9 |

### SLA por tier (defaults CEO)

| Tier | Primera respuesta | Resolución objetivo |
| --- | --- | --- |
| SAC-L0 P1 | 1 h laboral | 8 h |
| SAC-L0 P3 | 8 h | 72 h |
| SAC-L1 P1 | 2 h | 24 h |
| SAC-L2 P1 | 4 h | 48 h |

Calendario laboral y festivos Colombia por `coproperty` / `management_company`.

## Roles y permisos

| Rol | Cola |
| --- | --- |
| `platform_support`, `platform_operator` | SAC-L0; impersonación auditada hacia L1/L2 |
| `director`, `helpdesk_admin` (P-ADM) | SAC-L1 + lectura tickets L2 de su portfolio |
| `admin_ph`, `sac_agent` (P-COP) | SAC-L2 del conjunto activo |
| Residente | Crear y ver propios SAC-L2; no ve L1/L0 |

**RLS:** agente L2 no lista tickets de otro `coproperty_id`; agente L1 no ve tickets L0 de otra administradora.

## Escalamiento

1. **L2 → L1:** botón «Escalar a administradora» + categoría obligatoria; copia read-only para director asignado.
2. **L1 → L0:** solo categorías allowlist («Error plataforma», «Integración DIAN», «Wompi webhook»).
3. **L0 → ingeniería:** integración con incident management interno (roadmap PagerDuty-like en DB-0).

## Base de conocimiento (KB)

| KB | Audiencia |
| --- | --- |
| **KB-0** | artículos GestiaPH (onboarding, planes, status page) |
| **KB-1** | playbooks administradora (replicables a conjuntos) |
| **KB-2** | FAQ conjunto (reglamento, horarios, pagos) |

Deflexión en widget antes de crear ticket; métricas **deflection rate** en M14.

## Encuestas CSAT

Al cierre: 1–5 + comentario opcional; NPS trimestral por tier en dashboard director y DB-0.

## Superficies

| Shell | SAC |
| --- | --- |
| **DB-0** | Cola L0, telemetría SLA global, KB-0 |
| **DB-A** | Cola L1, vista tickets escalados desde L2 del portfolio |
| **DB-B** | Cola L2, configuración categorías/KB-2 |
| **DB-E** | Crear ticket, seguimiento, adjuntos |
| **DB-F** | SAC-L2 categoría «operación campo» (acceso, paquetería) |

## Integraciones

M5 PQRS (enlace) · M9 pagos · M6 notificaciones · M14 widgets W-SAC-* · M31 traspaso (cola SAC-L1 handover) · M34 auditoría sesiones soporte L0.

## Paridad mercado

Competidores ofrecen soporte por WhatsApp y PQRS; **pocos** separan **SAC SaaS B2B** (administradora↔plataforma) de **SAC residente**. Moat **D17** (conjunto con rendición + SAC trazable).

## Gate

**G-SAC-TIER** — matriz escalamiento; PII en tickets L0 enmascarada; política retención Habeas Data por tier.

## Crítico (rodada CEO M33)

- **Riesgos:** mezclar colas y filtrar datos entre conjuntos; soporte L0 sin auditoría lee mora residente.
- **Evidencia faltante:** contrato BSP multi-tenant L1/L2; runbook P1 SAC-L0.
- **Decisión:** un bounded context `support` con `tier` + RLS; PQRS permanece en `operations`.