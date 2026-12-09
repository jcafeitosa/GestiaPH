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
