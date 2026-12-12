# Revisão CISO: PR #524 (ONB-1), head c4e3c6bf (2ª rodada)

- Modelo: Claude Sonnet 5.5 (fallback autorizado pelo CEO; NIM sem orçamento)
- Sessão: separada, subagente de revisão sem edição de arquivos
- Head revisado: `c4e3c6bf901777695a7a035ec106ad050ef11db8`

## Veredito: APROVADO

Não há achado P0 nem P1 no diff. Restam apenas P2, que não bloqueiam o merge.

Os números de linha da migração são do arquivo novo `apps/api/db/migrations/0101_platform_tenant_shell_hardening.sql`. Os de `onboarding.ts` são aproximados, contados a partir do hunk do diff.

## Controles verificados

- **SECURITY DEFINER e search_path (migração:39).** A função fixa `search_path = pg_catalog, public, pg_temp`, com `pg_temp` por último. Isso evita sombreamento de objetos por schema temporário.
- **Gate de papel (migração:48-52).** A função exige `platform_operator` em `platform_role_grant` antes de qualquer escrita. Sem `app.user_id` ela falha com 42501.
- **Concorrência e idempotência (migração:53-62).** `FOR UPDATE` na conta serializa chamadas concorrentes. Um `ref_id` já preenchido devolve o shell existente sem recriar.
- **Escopo RLS (migração:76-78).** O GUC `app.management_company_id` é ajustado com `is_local = true` só em torno do INSERT e restaurado em seguida. Um raise posterior reverte tudo.
- **Auditoria (migração:80).** O INSERT em `platform_tenant_creation_audit` ocorre na mesma transação do shell. O teste "no shell and no audit row" cobre o caso de nome recusado.
- **Grants (migração:84-85).** `REVOKE ALL ... FROM PUBLIC` seguido de `GRANT EXECUTE` só para `gestiaph_app`.
- **Injeção.** Não há SQL dinâmico. `account_id` e o nome entram como parâmetros.
- **Validação do nome (migração:67-74).**
  - Recusa antes de normalizar, com code points explícitos em vez de classes POSIX dependentes de locale.
  - O conjunto recusado cobre C0 e C1, bidi, zero-width, fillers, tag block e U+2028/2029.
  - A normalização colapsa e apara espaços Unicode.
  - O limite é `char_length` entre 2 e 200.
- **Fonte relacional (`won_lead_id`).**
  - O CHECK `won_lead_kind_check` (migração:6-7) restringe `won_lead_id` a `management_company`.
  - `handleWinLead` grava o vínculo em `sales.ts`.
  - `runTenantCreated` deixou de ler o payload do outbox (`onboarding.ts` ~62-65).
- **Tratamento de erro (`onboarding.ts` ~70-78).**
  - A função roda em savepoint.
  - Só SQLSTATE conhecidos viram código de passo. Qualquer outro rethrow (500), sem vazar mensagem do banco.

## Achados da revisão anterior (head 0c5a741a)

Não tive o texto da revisão anterior. Mapeei pelos rótulos que o próprio diff cita (condições CISO 1 e 2, P1-1, P1-2, P1-3, P2-2, P2-4). Confirme na lista original.

| Item | Estado | Evidência |
|---|---|---|
| Condição CISO 1: backfill de contas legadas | Resolvido | Migração:11-33, regex de UUID dentro de CASE, `DISTINCT ON` pelo evento mais recente, join com `platform_lead`. O teste "backfill: the migration's own statement..." executa o SQL real da migração, inclusive os casos de chave malformada e lead inexistente. |
| Condição CISO 1 / P1-1: cobertura do backfill | Resolvido | Mesmo teste do item anterior. |
| Condição CISO 2 / P1-1: lista independente de code points | Resolvido | Teste `REFUSED_CODE_POINTS` com 22023 por code point, escrito sem copiar a regex da migração. |
| P1-2: o fluxo real grava `won_lead_id` | Resolvido | `sales.ts` (INSERT com `won_lead_id`) e o teste "handleWinLead writes won_lead_id, and tenant_created reads it from the real flow". |
| P1-3: mapa SQLSTATE → código de passo | Resolvido em parte | Mapa exportado e fixado por igualdade. Falta teste de runtime do 42501 (ver P2-4). |
| P2-2: `btrim` do Postgres vs `trim` do JS | Resolvido | Migração:71, colapso de whitespace Unicode seguido de `btrim(' ')`. Há teste positivo com U+3000, NBSP, U+1680, tab, CR/LF. |
| P2-4: fonte relacional em vez de payload | Resolvido | Coluna, CHECK e leitura em `onboarding.ts`. O teste "outbox event without won_lead_id is not used" fixa o comportamento. |

## Achados abertos (todos P2, não bloqueiam)

1. **P2-1: lista de recusa incompleta para a categoria Cf (migração:67).**
   - O comentário do teste diz que a lista independente vem das categorias Cc e Cf, mas ela é uma amostra.
   - Não cobre, por exemplo, U+0600-0605, U+06DD, U+070F, U+08E2, U+FFF9-FFFB, U+110BD e U+1D173-1D17A.
   - Também não cobre os variation selectors U+FE00-FE0F e U+E0100-E01EF.
   - Opções: ampliar a lista ou trocar por allow-list de categorias.
   - Se mantiver, corrija o comentário para dizer que é amostra.

2. **P2-2: 22023 também é usado para "não é management_company" (migração:58).**
   - O mapa TS associa todo 22023 a `legal_name_invalid` (`onboarding.ts` ~37-41).
   - Hoje o TS checa o `kind` antes, então só uma corrida de `kind` levaria a esse caminho.
   - Mesmo assim o erro ficaria rotulado de forma incorreta.
   - Use outro SQLSTATE para esse raise.

3. **P2-3: o backfill confia no payload do outbox sem checar o estágio do lead (migração:23-33).**
   - O join não filtra `l.stage = 'won'`.
   - É uma execução única e o risco é baixo.
   - Acrescente `AND l.stage = 'won'` por defesa em profundidade.
   - `won_lead_id` também não tem UNIQUE nem índice, então dois accounts poderiam apontar para o mesmo lead.

4. **P2-4: o 42501 só é fixado por igualdade de objeto (teste do mapa SQLSTATE).**
   - O próprio teste admite que não há seed com um papel que leia a conta mas não seja operador.
   - A tentativa negada também não deixa trilha de auditoria, porque o raise reverte a transação.
   - Vale registrar como risco aceito.

5. **P2-5: o gate de papel lê `app.user_id`, um GUC de sessão (migração:36 e 48).**
   - Quem executa SQL arbitrário como `gestiaph_app` poderia definir esse valor.
   - Isso é igual ao modelo de RLS já existente e não é regressão deste PR.
   - Registre como premissa: a segurança depende de o app ser a única origem de SQL.

6. **P2-6: o pré-check em TS conta UTF-16 (`onboarding.ts` ~68-69).**
   - `name.length` conta unidades UTF-16 e o banco usa `char_length` (code points).
   - Nomes com caracteres astrais podem ser recusados no TS mesmo sendo válidos no banco.
   - A falha é fechada, então não há risco de segurança, só inconsistência.

## O que falta para aprovar

Nada bloqueante. Recomendo tratar os P2-1, P2-2 e P2-3 no próprio PR ou abrir follow-ups explícitos. Os P2-4 a P2-6 podem ficar registrados como risco aceito no ADR-050.
