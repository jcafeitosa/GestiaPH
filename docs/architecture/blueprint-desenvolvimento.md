---
title: Blueprint de desenvolvimento — arquitetura alvo
status: accepted
ceo_accepted: 2026-12-08
master_design: desenho-projeto-completo.md
---

# Blueprint GestiaPH (CTO)

Complementa [overview.md](overview.md) e o desenho integral [desenho-projeto-completo.md](desenho-projeto-completo.md) com **domínios**, **bounded contexts** e plano de implementação. Checklist Wompi (G-PAY): [checklist-onboarding-wompi-coproperty.md](../integrations/checklist-onboarding-wompi-coproperty.md).

## C4 — Contexto

```mermaid
flowchart TB
  subgraph users [Usuarios]
    PLT[Operador plataforma web DB-0]
    ADM[Empresa administradora web]
    RES[Apps Residente iOS Android]
    PORT[Apps Campo iOS Android]
    CONT[Contadores web]
  end
  subgraph gestiaph [GestiaPH]
    API[apps/api]
    MKT[apps/marketing Astro]
    WEB[apps/web SPA]
  end
  subgraph external [Externos]
    WOMPI[Wompi]
    DIAN[DIAN / PT]
    OEM[Hardware acceso]
    MQTTb[MQTT broker]
    GWS[Google Workspace]
  end
  subgraph gestiaph_side [GestiaPH canais]
    WA[Baileys WA worker]
    SIGN[GestiaPH Sign M36]
  end
  PLT --> WEB
  ADM --> WEB
  CONT --> WEB
  MKT -.->|público| ADM
  WEB --> API
  RES --> API
  PORT --> API
  API --> WOMPI
  API --> DIAN
  API --> WA
  API --> SIGN
  API --> OEM
  API --> MQTTb
  API --> GWS
```

## Bounded contexts (código inglês)

| Context | Responsabilidade | Pacote alvo `apps/api/src/` |
| --- | --- | --- |
| **tenant** | management_company, coproperty, unit, RBAC | `tenant/` |
| **access** | visitantes, puertas, OEM adapters | `access/` |
| **operations** | PQRS, reservas, comunicados | `operations/` |
| **billing** | cartera, PaymentIntent, settlements | `billing/` |
| **payments** | Wompi client, webhooks | `wompi/`, `payments/` |
| **accounting** | ledger, DIAN jobs, NIIF close | `accounting/` |
| **workforce** | staff, turnos, tareas | `workforce/` |
| **governance** | asambleas, actas | `governance/` |
| **iot** | MQTT bridge, rules | `iot/` |
| **media** | señalización indoor M20, manifests offline | `media/` |
| **estate_ops** | seguridad M21, jurídico M22, patrimonio M23, proveedores M24, convivencia M25, seguros M26 | `estate_ops/` (subpackages por subdominio) |
| **marketplace** | vitrine M27, directorio admin M28, campañas M29, beneficios M30 | `marketplace/` |
| **transfer** | traspaso administradora M31, migración atómica, consentimientos | `transfer/` |
| **accountability** | rendición periodo M32, licitaciones, portal transparencia | `accountability/` |
| **support** | SAC multinivel M33, KB, SLAs por tier | `support/` |
| **compliance** | checklists M34, audit log, privacidad 1581, conflictos interés | `compliance/` |
| **finance_ops** | conciliación M35, tesorería L0/L1/L2 | `finance_ops/` |
| **signatures** | flujos aprobación M36, adapters e-sign | `signatures/` |
| **observability** | audit uso dashboard M37, métricas/trazas | `observability/` |
| **integrations** | Google Workspace M38, otros adapters | `integrations/google/` |
| **platform** | SaaS billing L1, console DB-0, support sessions, telemetría agregada | `platform/` |
| **ai** (M19/M42/M40) | GAOS orchestrator, tools RLS, RAG, SSE | `ai/` |

### Namespace integraciones **INT-\*** (acta G0-1)

No son módulos de catálogo **M\***; referencia técnica para edge, PSP y brokers. Canónico: [acta-g0-1-renumeracion-catalogo.md](../programa/acta-g0-1-renumeracion-catalogo.md).

