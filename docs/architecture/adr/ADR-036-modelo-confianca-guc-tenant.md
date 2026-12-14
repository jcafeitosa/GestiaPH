---
name: ADR-036 Modelo de confiança dos GUC de tenant
description: Quem pode definir app.user_id, app.coproperty_id e app.management_company_id, e o caminho para que só o servidor os derive.
status: accepted (opção A agora; B' é gate de go-live)
date: 2026-12-11
owner: CTO
decision: CEO, [DECIDIDO-CEO 2026-12-11, revogável], seguindo o parecer do CISO
---

# ADR-036: Modelo de confiança dos GUC de tenant

## Contexto

As policies de RLS (ADR-001) leem a identidade e o escopo de três GUC de transação: `app.user_id`, `app.coproperty_id` e `app.management_company_id`. Hoje são definidos com `set_config(..., true)` em `apps/api/src/tenant/rls.ts` e `request-tx.ts`, dentro da transação da requisição.

O CISO levantou que qualquer sessão com SQL arbitrário pode chamar `set_config` ou `SET` com esses nomes e trocar de tenant. Isso vale para o role `gestiaph_app`, que é o role de todas as sessões de tenant. Hoje a defesa depende só de o código da aplicação não emitir esse SQL.

## Decisão

Duas etapas, com datas e gates distintos.

**Etapa 1 (agora): opção A.**
1. **Fonte única.** Só o middleware de tenant define os GUC, a partir da sessão autenticada (Better Auth) e do vínculo ACTIVE (migração 0085). Nenhum outro módulo chama `set_config` ou `SET` sobre essas chaves.
2. **Escopo de transação.** Sempre `set_config(..., true)` (equivalente a `SET LOCAL`), dentro de uma transação por requisição. Nunca na sessão.
3. **Sem SQL montado por string** com nomes ou valores de tenant.
4. **Fail closed.** GUC ausente ou vazio devolve zero linhas (comportamento atual).
5. **Testes de regressão no CI** (especificados pelo QA, commit b446621):
   - Teste estático (AST) que falha se houver `set_config` ou `SET` de chave `app.*` fora do middleware.
   - Teste comportamental em Postgres real: sem GUC a consulta devolve zero linhas; o GUC da transação não vaza para o pool; um `SET` de sessão não altera uma transação aberta.

**Etapa 2 (P1, gate de go-live): opção B'.** Token opaco de sessão e uma função dona (`SECURITY DEFINER`, dono não superusuário) que recebe o token, deriva `user_id`, copropiedad e o vínculo ACTIVE no próprio banco, e só então define os GUC. O `gestiaph_app` perde o `EXECUTE` em `set_config` para essas chaves. Nenhum módulo vai a produção antes da B'.

## Opções avaliadas

| Opção | Efeito | Decisão |
| --- | --- | --- |
| A. Só middleware, `SET LOCAL`, teste de regressão | Fecha o caminho normal; depende de disciplina e de CI | **Adotada agora (etapa 1)** |
| B'. Token opaco + função dona que deriva tudo no banco | A identidade não vem do caller; o `gestiaph_app` não define GUC de tenant | **P1 de plataforma, gate de go-live (etapa 2)** |
| C. GUC assinado (HMAC verificado pelo banco) | Mesmo com SQL arbitrário, a troca falha sem a chave; chave e rotação no banco | **Backlog, sem prioridade** |
| Proibir `set_config` só revogando `EXECUTE` sem função dona | Quebra o middleware atual | Descartada |

## Consequências

- Os módulos que já estão na fila (incluindo M43) entram com a opção A. Quando a B' entrar, eles migram; cada migração de módulo vira um item do backlog.
- O teste de regressão do CI passa a ser requisito do merge de qualquer PR que toque `apps/api/src/tenant/`.
- Enquanto a B' não entrar, nenhum tenant em produção: go-live bloqueado.

## Pendências

- Implementação da B' (P1 de plataforma) e migração por módulo: backlog.
- Implementação da C: backlog, sem prioridade.
- Parecer do QA sobre os dois testes de regressão: especificação entregue no commit b446621; implementação no CI pendente.

## Fatia da B' implementada (2026-12-14, M43 #557)

A migração `0135_app_session_context.sql` adiciona `app_enter_session_context(p_session_token text, p_coproperty_id uuid)`, uma função `SECURITY DEFINER` do dono, com `search_path` fixo e timeouts, `EXECUTE` revogado de `PUBLIC` e concedido só a `gestiaph_app`. Ela lê a linha da sessão do Better Auth pelo token opaco (recusando sessão vencida), exige membresía do usuário na copropriedade e um vínculo `coproperty_management` ACTIVE e não encerrado, deriva a administradora do vínculo (nunca do chamador) e só então define `app.user_id`, `app.coproperty_id` e `app.management_company_id` na transação. Em qualquer recusa ela limpa os três e não devolve linha (fail closed). O caminho de requisição de tenant (`apps/api/src/tenant/request-tx.ts`) passou a usá-la no lugar de `set_config` com valores resolvidos pela aplicação.

Testes: `apps/api/src/tenant/session-context.test.ts` (Postgres real) cobre token válido com escopo derivado e leitura isolada, token de outra copropriedade sem membresía, token vencido, membresía sem vínculo ACTIVE, usuário sem membresía, token vazio/desconhecido, e a negação de leitura direta da tabela de sessão ao papel do app; `apps/api/src/tenant/request-tx.test.ts` cobre o caminho HTTP completo.

O que falta para fechar a B': revogar `EXECUTE` de `set_config` para `gestiaph_app` e migrar todos os demais pontos que definem GUC (guard, `owner-write`, repositório de contra-assinatura M43, testes e harnesses). Esta fatia não declara a B' completa nem muda o estado do gate de go-live.

## Fechamento do gate G-TENANT (2026-12-11)

- **Decisão:** G-TENANT cumprida de novo, [DECIDIDO-CEO 2026-12-11, revogável], com a assinatura do CISO sobre a main `8d9152ed`.
- **Evidência:** #496 (login `gestiaph_api` NOINHERIT sem membership no dono, teste de catálogo no CI, helpers de dono só em teste e seed), #498 (runtime da API em `gestiaph_api` no compose e no deploy) e #500 (`DATABASE_URL` é o login `gestiaph_api`; migrações usam `MIGRATE_DATABASE_URL`).
- **Ressalvas que não bloqueiam:**
  1. Fallback do migrate no compose: enquanto o compose aceitar o caminho anterior como fallback, a separação de credenciais depende do operador.
  2. Senhas distintas e rotação em produção: ficam no runbook do SRE (`docs/ops/runbook-db-owner-role.md`) e não são verificadas pelo CI.
- **Continua valendo:** a etapa 2 (B') segue como gate de go-live. Nenhum tenant em produção antes dela.
