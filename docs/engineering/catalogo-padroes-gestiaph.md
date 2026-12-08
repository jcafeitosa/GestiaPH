---
title: Catálogo de design patterns — GestiaPH
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
owner_roles: [dp, cto]
debate: docs/programa/debates/debate-dp.md
---

# Padrões obrigatórios (API e fronteiras)

## 1. Backend (`apps/api`)

| Pattern | Uso | Anti-pattern |
| --- | --- | --- |
| **Module controller** | `src/modules/<ctx>/index.ts` Elysia com `prefix` | Rotas flat infinitas em `app.ts` |
| **Service** | Regra de negócio sem import `elysia` | `Context` em classe de domínio |
| **Repository** | SQL/Drizzle + transação RLS | Query em route handler |
| **Adapter** | Wompi, OEM, DIAN PT, **bancos MCP** (ADR-017) | `fetch` direto espalhado |
| **MCP adapter registry** | `integrations/mcp/` + `packages/mcp-adapters/*` | Cliente HTTP duplicado por módulo |
| **Domain service** | GestiaPH Sign M36, Baileys WA | Lógica en `signatures/`, `integrations/whatsapp/` — não adapter terceiro e-sign/BSP |
| **Outbox** | Webhooks e side-effects | Side-effect antes commit DB |
| **Macro `auth`** | Session Better Auth | Só header dev em prod |

Estrutura feature: ver [Elysia best practice](https://elysiajs.com/essential/best-practice).

## 2. Multi-tenant

1. Header `X-Coproperty-Id` validado vs membership.
2. `SET LOCAL app.coproperty_id` na mesma transação da escrita.
3. Jobs: conexão dedicada com contexto ou mensagem com `coproperty_id` + check.

**Proibido:** filtro ORM único sem RLS; dev auth em `NODE_ENV=production`.

## 3. Anti-padrões (lista vermelha)

- Import de `service.ts` / `repository.ts` de **outro** módulo.
- Publicar MQTT no caminho síncrono do HTTP.
- DTO diferente entre `packages/contracts` e validação API.
- Logar email, documento, biométrica raw.
- «Temporary» bypass RLS sem issue + data remoção.

## 4. Frontend SaaS (`apps/web`)

- **TanStack Query** keys: `['coproperty', copropertyId, …]`.
- Mutations invalidam escopo tenant.
- Auth: `better-auth` client + organization/active coproperty alinhado API.

Marketing (`apps/marketing`): estático; CTA para `app.` — sem session tenant.

## 5. Testes

- Elysia: `app.handle(new Request(...))`.
- Obrigatório: teste regressão cross-tenant por módulo com DB (ou guard) — ver `tenant-guard.test.ts`.
- Adapters: testes com mock HTTP + timeouts.

## 6. Evolução

Novo padrão transversal → debate DP + entrada neste catálogo antes uso em 2+ módulos.