| INT ID | Rol | Código previsto |
| --- | --- | --- |
| INT-M25 | Edge agent acceso/asistencia VLAN | `apps/access-agent/` |
| INT-M26 | ACL MQTT multi-tenant | `infra/mqtt/` + policy ADR-001 |
| INT-PAY | Wompi webhooks | `integrations/wompi/` |
| INT-DIAN | FE / PT adapter | `integrations/dian/` |
| INT-WA | WhatsApp Baileys | `integrations/whatsapp/` (ADR-010) |
| INT-GOOGLE | Workspace OAuth | `integrations/google/` |
| INT-MCP-REG | Registry adapters externos (ADR-017) | `integrations/mcp/` |
| INT-BANK-BCOL | Bancolombia lectura M35 | `packages/mcp-adapters/bancolombia/` |
| INT-BANK-DAV | Davivienda lectura M35 | `packages/mcp-adapters/davivienda/` |
| INT-BANK-BBOG | Banco de Bogotá lectura M35 | `packages/mcp-adapters/banco-bogota/` |

### Mapa módulo → contexto (M20–M39)

| Módulo | Context principal | Notas |
| --- | --- | --- |
| M20 | `media` + `iot` (heartbeat MQTT) | Manifest cache en edge/player |
| M21–M26 | `estate_ops` | RLS por `coproperty_id`; enlaces `workforce` (portería) |
| M27–M30 | `marketplace` | Semántica comercial [ecossistema-marketplace](../product/modulo-ecossistema-marketplace.md); opt-in M24; inventario **DPT-16** con M6/M20 — **sin** RTB v1 |
| M31 | `transfer` + `tenant` | Actualiza `management_company_id`; cortes M8/M10 coordinados con `accounting` |
| M32 | `accountability` + `accounting` | Rendición y licitación; publicación L3 sin PII sensible |
| M33 | `support` + `platform` (L0) | Tickets tier-scoped; escalamiento L2→L1→L0 |
| M34 | `compliance` | Suscriptor eventos dominio; export auditor |
| M35 | `finance_ops` + `billing`/`accounting` | Conciliación extracto ↔ Wompi ↔ ledger |
| M36 | `signatures` + `governance` | BOARD_* flows; webhooks e-sign |
| M37 | `observability` + `platform` | Product + tech telemetry; feeds M34 export |
| M38 | `integrations/google` | OAuth L1/L2; CRUD matrix; no merge tokens |
| M39 | `staff/attendance` + `access/ingest` | TimeEntry; labor rule packs ADR-007; webhooks reloj; no PILA |
| M15 | `operations` + `integrations/voip` | Citofonía; CPaaS adapter |
| M16 | `governance` / `documents` | Archivo institucional; versiones |
| M10 | `governance` assemblies | Quorum, votes, acta → M36 |
| M17 | `governance` polls | No quorum assembly |
| M18 | `operations` | Mudanzas + censos → M3 |
| M19 | `integrations` inbox + `ai` | RAG per tenant; ADR-008 |
| M42 | `ai/` GAOS + Redis jobs | Agent OS plataforma; ADR-013 |
| M40 | `apps/desktop` + `ai` SSE | Fork nightly thin → GAOS; ADR-012 |

### Shells web/app → API (DB-A–F)

| Shell | Ruta / app | Contextos típicos (lectura/escritura) |
| --- | --- | --- |
| **DB-A** `/director` | L1 portfolio | `tenant`, agregados `billing`, `transfer` (cola traspasos) |
| **DB-B** `/admin` | L2 conjunto | Todos según RBAC; onboarding Wompi `payments` + `billing` |
| **DB-C** `/contador` | multi-conjunto | `accounting`, `billing`, cortes M31 |
| **DB-D** `/consejo` | lectura + votos | `governance`, aprobaciones M31/M25 |
| **DB-E** App Residente | L3 unidad | `billing`, `payments`, `operations`, `marketplace` (M30), `support` (SAC-L2), `accountability` (lectura) |
| **DB-F** App Campo | turno PH | `access`, `estate_ops`, `workforce`, `iot` |

Detalle producto: [modelo-clientes-dashboards-integrados.md](../programa/modelo-clientes-dashboards-integrados.md).

## Multi-tenant e RLS

Referência producto/CS (M31, `coproperty_management`, Wompi por conjunto): [blueprint-tenant-rls.md](blueprint-tenant-rls.md).

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant PG as PostgreSQL
  Client->>API: JWT + coproperty_id header
  API->>API: Resolve tenant scope
  API->>PG: SET app.coproperty_id
  API->>PG: Query with RLS policy
  PG-->>API: Rows scoped
