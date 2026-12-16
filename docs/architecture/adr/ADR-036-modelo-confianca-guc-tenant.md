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

## Fatia da etapa 2 implementada (2026-12-14)

Primeira fatia verificável da opção B', sem fechar o gate de go-live:

- **Função dona:** `app_enter_tenant_scope(p_session_token text, p_coproperty_id uuid)` na migração 0137. É `SECURITY DEFINER` do dono da migração (não superusuário), com `search_path` fixado e timeouts. Recebe só o token opaco da sessão e a copropiedade; deriva `user_id`, a membresía e o vínculo ACTIVE de `coproperty_management` no próprio banco, e então define `app.user_id`, `app.coproperty_id` e `app.management_company_id`. Nenhum parâmetro nomeia um usuário.
- **Recusas:** uma mensagem única, `tenant_scope_denied` (SQLSTATE 28000), para token desconhecido ou vencido, sem membresía e sem vínculo ativo; os GUC definidos antes da recusa são limpos.
- **Uso:** `requireTenantContext` (`tenant/guard.ts`) e `withTenantRequest` (`tenant/request-tx.ts`) derivam a identidade por essa função no caminho de produção. Teste com Postgres: `apps/api/src/tenant/tenant-scope-function.test.ts`.
- **Re-checagem antes do commit (GES-62, #357, critério 2 do RF-075):** a membresía derivada no início da transação é conferida de novo antes do commit, com `SELECT 1 FROM memberships … FOR SHARE` (`assertMembershipHeldInTx`, `tenant/rls.ts`), chamada por `withDerivedTenantScope` e `withTenantRequest`. Sem linha, lança `tenant_scope_denied` e a transação inteira faz rollback: uma revogação commitada durante a request recusa as escritas dela. O `FOR SHARE` segura uma revogação concorrente até o commit, então não cabe uma janela entre a checagem e a escrita. Teste: `apps/api/src/tenant/tx-membership-recheck.test.ts` (revogação antes da escrita → recusada; sem revogação → gravada).
- **O que falta para o go-live:** revogar `EXECUTE` de `set_config` do `gestiaph_app`, depois de mover os GUC restantes (hash de token da convocatória, pareamento edge) e a trava do abridor M43 para funções próprias. Até lá, a etapa 1 (opção A) continua sendo a defesa contra SQL arbitrário.

## Fechamento do gate G-TENANT (2026-12-11)

- **Decisão:** G-TENANT cumprida de novo, [DECIDIDO-CEO 2026-12-11, revogável], com a assinatura do CISO sobre a main `8d9152ed`.
- **Evidência:** #496 (login `gestiaph_api` NOINHERIT sem membership no dono, teste de catálogo no CI, helpers de dono só em teste e seed), #498 (runtime da API em `gestiaph_api` no compose e no deploy) e #500 (`DATABASE_URL` é o login `gestiaph_api`; migrações usam `MIGRATE_DATABASE_URL`).
- **Ressalvas que não bloqueiam:**
  1. Fallback do migrate no compose: enquanto o compose aceitar o caminho anterior como fallback, a separação de credenciais depende do operador.
  2. Senhas distintas e rotação em produção: ficam no runbook do SRE (`docs/ops/runbook-db-owner-role.md`) e não são verificadas pelo CI.
- **Continua valendo:** a etapa 2 (B') segue como gate de go-live. Nenhum tenant em produção antes dela.
