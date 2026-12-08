---
title: Catálogo de stacks — documentação oficial
status: accepted
last_verified: 2026-12-07
---

# Catálogo de stacks e bibliotecas

**Mandato para agentes:** ao escolher versão, API ou padrão de uma stack listada aqui (ou ao adicionar dependência nova), **consultar primeiro a documentação oficial** abaixo e usar a **versão latest estável** publicada pelo fabricante — não treinar peso do modelo, blogs nem snippets desatualizados.

Registrar em PR/issue: stack, versão verificada, URL da doc consultada (seção específica, se houver).

## Como verificar “latest”

| Origem | Comando / fonte |
| --- | --- |
| npm (pacote) | `npm view <nome> version` |
| Bun (runtime) | [bun.sh](https://bun.sh/) e tag `oven/bun` no Docker Hub |
| Imagem Docker oficial | Hub da imagem + [tags](https://hub.docker.com/) (`<imagem>:alpine` ou `latest` conforme a linha abaixo) |
| PostgreSQL | [postgresql.org/versioning](https://www.postgresql.org/support/versioning/) |
| Redis | [redis.io/docs](https://redis.io/docs/) / releases GitHub |
| Mosquitto | [mosquitto.org](https://mosquitto.org/) / tags `eclipse-mosquitto` |
| nginx | [nginx.org](https://nginx.org/) / tag `nginx:alpine` |
| GitHub Actions | [actions/releases](https://github.com/actions) nas major `@v4`, `@v6`, etc. |
| Graphify (PyPI) | `pypi=…` em `.graphify/VERSION` + [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) |
| Python (Graphify) | [python.org/downloads](https://www.python.org/downloads/) — mínimo 3.10, preferir latest 3.12+ |

Após verificar, atualizar `last_verified` neste arquivo se mudar pin no repo.

## Runtime e plataforma

| Stack | Papel no GestiaPH | Documentação oficial | Linha de versão no repo |
| --- | --- | --- | --- |
| **Bun** | Runtime da API | https://bun.sh/docs | `oven/bun:alpine` ([`apps/api/Dockerfile`](../../apps/api/Dockerfile)); CI `oven-sh/setup-bun` latest |
| **Node.js** | Tooling raiz (Graphify scripts) | https://nodejs.org/docs | `engines.node` ≥ 22; CI Node 22+ |
| **Python** | Graphify venv | https://docs.python.org/3/ | ≥ 3.10; CI 3.12 |
| **Docker** | Build e deploy | https://docs.docker.com/ | Engine local |
| **Docker Compose** | Stack local | https://docs.docker.com/compose/ | [`compose.yaml`](../../compose.yaml) |

## Dados, cache e IoT

| Stack | Papel | Documentação oficial | Linha de versão no repo |
| --- | --- | --- | --- |
| **PostgreSQL** | Dados transacionais | https://www.postgresql.org/docs/current/ | `postgres:alpine` |
| **Redis** | Cache / filas | https://redis.io/docs/ | `redis:alpine` |
| **Eclipse Mosquitto** | Broker MQTT (IoT) | https://mosquitto.org/documentation/ | `eclipse-mosquitto:latest` |
| **MQTT (protocolo)** | Contrato dispositivos | https://mqtt.org/mqtt-specification/ | OASIS MQTT 5 quando suportado |

## Edge e entrega

| Stack | Papel | Documentação oficial | Linha de versão no repo |
| --- | --- | --- | --- |
| **nginx** | Portal estático | https://nginx.org/en/docs/ | `nginx:alpine` |

## Bibliotecas previstas (adotar só em latest quando entrarem no código)

| Stack | Uso previsto | Documentação oficial |
| --- | --- | --- |
| **Elysia** | Framework HTTP da API | https://elysiajs.com/ |
| **TypeScript** | Tipagem front/API | https://www.typescriptlang.org/docs/ |
| **Zod** | Validação em boundaries | https://zod.dev/ |
| **Drizzle ORM** | Migrations / SQL type-safe | https://orm.drizzle.team/docs/overview |
| **Better Auth** | Autenticação multi-tenant | https://www.better-auth.com/docs |

Ao incluir qualquer pacote **não listado**, adicione uma linha nesta tabela (PR) com link oficial antes de usar em produção.

## Ferramentas de engenharia e conhecimento

| Ferramenta | Documentação oficial |
| --- | --- |
| **OpenKnowledge** | https://docs.inkeep.com/open-knowledge (schema projeto: `.ok/config.yml`) |
| **Graphify** | https://github.com/Graphify-Labs/graphify + [`docs/graphify/README.md`](../graphify/README.md) |
| **Renovate** | https://docs.renovatebot.com/ |
| **Release Please** | https://github.com/googleapis/release-please |
| **GitHub Actions** | https://docs.github.com/en/actions |

## Proibido para agentes

- Fixar versão antiga “por costume” sem checagem oficial e sem issue.
- Usar documentação não oficial como fonte primária quando existir doc do fabricante.
- Copiar APIs deprecadas — conferir changelogs/releases linked nos sites acima.

## Precedência

1. Este catálogo + URLs oficiais  
2. `docs/` e `brain/` (decisões de produto)  
3. Código existente no repositório  

Conflito entre código pinado e latest oficial: abrir bump (Renovate ou PR dedicado), rodar CI, atualizar `last_verified` aqui.