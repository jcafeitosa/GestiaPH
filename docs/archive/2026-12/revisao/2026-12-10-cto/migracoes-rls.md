---
title: Revisão CTO 2026-12-10, migracoes-rls (relatório completo)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Revisão técnica: migrações e RLS (GestiaPH, main @ 8ab50b0)

Escopo: apps/api/db/migrations (0000-0051, 46 entradas no journal, 19 snapshots), apps/api/src/db/schema.ts, uso do papel dono em apps/api/src. Leitura de arquivos reais; análise estática com script sobre o estado final de policies (CREATE/ALTER/DROP POLICY em ordem do journal). Não há banco disponível: nada foi executado contra Postgres.

## Resumo

- P0 (vazamento entre tenants ou perda de dados): nenhum confirmado.
- Estado final das policies, calculado em ordem do journal (112 policies): nenhuma com `USING true` em tabela de tenant (a única é `jurisdiction_rule_app_read`, dado global, intencional), nenhuma policy ALL/UPDATE sem WITH CHECK, todas as de tenant usam `nullif(current_setting(...),'')::uuid`.
- Toda tabela com `coproperty_id` (todas as criadas até 0051, inclusive `platform_support_session`) tem ENABLE + FORCE RLS e ao menos uma policy. Confere com o teste `rls-inventory.test.ts` (não executado).
- Journal: `when` estritamente crescente (script `check-migration-journal.mjs` OK), `drizzle-kit check` OK, drift guard OK (rodei os três; o drift guard escreve em db/migrations e restaura; `git status` limpo depois).

## Achados priorizados

### P1

1. **INSERT em `platform_support_session` sem checagem de papel de plataforma**
   - 0022_platform_support_session.sql:20. A policy `platform_support_session_operator_insert` só exige `operator_user_id = app.user_id`; não exige grant em `platform_role_grant` nem valida `coproperty_id`.
   - Essa tabela é a chave das policies `*_support_session_read` (0025) em ~22 tabelas. Qualquer usuário autenticado que consiga executar SQL como `gestiaph_app` (SQLi ou bug de handler em contexto de tenant) abre uma sessão para outra copropiedade e lê tudo dela. Hoje o único portão é `runAsPlatformRole` (modules/platform/guard.ts:59-87), na aplicação.
   - Correção: `WITH CHECK (operator_user_id = current_setting('app.user_id', true) AND exists (select 1 from platform_role_grant g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator','platform_support')) AND exists (select 1 from coproperties ...))`. Atenção: o SELECT em `coproperties` sob RLS precisa ver a linha (há policy de leitura para operator).

2. **`gestiaph_app` tem INSERT/UPDATE/DELETE em `coproperties`, `management_companies` e `memberships`**
   - 0001_tenant_rls.sql:19. A policy restringe ao próprio id, mas qualquer handler com contexto de tenant pode apagar a própria copropiedade (cascade apaga unit, person, edge_*, etc. via FKs `onDelete cascade`; só `event_store` bloqueia com restrict) ou inserir membership com roles arbitrários para si.
   - Correção: `REVOKE DELETE ON coproperties, management_companies FROM gestiaph_app` e, se o provisionamento roda como dono/plataforma, também INSERT; restringir `memberships` a INSERT/UPDATE por coluna e só a papéis administrativos na camada de aplicação (a RLS não distingue papel).

3. **`two_factor` e `rate_limit` sem RLS**
   - 0019_two_factor.sql:4 (guarda `secret` TOTP e `backup_codes`) e 0028_auth_rate_limit.sql:1. 0015_rls_gap.sql dizia fechar "as últimas tabelas públicas sem RLS", mas essas duas vieram depois e não receberam ENABLE ROW LEVEL SECURITY. Hoje só a ausência de GRANT protege; não há `ALTER DEFAULT PRIVILEGES` no repo que garanta isso no futuro.
   - Correção: nova migração com `ENABLE ROW LEVEL SECURITY` (sem policy, deny-all para o app) nas duas; acrescentar ao teste de inventário uma checagem "toda tabela de `public` tem RLS" (hoje só cobre tabelas com `coproperty_id`).

4. **Tabelas operacionais sem FK para `coproperties` (e sem composta onde há referência lógica)**
   - schema.ts:782 (approval), 835 (obligation), 852 (pqrs), 875 (common_area), 891 (reservation), 919 (work_task), 948 (security_incident), 974 (sac_ticket), 991 (visitor_log), 1005 (parcel); comentário em 777 e 826 admite "No FK on coproperty_id: dev tenant store". `coproperty_id` aceita qualquer uuid; ao excluir uma copropiedade os dados ficam órfãos (sem cascade nem restrict), contrariando eliminação de dados por tenant.
   - Correção: migração que adiciona `FOREIGN KEY (coproperty_id) REFERENCES coproperties(id) ON DELETE restrict` (ou cascade, conforme política de retenção) após limpar órfãos dos fixtures; confirmar que o dev tenant store cria as copropiedades no banco.

