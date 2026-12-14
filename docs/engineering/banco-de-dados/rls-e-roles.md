---
status: accepted
owner: Banco de dados C + Segurança C
last_updated: 2026-12-12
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
| `gestiaph_relay` | LOGIN NOBYPASSRLS, list-only do outbox (0091): SELECT em `event_store_pending_tenant`, nada mais |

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

## Troca de administradora (M31)

`coproperty.management_company_id` é a vigente; histórico em
`coproperty_management_history`; durante a janela de migração, leitura
dupla só-leitura para a saliente com escrita restrita (ver spec M31).
