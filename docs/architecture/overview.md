# Arquitetura — visão inicial

## Objetivo

Plataforma SaaS para operação de condomínios **inteligentes**: multi-tenant, APIs HTTP, integração IoT e deploy conteinerizado.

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
| `mqtt` | Broker Mosquitto — dispositivos (portaria, sensores, automação) |

## Stacks

Versões e **documentação oficial** de cada componente: [stack-catalog.md](../engineering/stack-catalog.md). Agentes devem manter pins alinhados ao **latest estável** verificado.

## Documentação e conhecimento

| Camada | Onde | Git |
| --- | --- | --- |
| Catálogo de stacks / docs oficiais | `docs/engineering/stack-catalog.md` | versionado |
| Contratos e guias públicos | `docs/` | versionado |
| OKF (specs, ADRs, pesquisa) | `brain/` | **local** (OpenKnowledge) |
| Grafo de código | `.graphify/out/` | **local** (Graphify) |

## Próximos passos (não implementados neste scaffold)

- Autenticação multi-tenant e isolamento por `condominium_id`
- Ingestão MQTT com tópicos por unidade/bloco
- Migrations Drizzle/Prisma e modelo de domínio
- Ambiente staging/prod com secrets externos (não `.env` plano)