```

- Toda tabela de negócio: `management_company_id`, `coproperty_id` quando aplicável.
- Políticas RLS por `coproperty_id`; membership valida conjuntos do usuário.

## Eventos internos (futuro)

| Evento | Productores | Consumidores |
| --- | --- | --- |
| `payment.settled` | payments | billing, accounting |
| `access.granted` | access | operations timeline, workforce |
| `invoice.dian.accepted` | accounting | billing, residente PDF |
| `dian.supplier_invoice.received` | accounting | procurement M24, compliance M34 |
| `dian.radian.event.acknowledged` | accounting (PT webhook) | CxP status, audit M34 |
| `payroll.export.created` | workforce M39 | audit M34; download RH |
| `pqrs.created` | operations | workforce tasks, notifications |
| `admin_transfer.completed` | transfer | tenant RBAC, notifications L1/L2 |
| `marketplace.listing.published` | marketplace | ads inventory, residente feed M30 |
| `media.manifest.updated` | media | players MQTT / pull |
| `accountability.period.submitted` | accountability | governance M10, notifications M6 |
| `accountability.period.published` | accountability | DB-E portal L3, M6 aviso |
| `admin_service_accountability.submitted` | accountability | DB-D consejo, M33 SAC-L1 |
| `admin_service_accountability.published` | accountability | DB-E extracto ampliado, M34 audit |
| `procurement.awarded` | accountability | estate_ops M24, compliance M34 |
| `support.ticket.escalated` | support | platform ops L0, audit M34 |
| `compliance.control.overdue` | compliance | M6 alertas, dashboard M14 |

Transporte: Redis streams ou fila Bun (decisão E0); MQTT só para **edge IoT**.

## Stack alvo (implementação)

| Camada | Escolha | Fase |
| --- | --- | --- |
| HTTP | Elysia + Bun | E0 |
| DB | PostgreSQL + Drizzle | E0 |
| Auth | Better Auth multi-tenant | E0 |
| Cache/queue | Redis | E1 |
| Marketing | Astro 7 SSG es-CO | E0.3 |
| Web SaaS | Vite + React 19 + TanStack Query es-CO | E0.3 |
| MQTT | Mosquitto + ACL prod | E2 |

## Crítico (rodada 4)

| Tipo | Comentário |
| --- | --- |
| Risco | Monólito modular sem limites vira bola de lama — enforced package boundaries + no cross-imports. |
| Evidência | Better Auth multi-tenant: validar contra docs latest antes E0. |
| Decisão | Event bus in-process vs Redis — usar Redis se >1 consumer em E3. |

---

---
title: Blueprint de desenvolvimento — arquitetura alvo
status: draft
---

# Blueprint GestiaPH (CTO)

Complementa [overview.md](overview.md) com **domínios**, **bounded contexts** e plano de implementação.

## C4 — Contexto

```mermaid
flowchart TB
  subgraph users [Usuarios]
    ADM[Empresa administradora]
    RES[Residentes]
    PORT[Portería]
    CONT[Contadores]
  end
  subgraph gestiaph [GestiaPH]
    SYS[Sistema GestiaPH]
  end
  subgraph external [Externos]
    WOMPI[Wompi]
    DIAN[DIAN / PT]
    WA[WhatsApp BSP]
    OEM[Hardware acceso]
    MQTTb[MQTT broker]
  end
  ADM --> SYS
  RES --> SYS
  PORT --> SYS
  CONT --> SYS
  SYS --> WOMPI
  SYS --> DIAN
  SYS --> WA
  SYS --> OEM
  SYS --> MQTTb
```

## Bounded contexts (código inglês)

| Context | Responsabilidade | Pacote alvo `apps/api/src/` |
| --- | --- | --- |
| **tenant** | management_company, coproperty, unit, RBAC | `tenant/` |
| **access** | visitantes, puertas, OEM adapters | `access/` |
| **operations** | PQRS, reservas, comunicados | `operations/` |
| **billing** | cartera, PaymentIntent, settlements | `billing/` |
| **payments** | Wompi client, webhooks | `wompi/`, `payments/` |
| **accounting** | ledger, DIAN jobs, NIIF close | `accounting/` |
| **workforce** | staff, turnos, tareas | `workforce/` |
| **governance** | asambleas, actas | `governance/` |
| **iot** | MQTT bridge, rules | `iot/` |

## Multi-tenant e RLS

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant PG as PostgreSQL
  Client->>API: JWT + coproperty_id header
  API->>API: Resolve tenant scope
  API->>PG: SET app.coproperty_id
  API->>PG: Query with RLS policy
  PG-->>API: Rows scoped
```

- Toda tabela de negócio: `management_company_id`, `coproperty_id` quando aplicável.
- Políticas RLS por `coproperty_id`; membership valida conjuntos do usuário.

## Eventos internos (futuro)

