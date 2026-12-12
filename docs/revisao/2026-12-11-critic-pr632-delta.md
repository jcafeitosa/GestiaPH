# Parecer delta do crítico: PR #632 no head e2f0f8d8

**PR:** #632 · **Branch:** `claude/directorio-validation-api` · **Delta:** `104a6a8..e2f0f8d8` (merge da main com o compose do #600)
**Veredito:** APROVADO COM RESSALVAS · nenhum achado bloqueante

O parecer completo da validação do directorio está em `2026-12-11-critic-pr632.md` e segue válido. Este delta cobre só `.env.example`, `compose.yaml`, `.github/workflows/ci.yml`, `compose.analytics.yaml` (removido) e `docs/ops/analytics-sitio.md`.

## Achados

| Severidade | Onde | Achado | Ação sugerida |
|---|---|---|---|
| Média | `.env.example:99-101` | `ANALYTICS_DB_PASSWORD` e `ANALYTICS_APP_SECRET` deixaram de ser vazios (falha fechada) e passaram a ter valores literais `change-me-local-only-...`. Se alguém copiar o arquivo para um ambiente exposto, sobe o Umami com segredos conhecidos. | Deixar vazios e gerar em dev, ou documentar um guard para produção. |
| Baixa | `.env.example:2-6` | `COMPOSE_PROFILES` inclui `analytics` por padrão: todo `docker compose up` em dev sobe Umami e Postgres extras. É decisão de produto; ADR-051 apoia. | Confirmar que o padrão ativo é desejado. |
| Baixa | `compose.yaml:372` | `ANALYTICS_PORT` tem default 3100 e não está no `.env.example`. Já era assim antes. | Documentar a variável. |
| Baixa | `docs/architecture/adr/ADR-051-paridade-dev-local-e-producao.md:15, 55` | Citam `compose.analytics.yaml`. São referência histórica; a decisão (linha 26) é virar perfil. | Nenhuma ação obrigatória. |

## Verificado

1. `compose.yaml` carrega como YAML válido. Serviços `analytics-db` e `analytics` usam o perfil `analytics`. `analytics` expõe porta só em 127.0.0.1; `analytics-db` não expõe porta. Ambos ficam só na rede `analytics`, isolados da rede `app`.
2. Nenhum token ou senha real no diff. Imagem do Umami segue fixada por tag e digest.
3. `grep` no repositório: a única referência a `compose.analytics` é o ADR-051.
4. `ci.yml`: o passo que gera valores aleatórios mascarados inclui as duas variáveis novas. Necessário, porque o `:?` do compose é avaliado mesmo para perfis inativos.
5. `docs/ops/analytics-sitio.md` bate com o compose (serviço, perfil, volume, porta 3100 em loopback).

## Limites

Não subi containers nem rodei o CI. Não revisei de novo a parte do directorio.