5. **Policy de escrita de `coproperty_management` não valida o par**
   - 0003_m1_directorio_e0.sql:106 (e 0006 que a recria). `WITH CHECK (management_company_id = app.management_company_id)` permite a uma administradora criar vínculo com QUALQUER `coproperty_id`, inclusive de outro tenant. Hoje nenhuma rota usa a tabela (grep em src: só schema), então não há exploração, mas qualquer autorização futura baseada em "administradora gerencia copropiedade" nasce vulnerável.
   - Correção: exigir também `coproperty_id = app.coproperty_id` no WITH CHECK do INSERT, ou restringir escrita ao dono/plataforma. Registrar como pré-requisito antes de usar a tabela para autorização.

### P2

6. **Arquivo SQL órfão: `0002_tenant_rls_empty_guc.sql` fora do journal**
   - Introduzido pelo commit f49f404 (PR #188 do wifi, sem relação). Número 0002 duplicado com `0002_wompi_webhook_events`; nunca é aplicado pelo migrator (só o journal conta) e seu conteúdo duplica 0006/0016. Risco: alguém assumir que foi aplicado, ou ferramenta futura que liste por glob.
   - Correção: remover o arquivo (ou documentar). Adicionar ao `check-migration-journal.mjs` a checagem "todo .sql tem entrada no journal e vice-versa".

7. **Lacunas de número 0023, 0024, 0036, 0045, 0046, 0048 (e 0053+ reservados)**
   - Legítimas, segundo o git e docs/programa/migracoes-alocacao.md: 0023/0024 nunca existiram no histórico git (idx saltou 22 -> 25 no journal); 0036: sem rastro em git nem docs (não consegui justificar, só confirmar que nunca existiu arquivo); 0045: "fica sem uso" (M71 D-7, docs/specs/propostas/M71-seguridad-video-frigate-mediamtx.md:189); 0046: push_subscription renumerada para 0050 (fe455c2); 0048: "não usado" (migracoes-alocacao.md:25). O migrator do drizzle usa a ordem do array e `when`, então lacunas de `idx` são inofensivas.
   - Correção: registrar 0023/0024/0036 como "nunca usados" em migracoes-alocacao.md.

8. **Cadeia de snapshots quebrada em 0047**
   - meta/0047_snapshot.json:3 tem `prevId 6783169f...`, que não corresponde ao id de nenhum snapshot existente (o 0046 foi apagado na renumeração, fe455c2). O snapshot anterior existente é 0042 (`efe6d3ae`). `drizzle-kit check` e o drift guard passam hoje, mas é uma emenda frágil. Também faltam snapshots intermediários (0007-0019, 0021-0026, 0029-0032, 0035, 0036, 0039, 0041, 0043-0046, 0048, 0049) porque várias migrações são SQL manual; as tabelas `platform_*` (0035-0044, 0049) e `platform_support_session` não estão em schema.ts nem em snapshot (só `platform_role_grant`), ou seja, são gerenciadas só por SQL manual.
   - Correção: corrigir o `prevId` de 0047 para o id de 0042; documentar que `platform_*` é SQL-only ou modelá-las no schema.ts.

9. **Ordem do `when` diverge da numeração em 0029/0030/0032**
   - _journal.json idx 29-31: 0032 (when 1797800000000) vem antes de 0030 (1797800001000) e 0029 (1797800100000). Estritamente crescente, então válido; mas qualquer banco que já tivesse aplicado 0029/0030 com outro `when` salta 0032 em silêncio. Não verificável sem os bancos reais.
   - Correção: confirmar em staging/prod que `drizzle.__drizzle_migrations` tem as três; não renumerar.

10. **`wompi_record_event` SECURITY DEFINER sem `pg_temp` no search_path**
    - 0009_wompi_events_rls_deny.sql:10 (`SET search_path = public`). As outras duas funções DEFINER usam `public, pg_temp` (0010:41, 0020:36). Sem `pg_temp` ao final, o schema temporário é buscado primeiro e o app (privilégio TEMP padrão) pode sombrear `wompi_webhook_events` e fazer o insert cair em tabela temporária (anula a idempotência do webhook, apenas para si mesmo). Baixo impacto, mas é o padrão a seguir.
    - Correção: `ALTER FUNCTION wompi_record_event(...) SET search_path = public, pg_temp;` e schema-qualificar a tabela.

11. **`membership_invitation_by_token` deixa `app.invitation_token_hash` ligado até o fim da transação**
    - 0020_force_rls_tenant.sql:39 (`set_config(..., true)`). Dentro de uma transação de request, o restante das queries enxerga a linha daquele convite via policy `membership_invitation_token_lookup` (to public). Hoje a chamada é feita fora de transação (tenant/invitations.ts:153) e o portador já tem o token, então sem impacto; é só uma superfície a vigiar.
    - Correção: zerar o GUC no fim da função (`PERFORM set_config('app.invitation_token_hash','',true)` após o `RETURN QUERY`, usando `RETURN NEXT` em loop) ou documentar a restrição de uso.

12. **Policies `*_support_session_read` não cobrem tabelas criadas depois de 0025**
    - 0025_platform_support_session_read.sql cobre só as tabelas de 0020. Sem policy de leitura para suporte: space_node, recording_consent, walkie_channel, security_alert, edge_device, camera, edge_event, push_subscription, oncall_contact(_audit), wifi_credential. Falha fechada (suporte não vê), então não é vazamento; é lacuna funcional/documental. Para `wifi_credential` e `push_subscription` o fechamento é desejável.
    - Correção: decidir por tabela e registrar; criar policies para as que o suporte deve ver.

13. **Índices faltando em FKs e em `coproperty_id`** (efeito: seq scan em cascades/deletes e no predicado RLS)
    - push_subscription: sem índice com `coproperty_id` (schema.ts:497-516; unique leva `user_id`).
    - coefficient_value: nenhum índice começa com `coproperty_id` (schema.ts:586-596; FK composta (version_id, coproperty_id) é atendida pela PK, mas a composta (unit_id, coproperty_id) só por `unit_id`).
    - edge_event: sem índice em `device_id` nem `camera_id` (schema.ts:454-490), usados pelos cascades/set null.
    - unit_membership: FK composta (person_id, coproperty_id) sem índice (schema.ts:536); unit: FK composta (coproperty_id, node_id) sem índice (schema.ts:274).
    - reservation: FK (coproperty_id, area_id) sem índice (schema.ts:902).
    - FKs de `user_id` sem índice: wifi_credential, recording_consent (unique leva coproperty primeiro), security_alert, memberships.management_company_id, membership_invitation.management_company_id.
    - coproperty_management: o índice parcial `(management_company_id, coproperty_id) WHERE ended_at is null` não serve ao predicado RLS `coproperty_id = X OR management_company_id = Y` para linhas encerradas.
    - Correção: uma migração `CREATE INDEX CONCURRENTLY`-equivalente (drizzle não faz concorrente: avisar volume) com os índices acima.

14. **Referências a usuário/entidade dentro do tenant sem validação de pertencimento**
    - work_task.assignee_user_id (schema.ts:925-927, sem FK), wifi_credential.user_id (schema.ts:1079-1081), push_subscription.user_id, recording_consent.user_id, security_alert.user_id referenciam `user.id` global sem garantir membership naquela copropiedade. Não permite leitura cruzada por si, mas permite atribuir tarefa/credencial a usuário de outro tenant.
    - Correção: FK composta `(user_id, coproperty_id)` para `memberships(user_id, coproperty_id)` (a PK já existe: memberships_user_id_coproperty_id_pk), ao menos em work_task.assignee e wifi_credential.

15. **Sequências compartilhadas entre tenants vazam volume**
    - 0013_operations_tenant_tables.sql:4,18,127 (`pqrs_id_seq` etc. com USAGE ao app). O id `pqrs-NNN` revela quantas PQRS o sistema inteiro criou entre chamadas; `radicado_number` já é por copropiedade (0018), então o id global não precisa ser sequencial visível.
    - Correção: aceitável para MVP; ideal gerar o id a partir do `radicado_number` por tenant e descartar a sequência.

16. **Unicidade global em `edge_device.cert_fingerprint`**
    - 0051_edge_device_registry.sql:64 / schema.ts:408. Um INSERT com fingerprint já usado por outro tenant falha com 23505, confirmando a existência dele em outro tenant (oráculo). Para certificados emitidos pela própria plataforma o risco é baixo.
    - Correção: se o fingerprint vem de CA própria, manter e mapear o erro para resposta genérica; senão, unique por `(coproperty_id, cert_fingerprint)` e lookup do device via função DEFINER dedicada.

### Uso do papel dono fora de `tenant/owner-write.ts` (item 6)

17. **Sem violação de tenant encontrada, mas há usos a registrar (P2)**
    - Legítimos (tabelas sem RLS de tenant ou escopo explícito): auth/auth.ts:44 (Better Auth em `user/session/account/verification/two_factor/rate_limit`, ENABLE sem FORCE por desenho, 0015), tenant/routes.ts:42 e modules/platform/guard.ts:60-72 (lê só `user`; guard.ts usa `setTenantScope` com NIL uuid antes de `SET LOCAL ROLE`), tenant/invitations.ts:153 (função DEFINER), payments/wompi-events.ts:23 (função DEFINER após `SET LOCAL ROLE`), app.ts:214 (`select 1`), db/seed.ts (usa `enterOwnerTenantScope`).
    - Fora do padrão: `resetApprovalFixtures` (modules/governance/store.ts:132) e `resetOperationsFixtures` (modules/operations/store.ts:547) apagam tabelas de tenant com o papel dono via `enterOwnerTenantScope`, não via `ownerTx`, e ficam no bundle de produção sem guarda de ambiente (só testes as chamam). Com FORCE o dono só enxerga a copropiedade escolhida, então o estrago é limitado a DEV_COPROPERTY_A/B, mas deveriam migrar para um módulo de teste ou ter `assert(NODE_ENV !== 'production')`.
    - `enterOwnerTenantScope` é exportado de rls.ts (rls.ts:104) e importável de qualquer módulo; o comentário de owner-write.ts diz "test fixtures only" mas o código não impede.

18. **`coproperties` e `management_companies` sem FORCE**
    - 0001/0006/0016: ENABLE sem FORCE; o dono contorna a RLS (a ausência de `coproperty_id` deixa o teste de inventário passar). Qualquer código no papel dono que leia `coproperties` fora de escopo vê todas as copropiedades. Hoje só Better Auth/seed usam o papel dono.
    - Correção: `FORCE ROW LEVEL SECURITY` nas duas, ajustando seed/ops para `enterOwnerTenantScope`; ou aceitar e documentar a exceção.

## Funções SECURITY DEFINER e grants (item 3)

- Existem 3 DEFINER vivas: `wompi_record_event` (0009), `membership_invitation_by_token` (0010, recriada em 0020), e `approval_vote_discard` (0014) que foi removida em 0017 (`DROP FUNCTION`). As duas vivas têm `REVOKE ALL ... FROM PUBLIC` + `GRANT EXECUTE ... TO gestiaph_app`. Sem DEFINER em funções de policy: `platform_support_session_active` (0022) é INVOKER, lê `platform_support_session` sob a policy do chamador, correto.
- Grants conferidos por migração: colunas restritas em `membership_invitation` (UPDATE só de status/accepted_*), `event_store` (SELECT, INSERT, UPDATE(published_at); imutabilidade por trigger), `work_task` (UPDATE de status e assignee), tabelas `platform_*` append-only com REVOKE UPDATE/DELETE e trigger. Não encontrei GRANT excessivo além do item 2.
- Obs: 0015 cria policy `jurisdiction_rule_app_read TO gestiaph_app USING (true)`: correta (dado global, só SELECT concedido).

## O que NÃO verifiquei

- Nada foi executado contra um Postgres real: não testei as policies em runtime, nem `rls-inventory.test.ts`, nem os testes `*-db.test.ts`; as conclusões vêm de leitura do SQL e de script sobre o texto das migrações. Não verifiquei o estado real de um banco já migrado (`__drizzle_migrations`, grants efetivos, `ALTER DEFAULT PRIVILEGES` aplicados fora do repo, privilégio TEMP no banco).
- Não li todas as 1617 linhas de SQL linha a linha; li integralmente 0001, 0005, 0009, 0015, 0017, 0019, 0020, 0021, 0022, 0028, 0032, 0040 e trechos de 0003, 0006, 0010, 0016, 0025, 0031, 0051; as policies das demais foram avaliadas pelo script (flags de USING/WITH CHECK/nullif) e por amostragem das platform_*, sem revisar lógica de negócio de cada papel (`platform_sales`, `platform_finance`).
- Não revisei triggers de imutabilidade (0007, 0008, 0011) além da existência, nem CHECKs/tipos, nem `infra/postgres` além de owner-bootstrap.sql (primeiras 40 linhas), nem `repair-existing-dev-owner.sql`.
- Não revisei a camada de aplicação além do necessário para o item 6 (guard.ts, rls.ts, request-tx.ts, handlers de support-session); a validação do header `X-Coproperty-Id` e `selectMembership` foram lidos só no trecho acima.
- Migrações reservadas 0052-0064 (docs/programa/migracoes-alocacao.md) ainda não existem; não avaliei.
- `schema.ts` só foi comparado com o snapshot 0051 pelo drift guard (OK); não comparei campo a campo com o SQL manual.
