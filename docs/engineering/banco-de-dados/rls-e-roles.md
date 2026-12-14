---
status: accepted
owner: Banco de dados C + Segurança C
last_updated: 2026-12-14
---

# RLS e roles — modelo de isolamento vigente

Absorve `docs/architecture/blueprint-tenant-rls.md` (agora ponteiro).
Decisão: [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md)
(+ adendo regra C) e ADR-036. Operação do dono do banco:
[runbook-db-owner-role](../../ops/runbook-db-owner-role.md).

## Hierarquia de tenant

| Nível | Identificador | Papel |
| --- | --- | --- |
| Copropiedad | `coproperty_id` | isolamento primário dos dados transacionais |
| Administradora | `management_company_id` | agregação/permissões sobre N copropiedades, não um segundo silo |
| Autogestionado | `coproperty_id` com `management_mode = SELF` | sem administradora ativa |

Toda fila de domínio pertence a exatamente um `coproperty_id`. Spec que
menciona "tenant" distingue `coproperty_id` de `management_company_id`
(glossário es-CO em `docs/product/glossario-es-co.md`).

## Roles

| Role | Uso |
| --- | --- |
| `gestiaph_owner` | dono dos objetos; bootstrap e policies owner/definer justificadas; nunca a conexão da app |
| `gestiaph_app` | NOLOGIN (migration 0001); a app faz `SET LOCAL ROLE gestiaph_app` por transação; alvo de toda policy nova (regra C) |
| `gestiaph_relay` | LOGIN NOBYPASSRLS; list-only do `event_store` (0091) e, desde 0127, SELECT + UPDATE(`published_at`) em `platform_outbox_event` (marcação de entrega do relay de plataforma, limitada pelo guard de linha) |

## Contexto e fail-closed

Por transação, a app define `app.user_id`, `app.coproperty_id` e
`app.management_company_id` (`apps/api/src/tenant/rls.ts`) depois de
validar membership. Sem contexto, policy não devolve linha: o padrão é
`nullif(current_setting('app.coproperty_id', true), '')::uuid`, que trata
GUC ausente/vazio como NULL (nenhuma fila casa), nunca como erro nem como
"sem filtro". RLS com `FORCE` nas tabelas de tenant, inclusive para o dono.

Policy nova (regra C):

```sql
CREATE POLICY <tabela>_tenant_isolation ON <tabela>
  TO gestiaph_app
  USING (coproperty_id = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK (coproperty_id = nullif(current_setting('app.coproperty_id', true), '')::uuid);
```

Exceção pré-tenant (tabela com vínculo de tenant preenchido só depois): a
policy admite o tenant vinculado **ou** uma capacidade apresentada na
transação, nunca a tabela inteira. Precedentes: `app.invitation_token_hash`
(`membership_invitation`), `app.vendor_invitation_token_hash`
(`vendor_invitation`) e, desde a 0129,
`app.edge_announce_code_hash`/`app.edge_announce_poll_token_hash`
(`edge_announce`, pareamento de borda). A capacidade é um hash de um segredo
que o chamador já possui (token/código); sem ela e sem tenant, a policy
devolve zero linhas. Quem define essas GUCs é o serviço, dentro de uma
transação `SET LOCAL ROLE gestiaph_app` e com `set_config(..., true)`
(transação local), nunca um valor do cliente sem validação.

Estado: a varredura do #634 mergeou na migration 0108 (#701, 2026-12-12) —
0 policies `roles={public}` vivas; isso não autoriza policy nova `TO public`.
Gate B0.3 (CI `migration-queue`, `db:check-queue`): reprova `CREATE POLICY`
`TO public`/sem `TO` e `ALTER POLICY ... TO public` em qualquer `.sql` fora
do journal da base (inclusive arquivo aguardando turno na fila) e
`pgPolicy(...)` sem `to: "gestiaph_app"|"gestiaph_owner"` em
`apps/api/src/db/schema.ts`. Exceção de catálogo global só com
`-- allow-public-policy: <justificativa>` no arquivo.
Jobs/workers: conexão dedicada com contexto por tenant, nunca pool
compartilhado sem contexto. Relatório consolidado da administradora:
função `SECURITY DEFINER` estreita ou view agregada, nunca bypass ad hoc.

## Integridade da chave de tenant (#291)

Toda tabela com coluna `coproperty_id` deve ter uma FK direta para
`coproperties(id)` (`ON DELETE restrict`). Sem ela, uma linha com um
`coproperty_id` órfão fica invisível para toda policy (o GUC nunca casa) e
escapa do isolamento sem erro. O teste `G-TENANT 1e`
(`apps/api/src/tenant/rls-inventory.test.ts`) inventaria o banco dinamicamente
e só aceita exceções documentadas em `NO_COPROPERTY_FK_ALLOW`.

Estado (migration 0126, 2026-12-14): 41 tabelas ganharam a FK (as 38 do
recorte inicial mais `approval_record`, `approval_request` e
`reservation_blackout`, que chegaram à main no rebase e foram apontadas pelo
próprio `G-TENANT 1e`). Exceção documentada: `platform_support_session` (tabela
de plataforma fora do `schema.ts`, append-only, com fixtures que ainda usam ids
aleatórios; follow-up do #291).

Antes de adicionar uma FK nova em produção, **meça** os órfãos. A validação
de FK não passa por RLS, então o próprio `ALTER` é a medição autoritativa;
faça em duas etapas para não segurar lock:

```sql
-- 1. Falha (ou só loga) se existir órfão; NOT VALID não lê a tabela agora.
ALTER TABLE <tabela> ADD CONSTRAINT <tabela>_coproperty_id_coproperties_id_fk
  FOREIGN KEY (coproperty_id) REFERENCES coproperties(id) ON DELETE restrict NOT VALID;
-- 2. Varre as linhas sem bloquear escrita; falha com o número de órfãos se houver.
ALTER TABLE <tabela> VALIDATE CONSTRAINT <tabela>_coproperty_id_coproperties_id_fk;
```

Se `VALIDATE` falhar, **não apague em massa**: liste os órfãos, decida por
tabela (corrigir o id, remover conforme retenção ou manter a exceção
documentada) e só então valide de novo. O `ON DELETE restrict` impede que a
remoção de uma copropriedade apague dados de tenant por cascata.

## Troca de administradora (M31)

`coproperty.management_company_id` é a vigente; histórico em
`coproperty_management_history`; durante a janela de migração, leitura
dupla só-leitura para a saliente com escrita restrita (ver spec M31).