| Evento | Productores | Consumidores |
| --- | --- | --- |
| `payment.settled` | payments | billing, accounting |
| `access.granted` | access | operations timeline, workforce |
| `invoice.dian.accepted` | accounting | billing, residente PDF |
| `pqrs.created` | operations | workforce tasks, notifications |

Transporte: Redis streams ou fila Bun (decisão E0); MQTT só para **edge IoT**.

## Stack alvo (implementação)

| Camada | Escolha | Fase |
| --- | --- | --- |
| HTTP | Elysia + Bun | E0 |
| DB | PostgreSQL + Drizzle | E0 |
| Auth | Better Auth multi-tenant | E0 |
| Cache/queue | Redis | E1 |
| Web | SPA (framework TBD latest) es-CO | E1 |
| MQTT | Mosquitto + ACL prod | E2 |

## Crítico (rodada 4)

| Tipo | Comentário |
| --- | --- |
| Risco | Monólito modular sem limites vira bola de lama — enforced package boundaries + no cross-imports. |
| Evidência | Better Auth multi-tenant: validar contra docs latest antes E0. |
| Decisão | Event bus in-process vs Redis — usar Redis se >1 consumer em E3. |

---

---
title: Blueprint de desenvolvimento — arquitetura alvo
status: draft
---

# Blueprint GestiaPH (CTO)

Complementa [overview.md](overview.md) com **domínios**, **bounded contexts** e plano de implementação.

## C4 — Contexto

```mermaid
flowchart TB
  subgraph users [Usuarios]
    ADM[Empresa administradora]
    RES[Residentes]
    PORT[Portería]
    CONT[Contadores]
  end
  subgraph gestiaph [GestiaPH]
    SYS[Sistema GestiaPH]
  end
  subgraph external [Externos]
    WOMPI[Wompi]
    DIAN[DIAN / PT]
    WA[WhatsApp BSP]
    OEM[Hardware acceso]
    MQTTb[MQTT broker]
  end
  ADM --> SYS
  RES --> SYS
  PORT --> SYS
  CONT --> SYS
  SYS --> WOMPI
  SYS --> DIAN
  SYS --> WA
  SYS --> OEM
  SYS --> MQTTb
```

## Bounded contexts (código inglês)

| Context | Responsabilidade | Pacote alvo `apps/api/src/` |
| --- | --- | --- |
| **tenant** | management_company, coproperty, unit, RBAC | `tenant/` |
| **access** | visitantes, puertas, OEM adapters | `access/` |
| **operations** | PQRS, reservas, comunicados | `operations/` |
| **billing** | cartera, PaymentIntent, settlements | `billing/` |
| **payments** | Wompi client, webhooks | `wompi/`, `payments/` |
| **accounting** | ledger, DIAN jobs, NIIF close | `accounting/` |
| **workforce** | staff, turnos, tareas | `workforce/` |
| **governance** | asambleas, actas | `governance/` |
| **iot** | MQTT bridge, rules | `iot/` |

## Multi-tenant e RLS

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant PG as PostgreSQL
  Client->>API: JWT + coproperty_id header
  API->>API: Resolve tenant scope
  API->>PG: SET app.coproperty_id
  API->>PG: Query with RLS policy
  PG-->>API: Rows scoped
```

- Toda tabela de negócio: `management_company_id`, `coproperty_id` quando aplicável.
- Políticas RLS por `coproperty_id`; membership valida conjuntos do usuário.

## Eventos internos (futuro)

| Evento | Productores | Consumidores |
| --- | --- | --- |
| `payment.settled` | payments | billing, accounting |
| `access.granted` | access | operations timeline, workforce |
| `invoice.dian.accepted` | accounting | billing, residente PDF |
| `pqrs.created` | operations | workforce tasks, notifications |

Transporte: Redis streams ou fila Bun (decisão E0); MQTT só para **edge IoT**.

## Stack alvo (implementação)

| Camada | Escolha | Fase |
| --- | --- | --- |
| HTTP | Elysia + Bun | E0 |
| DB | PostgreSQL + Drizzle | E0 |
| Auth | Better Auth multi-tenant | E0 |
| Cache/queue | Redis | E1 |
| Web | SPA (framework TBD latest) es-CO | E1 |
| MQTT | Mosquitto + ACL prod | E2 |

## Crítico (rodada 4)

| Tipo | Comentário |
| --- | --- |
| Risco | Monólito modular sem limites vira bola de lama — enforced package boundaries + no cross-imports. |
| Evidência | Better Auth multi-tenant: validar contra docs latest antes E0. |
| Decisão | Event bus in-process vs Redis — usar Redis se >1 consumer em E3. |