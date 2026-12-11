---
name: ADR-036 Modelo de confiança dos GUC de tenant
description: Quem pode definir app.user_id, app.coproperty_id e app.management_company_id, e como o app garante que só o middleware os define.
status: proposed
date: 2026-12-11
owner: CTO
reviewers: CISO (pendente), QA (pendente)
---

# ADR-036: Modelo de confiança dos GUC de tenant

## Contexto

As policies de RLS (ADR-001) leem a identidade e o escopo de três GUC de transação: `app.user_id`, `app.coproperty_id` e `app.management_company_id`. Hoje eles são definidos com `set_config(..., true)` em `apps/api/src/tenant/rls.ts` e `request-tx.ts`, dentro da transação da requisição.

O CISO levantou que qualquer sessão com SQL arbitrário pode chamar `set_config` ou `SET` com esses nomes e trocar de tenant. Isso vale para o role `gestiaph_app`, que é o role de todas as sessões de tenant. A defesa atual depende só do código da aplicação não emitir esse SQL.

## Decisão

1. **Fonte única.** Os GUC são definidos só pelo middleware de tenant, a partir da sessão autenticada (Better Auth) e do vínculo ACTIVE (ADR-001, migração 0085). Nenhum outro módulo chama `set_config` ou `SET` sobre essas chaves.
2. **Escopo de transação.** Sempre `set_config(..., true)` (equivalente a `SET LOCAL`), dentro de uma transação por requisição. Nunca na sessão.
3. **Sem caminho de SQL arbitrário.** O app não expõe execução de SQL livre; consultas administrativas passam por funções do dono.
4. **Fail closed.** GUC ausente ou vazio devolve zero linhas (já é o comportamento atual). Testes cobrem GUC vazio.

## Endurecimentos avaliados

| Opção | Efeito | Custo | Recomendação |
| --- | --- | --- | --- |
| A. Só middleware + `SET LOCAL` (decisão acima) | Fecha o caminho normal | Depende de disciplina de código | **Adotar já** |
| B. Proibir `set_config` no role `gestiaph_app` | `set_config` é função do catálogo; revogar o `EXECUTE` do `gestiaph_app` impede a troca direta, mas quebra o middleware, que hoje usa esse role | Alto: exige função dona como intermediária | Avaliar: função `SECURITY DEFINER` do dono que recebe a identidade já validada pelo servidor |
| C. GUC assinado (token HMAC verificado pelo banco) | Mesmo com SQL arbitrário, a troca falha sem a chave | Chave no banco e rotação; mais complexo | Backlog, para depois de B |
| D. Identidade via `current_setting` de contexto do cliente de conexão (sem GUC) | Não é um GUC livre | Refactor grande | Descartado nesta fase |

Diagnóstico honesto: a opção B não é só um `REVOKE`. Como o middleware precisa de `set_config`, a alternativa é uma função dona que aceita a identidade e o escopo validados pelo servidor. Isso ainda confia no caller da função, então a garantia final depende de a própria função dona não aceitar dados não validados. O CISO decide se isso basta.

## Consequências

- Adotar a opção A agora (já é o desenho atual). O ADR fixa a regra e exige dois testes de regressão, na CI da API:
  1. **Estático (AST, não grep).** Nenhum `set_config`, `SET` ou `SET LOCAL` sobre chave `app.*` fora da lista de arquivos do middleware de tenant. O teste também olha SQL em template literal e concatenação, porque grep não pega isso. Acrescentar um arquivo à lista exige revisão do CTO e troca explícita do teste.
  2. **Comportamental (Postgres real, role `gestiaph_app`).** (a) Sem GUC, consultas a tabelas de tenant devolvem zero linhas e INSERT falha (fail closed). (b) Um `set_config(..., true)` some ao fim da transação e não vaza para a próxima requisição do pool. (c) Um `SET` de sessão não altera o escopo de uma transação já aberta; o app não emite `SET` de sessão sobre essas chaves (coberto pelo teste 1).
- A opção B vai para o backlog como implementação, com o desenho da função dona. Não é bloqueio do merge da fila.
- A opção C vai para o backlog de segurança, depois de B.
- Cada nova policy usa só esses três GUC; nenhuma policy nova lê identidade de outra fonte.

## Pendências

- Parecer do CISO sobre as opções B e C (pendente).
- Parecer do QA sobre o teste de regressão do `set_config` (pendente).
- Backlog: função dona para B; GUC assinado para C; regra de CI.
