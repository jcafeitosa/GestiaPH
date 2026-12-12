# QA da PR #228 (M52 staff core) e da PR #514 (M39 time_entries), segunda validação

> **Atualização 2026-12-12 (turno da fila):** migration renumerada para `0106_m39_time_entries` (slot após 0105) e policy `time_entry_tenant_isolation` nasce `TO gestiaph_app` (regra C, decisão #634), no SQL e em `schema.ts`. Os números 0096/0097 abaixo são o registro histórico da revisão.


Data: 2026-12-11. #228: head `90cb2df8` em `/tmp/w228`. #514: head `6cad8daa` em `/home/user/gestiaph-m39` (empilhada sobre #228). Nenhum commit nem push. `TEST_DATABASE_URL` não está definido: os testes com banco NÃO foram executados e não afirmo que passam.

## Veredito

- PR #228: PENDENTE DA CI (sem bloqueio estático). O bloqueio anterior (5 tabelas staff_* no allow-list) foi corrigido. Só aprovo depois que a CI mostrar `bun test` verde com Postgres e sem regressão sobre 695 pass.
- PR #514: PENDENTE DA CI, com a mesma condição. Nenhum achado estático bloqueante.

Pelo critério do QA, nenhuma das duas pode ser dada como APROVADA sem a CI, pois o critério 1 exige Postgres real.

## Executado (resultado real)

| Comando | #228 | #514 |
|---|---|---|
| `bun run db:check-journal` | OK: 64 entradas, `when` crescente; drizzle-kit check "Everything's fine"; drift OK | OK: 65 entradas; drizzle-kit check OK; drift OK |
| `bun run openapi:check` | OK, "OpenAPI spec is up to date" | OK |
| `bunx tsc --noEmit -p apps/api` | sem saída (limpo) | sem saída (limpo) |
| `bun test` workforce `validate`, `handlers`, `handlers-contract` + `attendance/rules.test.ts` | 63 pass, 0 fail, 160 expects | 63 pass, 0 fail, 160 expects |
| `bun run docs:check` | FALHA: 6 órfãos, todos arquivos `docs/revisao/2026-12-11-*` (onb1-qa, m36-critico, m36-qa, qa-m52-pr228, critic-m52-pr228, onb1-critico) | mesma falha, mesmos 6 órfãos |

Observação sobre `docs:check`: os órfãos são relatórios de revisão, nenhum faz parte do código das PRs, mas o relatório que eu escrevo aqui entra na mesma lista. Precisa ser indexado ou o check ajustado antes de a CI exigir esse comando verde. Não rodei em `origin/main` para confirmar a linha de base. Não rodei `typecheck:web` nesta rodada (não foi pedido).

Nota: o `tsc` e os 63 testes rodaram dentro dos checkouts como estão; a contagem 63 é a soma dos 4 arquivos, sem DB. O `http.test.ts` de workforce e attendance usa `skipIf(!DB_TESTS)`, então sem a variável não roda nem falha.

## Depende da CI (não executado)

Reprodução: `cd apps/api && TEST_DATABASE_URL=postgres://... bun test src/modules/workforce src/modules/attendance src/tenant/cross-tenant-rls.test.ts` e depois `bun test` completo comparando com 695 pass.

- `workforce/http.test.ts`, `workforce/tenant-isolation.test.ts`, `attendance/http.test.ts`.
- `tenant/cross-tenant-rls.test.ts` (inclui o teste de cobertura que cruza `SEEDED_TABLES`, `PROBED_TABLES` e `GENERIC_COVERAGE_ALLOW` com as tabelas reais).
- Aplicação real das migrações 0096 e 0097 (FORCE RLS, GRANTs, FKs compostas) e mutação de RLS: exigem banco.

## Verificação estática

### #228 cross-tenant
- `GENERIC_COVERAGE_ALLOW` não contém mais nenhuma tabela `staff_*` (só bid_*, vendor_*, platform_support_session, todas com motivo).
- `SEEDED_TABLES` lista as 5 tabelas. O `beforeAll` semeia para A e B, via `ownerTx(co, ...)`: um `staff_teams` ("operativo", `onConflictDoNothing`), um `staff_role_catalog`, um `staff_members`, um `staff_assignments` ativo e um `staff_change_log`.
- `staff_members.user_id` fica nulo no seed, logo a FK composta `staff_member_membership_fk` (MATCH SIMPLE) não é exercitada pelo seed; ver achado S3.

### Limpeza (afterAll) e ordem das FKs
Ordem executada: `staff_change_log` e `staff_assignments` (A e B) -> `staff_members` -> `staff_role_catalog` -> `staff_teams`. Confere com as FKs (todas `ON DELETE restrict`): assignments referencia staff, supervisor e role; role referencia team; staff é referenciado por `oncall_contact`, que não é semeado. A ordem é válida. O DELETE passa porque `ownerTx` é o dono com GUC de tenant (o app role não tem DELETE; o dono sim), e o change_log é append-only só para o app role.
Sem linhas residuais após o afterAll, exceto o caso do achado S2. Os rótulos `cross-m52-*` e `cross-role-*` não colidem com as suítes M52.

### #514
- Migração 0097: `ENABLE` e `FORCE ROW LEVEL SECURITY`, política `FOR ALL` com USING e WITH CHECK, `GRANT SELECT, INSERT` (sem UPDATE e DELETE para o app, append-only), `time_entry_coproperty_id_unique`, FK composta `time_entry_staff_fk (coproperty_id, staff_member_id)` e `time_entry_correction_fk (coproperty_id, correction_of)` para `time_entries(coproperty_id, id)`. A regeneração manteve FORCE RLS e GRANT. 0096 é idêntica nas duas worktrees.
- Cross-tenant #514: `time_entries` em `SEEDED_TABLES`, semeada para A e B com um staff próprio (`cross-m39-*`).
- Limpeza #514: dois afterAll independentes. M39 apaga `time_entries` e depois `staff_members` dos seus ids; M52 apaga os seus. Os conjuntos de ids são disjuntos e nada do M52 referencia `time_entries`, então a ordem de execução dos hooks não importa e não há violação de FK. O `time_entries` é apagado antes do staff correspondente (restrict), correto. Auto-referência `correction_of` não é semeada, portanto o delete em lote não esbarra nela.

## Achados

- S1 (média, ambos): ausência de identificadores T-n nos nomes dos testes (grep por `T<n>` retornou vazio em workforce e attendance). O critério pede teste nomeado com o mesmo identificador da spec. Não verifiquei se a spec numera os testes de outra forma; se numera, falta mapear. Não bloqueio por estática, mas o QA final precisa disso.
- S2 (baixa, ambos): robustez do afterAll. Se um `beforeAll` falhar no meio, `inArray` com lista vazia pode lançar no afterAll em versões de drizzle sem tratamento, mascarando o erro real, e linhas parciais ficariam no banco compartilhado e quebrariam as suítes M52 seguintes. O staff_teams com `onConflictDoNothing` que já existia não é rastreado, portanto não é apagado (comportamento aceitável, mas um team preexistente de outra suíte fica por conta dela). Sugestão: proteger com `if (ids.length)` e limpar também por prefixo `cross-m52-` / `cross-role-`.
- S3 (baixa, #228): nenhum teste cross-tenant exercita a FK composta `staff_member_membership_fk` (user_id de outro tenant). Pode estar em `workforce/tenant-isolation.test.ts`, mas não confirmei; só a CI diz. Sugestão: teste que tenta gravar staff em B com `user_id` membro só de A e espera violação de FK.
- S4 (baixa, #514): não há teste de que `correction_of` aponte para entrada de outro tenant seja rejeitado pela FK composta (verificado só por leitura do SQL). Sugestão: inserir sob B com `correction_of` de A e esperar erro 23503.
- S5 (info): mutação não executada nesta rodada (precisa de banco para RLS). Mutações propostas para a CI: remover `FORCE ROW LEVEL SECURITY` de uma tabela staff_*, trocar `coproperty_id` por `id` na FK de `time_entry_correction_fk`, e remover o seed de B; cada uma deve derrubar um teste.

## Resumo
Sem falha estática em nenhuma das duas PRs; o bloqueio anterior do allow-list está resolvido. Falta a evidência da CI com Postgres (comando acima) e tratar S1.
