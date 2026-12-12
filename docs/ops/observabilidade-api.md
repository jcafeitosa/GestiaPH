---
title: Observabilidade da API — métricas RED, logs de acesso e /metrics
status: vigente (PR 1 de 4 da prontidão para produção)
owner: SRE
locale: pt-BR (técnico)
---

# Observabilidade da API

**Escopo deste PR (1 de 4):** métricas RED por rota, log de acesso JSON por requisição e endpoint `/metrics` protegido. Ainda **não**: SDK OpenTelemetry com exportação OTLP, dashboards e alertas como código. Ficam para PRs seguintes, depois de fixar a combinação de versões do SDK (ver "Pendências").

## Logs de acesso

Uma linha JSON por requisição, em `stdout`, com campos fixos:

| Campo | Conteúdo |
| --- | --- |
| `ts` | ISO 8601 UTC |
| `level` | `info`; `error` para 5xx |
| `msg` | `http_request` |
| `method` | verbo HTTP; qualquer verbo fora da lista vira `OTHER` |
| `route` | **template** da rota (`/v1/platform/coproperties/:id`); `(unmatched)` para 404 e para caminhos que pareçam dado pessoal |
| `status` | código HTTP |
| `duration_ms` | duração com uma casa decimal |
| `request_id` | `x-request-id` do cliente se for curto e simples (`[A-Za-z0-9-]`, 8 a 64 caracteres); senão um UUID novo |

**Nunca** entram: query string, IP, cookies, cabeçalhos, corpo, e-mail, id de usuário ou de copropiedad. A serialização passa por `redactForLog` (PLAT-20) como segunda camada.

Código: `apps/api/src/observability/http.ts`. Testes: `apps/api/src/observability/http.test.ts`.

## Métricas RED — `GET /metrics`

- Formato Prometheus texto (0.0.4). Séries por rota (template):
  - `gestiaph_http_requests_total{route}` (contador)
  - `gestiaph_http_errors_total{route}` (contador; só 5xx)
  - `gestiaph_http_request_duration_ms_sum{route}` (contador)
  - `gestiaph_http_request_duration_ms_max{route}` (gauge; máximo desde o início do processo)
- A duração é soma e máximo, não histograma. Histograma com buckets vem com o SDK OpenTelemetry.
- Agregado **em memória do processo**. Cada réplica tem o seu; reiniciar zera.

### Acesso

- `METRICS_TOKEN` não definido: o endpoint responde **404** (nada exposto).
- Definido: exige `Authorization: Bearer <METRICS_TOKEN>`. Sem token ou com token errado, **401**.
- Comparação em tempo constante (`timingSafeEqual` sobre SHA-256).
- Token com menos de 32 caracteres é recusado mesmo que coincida (401).
- Gerar o token com `openssl rand -base64 32`. Guardar no cofre de segredos (ver [gestion-de-secretos.md](gestion-de-secretos.md)), nunca no repositório.
- Em produção, o Nginx ou o gateway de borda **não** deve publicar `/metrics` para a internet. Coletar pela rede interna.

## Testes e verificação feitos

- `bun test src/observability src/env.test.ts`: 56 testes passam.
- Smoke em processo com `createApp()`: `/metrics` sem token configurado (com token configurado, sem cabeçalho) → 401; token errado → 401; token certo → 200; rota desconhecida aparece como `(unmatched)`; o e-mail na URL não aparece em nenhuma saída.

## Pendências (PRs seguintes)

1. **OpenTelemetry (SDK e OTLP).** Os pacotes `@opentelemetry/*` do npm estão em linhas de versão diferentes: `exporter-trace-otlp-http@0.302.0` depende de `sdk-trace@3.1.2`, e `sdk-trace-node` está em `2.12.0`. Antes de adicionar dependência, confirmar na documentação oficial a combinação estável para Bun e registrar em `docs/engineering/stack-catalog.md`.
2. **Dashboards e alertas como código** (Grafana ou equivalente, versionados em `infra/observability/`).
3. **Atributos de span** já existem em `span-attributes.ts` (PLAT-21); conectar quando o SDK entrar.
