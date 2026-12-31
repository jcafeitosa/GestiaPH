---
title: ADR-051 — Paridade entre o ambiente local (OrbStack) e a infra de deploy
status: accepted
decision_date: 2026-12-11
decided_by: Líder de infraestrutura e SRE (proposta), executado por System Designer GestiaPH per regra Julio 16/12. Pendência: aprovação do CEO para nomes de perfis e script dev:up (item a) antes do PR de implementação. Crítico reavalia em PR. Revogável por Julio.
locale: pt-BR
---

# ADR-051: Paridade entre o ambiente local (OrbStack) e a infra de deploy

## Contexto

Hoje a infra está espalhada em três lugares que não se falam bem:

1. `compose.yaml` e `compose.analytics.yaml` na raiz, com serviços, redes e volumes padronizados só em parte (`db`, `mqtt`, `radius`, `migrate`, `api`, `redis`, `seaweedfs`, `egress`, `livekit`, `edge-*`, `web`, `site`, `analytics-*`). Os perfis (`edge`) existem, mas não há regra clara de quando usar cada um.
2. `infra/deploy/` (Kustomize: `base/` e `overlays/local-staging/`, mais Argo CD em `argocd/`), que já espelha a API com secrets separados (`gestiaph-api-secrets`, `gestiaph-migrate-secrets`) e NetworkPolicy.
3. `infra/tofu/` (skeleton de IaC com módulos `cluster`, `database`, `dns`, `network`), ainda sem recursos de nuvem, pelo ADR-033.

Consequências observadas: nomes de serviço e de variável diferem entre compose e Kustomize, o hot reload do frontend e do backend roda fora do compose (a thread "Rodar frontend e backend com recarga automática" está subindo isso no Mac), e não há um comando único para subir o conjunto. Quem desenvolve não consegue dizer com certeza que o que passou localmente passa em staging.

Restrições: G-TENANT (API como `gestiaph_api`, migrações como `gestiaph_owner`, FORCE RLS), segredos fora do repositório, imagens fixadas por digest, e o ADR-033 (K8s gerenciado, GitOps, IaC em `infra/`).

## Decisão (proposta)

### 1. Um único arquivo de composição para dev, organizado por perfis
- `compose.yaml` é a fonte de verdade do ambiente local. `compose.analytics.yaml` vira um perfil (`analytics`) dele, não um arquivo à parte.
- Perfis por domínio: `core` (db, migrate, api, web, site), `realtime` (livekit, egress, redis, seaweedfs, mqtt), `access` (radius), `edge` (edge-*), `analytics`. `core` é o padrão.
- Nomes de serviço e de variável iguais aos do Kustomize (`api`, `web`, `migrate`, `db`), para que um teste local aponte para o mesmo contrato que o overlay de staging.
- Redes: `app` (interna) e `edge`, como hoje. Volumes nomeados só para estado; código entra por bind mount.
- Hot reload: `compose.dev.yaml` (override, carregado por padrão em dev) monta `apps/api` e `apps/web` com `bun --watch` / Vite HMR. Imagens de produção continuam por `apps/api/Dockerfile` e o build da web.
- Healthcheck em todo serviço que outro depende. `depends_on` usa `service_healthy` ou `service_completed_successfully`.
- `.env.example` é o único inventário de variáveis locais. Valores são de dev e nunca reaproveitados em produção.
- Um comando: `bun run dev:up` (script em `scripts/dev/`), que valida `.env`, sobe o perfil padrão e espera os healthchecks. `dev:down` faz o inverso sem apagar volumes; apagar dados exige o comando separado e a aprovação de Julio (`gestiaph_db-data`).

### 2. Espelho em produção via Kustomize, não via compose
- `infra/deploy/base/` é a única definição de API, web, site, workers, migrate e NetworkPolicy. `overlays/local-staging/` (OrbStack/k3d) e `overlays/staging/`, `overlays/production/` (nuvem) só mudam réplicas, hosts, secrets e digests.
- O compose e o overlay local usam os mesmos nomes de serviço e de variável; uma divergência vira teste que falha no CI (lint de contrato entre `compose.yaml` e `infra/deploy/base`).
- Ao subir a nuvem, o que muda é o provedor. Os manifestos não mudam, e as variáveis entram por External Secrets, nunca por arquivo no repositório.

### 3. Fronteira explícita
- Dev local não é produção. Não existe `WOMPI_*` real, chaves reais ou dados de cliente no compose.
- Postgres, Redis, NATS e MQTT de produção ficam fora do cluster (gerenciados ou em rede privada), como já decidido no ADR-033. O compose local os imita, não os substitui.

## Alternativas

| Opção | Prós | Contras |
| --- | --- | --- |
| **A. Compose com perfis e override de dev, Kustomize como espelho de produção** (esta proposta) | Um comando sobe tudo; contrato de nomes testado no CI; mudança pequena e incremental sobre o que já existe | Exige disciplina para manter os dois em sincronia |
| B. Tudo em Kustomize, inclusive local (k3d) | Um único formato em todo lugar | Ciclo de feedback mais lento para quem só mexe em front; mais peso no Mac |
| C. Tilt ou Skaffold como orquestrador de dev | Hot reload e logs bons | Mais uma ferramenta a manter; compose já cobre o caso |
| D. Manter como está | Nenhum custo agora | Divergência cresce a cada módulo; sem garantia de paridade |

## Consequências

- Os PRs são pequenos e por área: (a) `compose.yaml` com perfis e `compose.analytics.yaml` absorvido; (b) `compose.dev.yaml` com hot reload e o script `dev:up`; (c) lint de contrato compose × Kustomize no CI; (d) runbook atualizado.
- A thread "Rodar frontend e backend com recarga automática" entrega o item (b) do ponto de vista do desenvolvedor. Esta proposta define o formato; ela aplica.
- Não muda o schema, as migrações nem o comportamento de RLS.

## Pendências

- Nomes de perfis e do script de dev: aprovação do CEO antes do PR (a).
- Revisão de arquitetura (system-designer e solutions-architect) e revisão de QA antes do merge, conforme o processo do projeto.
