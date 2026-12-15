# Arquitetura — visão geral

Visão integral (contexto, dashboards, contextos, épicas): **[desenho-projeto-completo.md](desenho-projeto-completo.md)**.

## Objetivo

Plataforma SaaS **multi-tenant** com **IA** para **copropiedades** (propiedad
horizontal), **100 % Colombia** no mercado inicial: portería, PQRS, IoT (MQTT),
contabilidad, facturación DIAN, NIIF, cartera e pagos (Wompi). Expansão LATAM só
após o núcleo fiscal CO maduro, sem acoplar o nome a um país.

## Componentes

Monorepo Bun (workspaces `apps/*` e `packages/*`), deploy conteinerizado.

```mermaid
flowchart LR
  subgraph edge [Edge]
    MKT[apps/marketing Astro]
    WEB[apps/web SPA React]
  end
  subgraph core [Core]
    API[apps/api Bun + Elysia]
  end
  subgraph data [Data]
    PG[(PostgreSQL)]
    RD[(Redis)]
    MQ[(MQTT)]
    LK[LiveKit]
    S3[(SeaweedFS)]
  end
  MKT -->|CTA login| WEB
  WEB --> API
  API --> PG
  API -.->|planejado| RD
  API -.->|planejado| MQ
  API --> LK
  API --> S3
```

| Serviço | Função |
| --- | --- |
| `apps/api` | API Bun + Elysia; `/health`; auth multi-tenant (Better Auth); módulos de domínio em `src/modules/` |
| `apps/web` | Portal SaaS **Vite + React** (L0–L3 autenticado), features por persona |
| `apps/marketing` | Páginas públicas **Astro** (SEO, legal, precios) — [ADR-009](adr/ADR-009-astro-public-saas-spa.md) |
| `packages/contracts` | Contratos compartilhados em Zod, consumidos por API e web |
| `packages/openbot-plugin` | Plugin e skills do OpenBot |
| `db` | PostgreSQL — dados transacionais, isolamento por tenant com RLS |
| `redis` | Redis (perfil `realtime`) — usado por LiveKit (server, egress, ingress, SIP). A API não usa Redis hoje (`/health` informa `not_configured`) |
| `mqtt` | Broker Mosquitto — portería, sensores, automatización |
| `livekit` / `egress` | Comunicação em tempo real (ADR-028) |
| `seaweedfs` | Armazenamento de objetos (S3) |
| `edge-*` | Edge da copropiedad: MQTT, MediaMTX/Frigate (vídeo, ADR-031) |
| `radius` | FreeRADIUS — wifi |
| `analytics` | Umami self-hosted para o site público (perfil `analytics`) |

## Multi-tenancy

Isolamento por `coproperty_id` (copropiedad) e `management_company_id` (empresa
administradora), com **Row Level Security** no PostgreSQL e GUC de tenant por
requisição — ver [blueprint tenant/RLS](blueprint-tenant-rls.md). Migrations com
Drizzle em `apps/api/db/migrations/`.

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

## Frentes em evolução

- Pagos residente: Wompi → webhooks → cartera → **asientos contables**; [modulo-pagos-residente.md](../product/modulo-pagos-residente.md)
- Contabilidad / DIAN / NIIF: [modulo-contabilidad-dian-niif.md](../product/modulo-contabilidad-dian-niif.md)
- MQTT com tópicos por copropiedad / unidad; adaptadores de acesso **ZKTeco, Hikvision, Dahua, HID, Suprema** — ver [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md)
- Copy e fluxos alinhados a [mercado-inicial-colombia.md](../product/mercado-inicial-colombia.md)
- Ambiente staging/prod com secrets externos (não `.env` plano)

## Vistas de arquitectura (programa)

| Doc | Papel |
| --- | --- |
| [mapa-contextos-nfr.md](mapa-contextos-nfr.md) | System Designer — contextos, NFR |
| [vistas-solucao-l0-l3.md](vistas-solucao-l0-l3.md) | Arquiteto de soluções — L0–L3, capas A/B/C |
| [catalogo-padroes-gestiaph.md](../engineering/catalogo-padroes-gestiaph.md) | Design patterns — convenções código |

Debates: [debate-sd](../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../archive/2026-12/programa/debates/debate-dp.md).
