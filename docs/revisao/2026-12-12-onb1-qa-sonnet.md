# Revisão QA — PR #524 (ONB-1), head 0c5a741a

- Modelo: Claude Sonnet 5.5 (fallback autorizado pelo CEO, exit 75 do route.sh; NIM sem orçamento)
- Sessão: separada, subagente de revisão sem edição de arquivos
- Head revisado: `0c5a741a3a9650a86552ce513962a436256fb62d`

**Veredito: REPROVADO** (condicional). Não encontrei P0. Há três P1 de cobertura, e cada um deixa sem teste um caminho que o PR introduz ou altera. Os números de linha abaixo vêm dos hunks do diff e podem ter ±2 de erro nos arquivos `.ts`.

## Achados

### P1

1. **O backfill de `won_lead_id` não tem teste.** Arquivo: `apps/api/db/migrations/0101_platform_tenant_shell_hardening.sql:8-33`.
   - É a "CISO condition 1", e a lógica é não trivial: `DISTINCT ON` pelo evento mais recente, regex de UUID dentro de `CASE`, join que descarta lead inexistente e a guarda `a.won_lead_id IS NULL`.
   - Nenhum teste do diff exercita esse caminho. As fixtures gravam `won_lead_id` direto no `INSERT`.
   - Sem teste de migração sobre base populada, não há verificação de:
     - payload malformado (a regex deve pular o evento sem abortar a migração);
     - dois eventos `won` para a mesma conta (deve vencer o mais recente);
     - lead inexistente;
     - conta `coproperty` (a CHECK não pode falhar).
   - Contas antigas que não casarem ficam com `won_lead_id` nulo. Nesse caso `tenant_created` passa a retornar `lead_not_found` para sempre, e o diff não mostra teste nem remediação para isso.

2. **O produtor de `won_lead_id` não é testado.** Arquivo: `apps/api/src/modules/platform/sales.ts:186-187` (`handleWinLead`).
   - Se esse `INSERT` perder a coluna, todo `tenant_created` de contas novas falha com `lead_not_found`.
   - O diff não adiciona nenhum teste de `handleWinLead` que verifique `won_lead_id`. A fixture de `onboarding-tenant-db.test.ts:152` insere a coluna manualmente e contorna o fluxo real.
   - Pode existir cobertura em outro arquivo, mas não aparece no diff. Falta pelo menos uma asserção de ponta a ponta: ganhar o lead, ler `won_lead_id` da conta e rodar `tenant_created`.

3. **O mapeamento `TENANT_SHELL_ERRORS` e o relançamento de erro estão sem teste.** Arquivo: `apps/api/src/modules/platform/onboarding.ts:~37-42` e `~76-84`.
   - Só `22023` → `legal_name_invalid` é coberto, pelo teste bidi.
   - Sem teste ficam:
     - `42501` → `platform_role_required`;
     - `P0002` → `account_not_found`;
     - o `throw error` para SQLSTATE não mapeado (o caminho 500, que o comentário declara explicitamente).
   - Isso é relevante porque o `try/catch` com savepoint é a mudança de comportamento central do PR em TS.

### P2

4. **O teste "direct call" não faz o que o título promete.** Arquivo: `onboarding-tenant-db.test.ts:~347-355`.
   - O título diz "rejects control characters **and ignores edge whitespace**", mas só testa `\u0007` e espera `22023`.
   - Não há caso positivo de normalização: `btrim` com NBSP/tab/CR/LF/FF nas bordas, e colapso de espaços internos para um só. Falta também conferir o `legal_name` gravado em `management_companies`.
   - Esse teste também não confirma que não foi criado shell nem linha de auditoria (`platform_tenant_creation_audit`) após a rejeição. O teste bidi confere só `ref_id`.

5. **O teste de ponta a ponta cobre só um caractere no meio do nome, escrito como literal invisível.** Arquivo: `onboarding-tenant-db.test.ts:~323`.
   - `Admin​ONB` tem um caractere de largura zero embutido no fonte. Isso é ilegível e frágil num editor ou formatador. Use `"​"` explícito.
   - O `trim()` do JS em `onboarding.ts:~72` remove U+FEFF, U+2028 e U+2029 nas bordas **antes** de chamar a função. Esses caracteres nas bordas são silenciosamente aceitos pelo runner, mas rejeitados na chamada direta. Falta teste e decisão explícita sobre esse comportamento divergente.

6. **A validação de tamanho diverge entre JS e Postgres.** Arquivo: `onboarding.ts:~72-73` contra a migração `:68-70`.
   - O JS conta unidades UTF-16 (`length`) e o Postgres conta code points (`char_length`). Nomes com caracteres astrais (emoji) podem ser aceitos num lado e recusados no outro, nos limites 2 e 200.
   - Não há teste de borda para 1, 2, 200 e 201 caracteres, nem com caracteres astrais.

7. **O teste de "todos os code points" é circular e a classe pode estar incompleta.** Arquivo: `onboarding-tenant-db.test.ts:~358-381`, migração `:64`.
   - O teste itera exatamente os mesmos intervalos da regex, então só prova consistência interna.
   - A classe não inclui, por exemplo, U+2060–U+2064 (word joiner e operadores invisíveis), U+061C (marca bidi árabe) e U+180E. Se a intenção é "bidi/zero-width", vale decidir isso e testar um caso fora da lista (negativo ou positivo).

8. **Reprodutibilidade dependente de locale.** Arquivo: migração `:67` e `:71`.
   - `[[:space:]]` e `[[:cntrl:]]` do Postgres dependem de `lc_ctype`/collation para caracteres não ASCII (NBSP interno, controles C1 U+0080–U+009F).
   - O único teste de controle usa U+0007 (ASCII), e nada cobre C1 nem NBSP interno. O resultado pode diferir entre a base de CI e a de produção. Fixe o locale do teste ou cubra esses casos explicitamente.

9. **`attempts` não é verificado.** Arquivo: `onboarding-tenant-db.test.ts:~322-327`.
   - O comentário de `onboarding.ts` afirma que o savepoint existe para que "attempts and last_error_code are recorded", mas o teste só assere `status` e `last_error_code`.
   - Falta asserir o incremento de `attempts`. Falta também um segundo `retry` após corrigir o nome, para provar que o run continua utilizável.

## O que falta para aprovar

- Teste de migração/backfill sobre dados pré-existentes: evento válido, duplicado, malformado, lead inexistente e conta `coproperty` (P1-1). Se aceitarem contas antigas sem match, documente e teste o comportamento.
- Teste de `handleWinLead` (ou de ponta a ponta) que prove que `won_lead_id` é gravado e alimenta `tenant_created` (P1-2).
- Testes do mapeamento `42501` e `P0002`, e do relançamento de SQLSTATE não mapeado (P1-3).
- Corrigir ou renomear o teste "ignores edge whitespace" e adicionar o caso positivo de normalização, com asserção de que não houve shell nem auditoria nos casos de rejeição (P2-4).
- Substituir o literal invisível por `​`, e decidir e testar o comportamento do `trim()` do JS nas bordas e a divergência `length` contra `char_length` (P2-5, P2-6).
- Os P2-7, P2-8 e P2-9 são recomendados. Não bloqueiam sozinhos, mas P2-8 afeta a reprodutibilidade entre ambientes.
