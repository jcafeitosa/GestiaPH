# Arquitetura — visão inicial

Visão integral (contexto, dashboards, contextos, épicas): **[desenho-projeto-completo.md](desenho-projeto-completo.md)**.

## Objetivo

Plataforma SaaS **multi-tenant** **100 % Colombia**: PH + **contabilidad**, **facturación DIAN**, **NIIF**, cartera, pagos (Wompi), IoT (MQTT). Expansión LATAM só após núcleo fiscal CO maduro.

## Componentes (dev / alvo)

```mermaid
flowchart LR
  subgraph edge [Edge]
    MKT[apps/marketing Astro]
    WEB[apps/web SPA React]
  end
  subgraph core [Core]
    API[apps/api]
  end
  subgraph data [Data]
    PG[(PostgreSQL)]
    RD[(Redis)]
    MQ[(MQTT)]
  end
  MKT -->|CTA login| WEB
  WEB --> API
  API --> PG
  API --> RD
  API --> MQ
```

| Serviço | Função |
| --- | --- |
| `apps/api` | API Bun + Elysia; `/health`; auth multi-tenant |
| `apps/marketing` | Páginas públicas **Astro** (SEO, legal, precios) — [ADR-009](adr/ADR-009-astro-public-saas-spa.md) |
| `apps/web` | Portal SaaS **Vite + React** (L0–L3 autenticado) |
| `db` | PostgreSQL (`postgres:alpine`) — dados transacionais |
| `redis` | Redis (`redis:alpine`) — cache, filas, sessões efêmeras |
| `mqtt` | Broker Mosquitto — portería, sensores, automatización |

## Stacks

Versões e **documentação oficial** de cada componente: [stack-catalog.md](../engineering/stack-catalog.md). Agentes devem manter pins alinhados ao **latest estável** verificado.

## Vistas de arquitectura (programa)

| Doc | Papel |
| --- | --- |
| [mapa-contextos-nfr.md](mapa-contextos-nfr.md) | System Designer — contextos, NFR |
| [vistas-solucao-l0-l3.md](vistas-solucao-l0-l3.md) | Arquiteto de soluções — L0–L3, capas A/B/C |
| [catalogo-padroes-gestiaph.md](../engineering/catalogo-padroes-gestiaph.md) | Design patterns — convenções código |

Debates: [debate-sd](../programa/debates/debate-sd.md), [debate-sa](../programa/debates/debate-sa.md), [debate-dp](../programa/debates/debate-dp.md).

## Documentação e conhecimento

| Camada | Onde | Git |
| --- | --- | --- |
| Catálogo de stacks / docs oficiais | `docs/engineering/stack-catalog.md` | versionado |
| Contratos e guias públicos | `docs/` | versionado |
| OKF (specs, ADRs, pesquisa) | `brain/` | **local** (OpenKnowledge) |
| Grafo de código | `.graphify/out/` | **local** (Graphify) |

## Próximos passos (não implementados neste scaffold)

- Autenticação multi-tenant: `management_company_id` (empresa administradora) + isolamento por `coproperty_id` (copropiedad)
- Pagos residente: Wompi → webhooks → cartera → **asientos contables**; [modulo-pagos-residente.md](../product/modulo-pagos-residente.md)
- Contabilidad / DIAN / NIIF: [modulo-contabilidad-dian-niif.md](../product/modulo-contabilidad-dian-niif.md)
- MQTT con tópicos por copropiedad / unidad; adaptadores acceso **ZKTeco, Hikvision, Dahua, HID, Suprema** — ver [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md)
- Copy y flujos alineados a [mercado-inicial-colombia.md](../product/mercado-inicial-colombia.md)
- Migrations Drizzle/Prisma e modelo de domínio
- Ambiente staging/prod com secrets externos (não `.env` plano)

---

# Arquitetura — visão inicial

## Objetivo

Plataforma SaaS **multi-tenant** para **copropiedades** (propiedad horizontal): mercado inicial **Colombia**, APIs HTTP, IoT (MQTT), deploy conteinerizado. Marca neutra; expansão LATAM posterior sem acoplar o nome a um país.

## Componentes (dev / alvo)

```mermaid
flowchart LR
  subgraph edge [Edge]
    WEB[apps/web]
  end
  subgraph core [Core]
    API[apps/api]
  end
  subgraph data [Data]
    PG[(PostgreSQL)]
    RD[(Redis)]
    MQ[(MQTT)]
  end
  WEB --> API
  API --> PG
  API --> RD
  API --> MQ
```

| Serviço | Função |
| --- | --- |
| `apps/api` | API Bun; health em `/health`; evoluir para Elysia + auth multi-tenant |
| `apps/web` | Portal estático; evoluir para SPA |
| `db` | PostgreSQL (`postgres:alpine`) — dados transacionais |
| `redis` | Redis (`redis:alpine`) — cache, filas, sessões efêmeras |
| `mqtt` | Broker Mosquitto — portería, sensores, automatización |

## Stacks

Versões e **documentação oficial** de cada componente: [stack-catalog.md](../engineering/stack-catalog.md). Agentes devem manter pins alinhados ao **latest estável** verificado.

## Documentação e conhecimento

| Camada | Onde | Git |
| --- | --- | --- |
| Catálogo de stacks / docs oficiais | `docs/engineering/stack-catalog.md` | versionado |
| Contratos e guias públicos | `docs/` | versionado |
| ADRs versionados (programa) | `docs/architecture/adr/` | versionado |
| OKF (specs, ADRs, pesquisa) | `brain/` | **local** (OpenKnowledge) |
| Grafo de código | `.graphify/out/` | **local** (Graphify) |

## Próximos passos (não implementados neste scaffold)

- Autenticação multi-tenant e isolamento por `coproperty_id` (copropiedad) — ver [blueprint tenant/RLS](blueprint-tenant-rls.md)
- MQTT con tópicos por copropiedad / unidad
- Copy y flujos alineados a [mercado-inicial-colombia.md](../product/mercado-inicial-colombia.md)
- Migrations Drizzle/Prisma e modelo de domínio
- Ambiente staging/prod com secrets externos (não `.env` plano)