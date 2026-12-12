---
status: accepted
owner: Banco de dados C
last_updated: 2026-12-12
---

# Banco de dados — fonte única

Regras vigentes de PostgreSQL/Drizzle do GestiaPH. Assina: Banco de dados C.
Fila: [fila-migrations.md](fila-migrations.md) · RLS/roles:
[rls-e-roles.md](rls-e-roles.md) · Seed: [seed-demo.md](seed-demo.md).

## Estado conferido (2026-12-12, main `e7e48f63`)

- Journal até **0108** (76 entradas), próximo slot **0109** — ver fila viva.
- 77 arquivos `.sql` em `apps/api/db/migrations/`; 1 órfão fora do journal
  (`0002_tenant_rls_empty_guc.sql`, duplicado de prefixo; conteúdo refeito
  em 0006/0016) — remoção + guard no PR-DB2, sem tocar no 0016.
- 44 snapshots em `meta/` para 76 migrations: snapshot × SQL manual é
  dualidade por desenho (migration manual de RLS/trigger/função não gera
  snapshot). **Não limpar `meta/`**: a cadeia tem elo quebrado conhecido
  (0042→0047) e snapshot antigo é histórico imutável.
- 131 tabelas distintas criadas em SQL × 86 `pgTable` em
  `apps/api/src/db/schema.ts`; 24 tabelas `platform_*` e a maioria das
  policies vivem só em SQL manual. Trazer `platform_*` para o schema é
  frente própria, incremental por grupo, sem DDL novo.
- Policies: 179 `CREATE POLICY` em SQL histórico; a varredura do #634
  mergeou na migration 0108 (#701) — 0 policies `roles={public}` vivas.
  Policy **nova** nunca nasce `TO public`.

## Como criar migration

1. Entre na [fila viva](fila-migrations.md) sem slot; renumere só no turno.
2. No turno: número = `max(idx)+1` (o buraco 0054–0080 **não** é slot),
   `when` = maior `when` + 100000, snapshot regenerado com `prevId` do
   antecessor na `main`.
3. Schema em `apps/api/src/db/schema.ts` (Drizzle) quando a tabela é de
   domínio; SQL manual para RLS, triggers, funções e grants — declarando
   no PR qual dos dois e por quê.
4. Tabela de tenant nova: `coproperty_id`, RLS + FORCE, policy regra C,
   grant mínimo para `gestiaph_app`, teste cross-tenant, seed do módulo
   atualizado no mesmo PR.
5. Atualize a fila viva no mesmo PR que mergeia a migration.

## Regra C (decisão #634, Julio 2026-12-12)

Toda policy nova já nasce `TO gestiaph_app`, nunca `TO public` — na
migration SQL e em `schema.ts` (`pgPolicy(..., { to: "gestiaph_app" })`).
O helper `copropertyIsolation()` já emite `to: "gestiaph_app"` desde a
varredura do #634 (migration 0108). Exceção: policy owner/definer que
compara `current_user`/`relowner` nasce `TO gestiaph_owner`, justificada
no PR. Catálogo global sem tenant: allowlist justificada no guard (PR-DB2).

Padrão de GUC fail-closed, sempre:
`nullif(current_setting('app.coproperty_id', true), '')::uuid` — nunca
`current_setting(...)::uuid` direto (GUC vazio quebra ou vaza conforme o
caminho). Detalhe em [rls-e-roles.md](rls-e-roles.md).

## Comandos e guards

| Comando | O que verifica |
| --- | --- |
| `bun run db:check-journal` (raiz) | ordem `when`×`idx`, snapshots, drift schema×migrations |
| `bun run --cwd apps/api db:check-queue` | fila de migrations (ver PR-DB2: órfão fora do journal, fila×journal, regra C) |
| `bun run --cwd apps/api db:check-snapshots` | cadeia de snapshots |
| `bun run docs:check` | links e referências desta documentação |

Vermelho esperado: PR com migration fora do turno fica fora do journal e
os checks de DB/drift falham até a vez dele; `migration-queue` é o sinal
que manda (ver fila viva, regra 2).
