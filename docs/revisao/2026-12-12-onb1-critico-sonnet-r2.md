# Revisão CRÍTICO, PR #524 (ONB-1), head c4e3c6bf (2ª rodada)

- Modelo: Claude Sonnet 5.5 (fallback autorizado pelo CEO; NIM sem orçamento)
- Sessão: separada, subagente de revisão sem edição de arquivos
- Head revisado: `c4e3c6bf901777695a7a035ec106ad050ef11db8`

## Veredito: APROVADO (com ressalvas P2, nenhuma bloqueante)

Não encontrei P0 nem P1 no diff. A função não abre brecha de isolamento entre tenants:
- Continua `SECURITY DEFINER` com `search_path` fixo e `pg_temp` por último.
- `REVOKE` de PUBLIC e `GRANT` apenas a `gestiaph_app`.
- Checa `platform_operator`.
- Usa `FOR UPDATE` e é idempotente por `ref_id`.
- Restaura o GUC `app.management_company_id` depois do insert.

A fonte do nome legal agora é relacional (`won_lead_id` com CHECK de `kind`) e não vem mais do payload do outbox.

## Achados anteriores (head 0c5a741a) resolvidos

Não recebi o texto da revisão anterior. Os itens abaixo são inferidos dos rótulos nos comentários e testes do diff, então confirme a correspondência.

- **P2-4, fonte relacional:** resolvido. Coluna `won_lead_id` com FK e CHECK (migração linhas 5-7), `handleWinLead` grava o campo (`sales.ts`) e `runTenantCreated` faz join por `a.won_lead_id`. O teste "outbox sem won_lead_id não é usado" cobre o caso.
- **P2-2, normalização e validação do nome:** resolvido. Rejeita controles e marcas bidi/zero-width antes de normalizar, colapsa espaços Unicode e só então faz `btrim(' ')` (migração 67-72). Há teste direto com NBSP, U+3000, U+1680, tab e CRLF.
- **Condição 1 do CISO, backfill:** resolvido. A regex no `CASE` evita falha de cast, `DISTINCT ON` pega o evento mais recente e o join ignora lead inexistente. O teste executa o próprio trecho da migração, com payload malformado e lead órfão.
- **P1-1 (backfill e lista independente de code points), P1-2 (fluxo real won -> tenant_created):** resolvidos pelos testes adicionados.
- **P1-3, mapa SQLSTATE e savepoint:** resolvido em parte. O savepoint (`onboarding.ts:80-84`) mantém a transação do run viva, e o erro vira `failed` com código, o que o teste de U+200B demonstra. O mapa em si só está "fixado" por um teste fraco (ver P2-2 abaixo).

## Achados abertos

**P2-1: lista de bloqueio incompleta para a categoria Cf**
- `0101_...sql:67` e `onboarding-tenant-db.test.ts` ~387-396.
- A faixa `\2060-\2069` deixa de fora U+206A a U+206F, que são Cf (controles de format deprecados).
- Também ficam de fora outros Cf, como U+FFF9-FFFB, U+0600-0605, U+06DD, U+070F e U+08E2.
- O comentário da migração e o do teste dizem cobrir "Cc e Cf", o que não é verdade.
- A lista "independente" do teste tem as mesmas lacunas, então não as detecta.
- Sugestão: incluir `\206A-\206F` e `\FFF9-\FFFB` e ajustar o comentário. Para os demais, ou ampliar a lista ou assumir explicitamente que é uma denylist parcial.

**P2-2: teste do mapa SQLSTATE é tautológico**
- `onboarding-tenant-db.test.ts` ~507-510.
- O `expect(TENANT_SHELL_ERRORS).toEqual({...})` só compara a constante com ela mesma.
- Ele não exercita 42501 nem P0002 em runtime.
- O comentário diz que não há papel sem operator no seed, mas a chamada direta da função com um usuário sem grant daria 42501. O teste já usa `salesId`, que provavelmente serve.
- P0002 sai de uma chamada direta com uuid inexistente.
- Não há, no diff, teste negativo de autorização da função. Pode existir fora do diff.

**P2-3: backfill testado sob contexto diferente do da migração**
- `0101_...sql:11-33` e o teste em `asOperator`.
- O teste roda o backfill com o contexto de `asOperator`. A migração roda com o papel de migração.
- Com FORCE RLS em `platform_client_account` ou `platform_outbox_event`, o `UPDATE` pode não afetar nenhuma linha em produção e as contas antigas passariam a dar `lead_not_found`. Isso falharia sem erro.
- O diff não permite afirmar que isso acontece.
- Peço confirmação de que o papel da migração enxerga as linhas (BYPASSRLS ou owner sem FORCE) ou que as policies permitem o acesso.
- Também falta desempate no `ORDER BY t.account_id, t.created_at DESC` caso haja `created_at` igual.

**P2-4: código de erro ambíguo e validação duplicada**
- A função usa 22023 tanto para "não é management_company" (migração 58) quanto para nome inválido (73). O mapa traduz sempre para `legal_name_invalid`. Hoje o `kind` é checado antes no TS, então não se manifesta.
- O pré-check em JS (`onboarding.ts:72-73`) mede `.length` em UTF-16 e antes do colapso de espaços, enquanto o PG usa `char_length` depois do colapso. Eles podem divergir em nomes limítrofes. Sugiro deixar a função como única fonte da regra ou documentar a divergência.

**P2-5: verificações de higiene**
- `runTenantCreated` passou a ser `export` (`onboarding.ts:56`), mas nada no diff o usa.
- `sqlState` foi renomeado e exportado como `sqlStateOf`. O corpo de `isExclusionViolation` fica fora do diff, então confirme que não restou nenhum `sqlState(` (o typecheck deve pegar).
- O diff não toca `schema.ts`. Se `platform_client_account` está declarada lá, `won_lead_id` ficará fora do schema Drizzle e gerará deriva no próximo `drizzle-kit generate`.

## O que falta para aprovar

Nada bloqueante. Antes do merge, recomendo:
1. Confirmar o P2-3 (backfill sob o papel de migração).
2. Incluir U+206A-206F e U+FFF9-FFFB, ou corrigir os comentários (P2-1).
3. Trocar o teste tautológico por chamadas diretas de 42501 e P0002 (P2-2).
4. Verificar a deriva do `schema.ts` e os usos restantes de `sqlState` (P2-5).
