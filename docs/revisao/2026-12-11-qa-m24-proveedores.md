# QA M24 proveedores (fatia 1), PR #583, commit 73db5180

Veredito: APROVADO para a fatia 1, com 3 ressalvas não bloqueantes (abaixo).

## Execução (gestiaph_owner via /tmp/m24env.sh, REQUIRE_DB=1, Postgres 127.0.0.1:5544)

Comando:
`cd apps/api && . /tmp/m24env.sh && bun test src/modules/proveedores src/tenant/cross-tenant-probes-proveedores.test.ts src/tenant/cross-tenant-rls.test.ts src/tenant/rls-inventory.test.ts src/tenant/runtime-role-privileges.test.ts`

Resultado: 271 pass, 0 fail, 0 skip, 731 expect(), 10 arquivos. Nenhuma linha "skip" na saída.

Suíte completa da API (`bun test` com o mesmo env): 3210 pass, 16 skip, 8 todo, 0 fail, 220 arquivos. Os 16 skip estão fora do M24 (platform/*-db, wifi/*, communications, approvals-signature e outros, que dependem de outros env). Nenhum arquivo de M24 tem skip. A linha de base "695 pass" está defasada: 3210 >= 695, sem regressão.

Outros gates:
- `tsc` da API: limpo. `bun run typecheck:web`: limpo.
- `db:check-journal`: verde (66 entradas, snapshots e drift OK).
- `docs:check`: FALHA com 2 órfãos, `docs/revisao/2026-12-11-critic-m24-proveedores.md` e `docs/revisao/2026-12-11-ciso-m24-proveedores.md`. Ambos são arquivos não rastreados de outros pareceres, fora do PR (git status mostra só eles). Este parecer também ficará órfão até ser linkado em `docs/index.md` (linha 9, onde ficam os QAs). Quem fizer o merge dos pareceres deve linkar os três; não editei o índice por restrição.
- Mutação: NÃO executada (exigiria editar código de produção, proibido nesta tarefa). Pendente.

## T-n da seção 10

Guardas: cada arquivo DB lança erro sob REQUIRE_DB sem TEST_DATABASE_URL (drizzle-repository.test.ts:17-22, http.test.ts:248-251, cross-tenant-probes-proveedores.test.ts:114-117), então skip silencioso não é possível com REQUIRE_DB=1. O banco rodou como gestiaph_owner.

| T | Escopo | Teste com id no nome | Camadas | Status |
|---|---|---|---|---|
| T-1 | tenant header/path | http.test.ts:159,165,170 | HTTP | OK |
| T-2 | cross-tenant | use-cases.test.ts:149,174,217,227,337; drizzle-repository.test.ts:88,217,312; http.test.ts:176,310,402; cross-tenant-probes-proveedores.test.ts:121 | unit, PG, rota, tabela | OK |
| T-3 | tax_id duplicado | use-cases:71,77; drizzle:105; http:360 | unit, PG, HTTP | OK |
| T-4 | tax_id_type | vendor-input:43; vendors:173,180; use-cases:83 | unit | OK |
| T-5, T-6, T-9, T-10, T-13 | OC, alerta, avaliação | n/a (spec marca fora da fatia 1) | n/a | Fora de escopo |
| T-7 | Idempotency-Key | use-cases:55,65,205,364,376,387; drizzle:115; http:183,189,274,369 | unit, PG, HTTP | OK |
| T-8 | amount_minor | contracts:38,43,47; http:240,292,424; drizzle:237,262; use-cases:158,406 | unit, PG, HTTP | OK |
| T-11 | matriz de papéis | http.test.ts:113,130,137,152,355 | HTTP sem banco | OK (parcial declarado na spec) |
| T-12 | suspensão com motivo e evento | vendor-input:68,82,121; use-cases:101,124,133; drizzle:127,150,162; http:411 | unit, PG, HTTP | OK |
| T-14 | saída de bloqueado (domínio) | vendors:58,67,74; vendor-input:88; use-cases:141,319; http:381 | unit, HTTP | OK |
| T-15 | unblock caso de uso | use-cases:254,269,279,303,312,422; drizzle:174,193 | unit, PG | OK |
| T-16 | unblock HTTP | http.test.ts:144,218,226,329 | HTTP, PG | OK |

Critérios de aceite conferidos contra os testes: 400 missing_coproperty_id, 403 forbidden_coproperty, 409 tax_identity_taken, 422 tax_id_type_not_allowed, 409 idempotency_key_reused, 422 invalid_input (amount), 422 status_reason_required, 422 reason_required, 403 forbidden_role, 409 invalid_status_transition, 400 idempotency_key_required. Todos batem com a spec.

## Defeitos (não bloqueantes)

1. `apps/api/src/modules/proveedores/http.test.ts:165`: o teste se chama "400 invalid_coproperty_id" mas só assere o status 400, não o código. Adicionar `expect(await errorOf(res)).toBe("invalid_coproperty_id")`.
2. `apps/api/src/modules/proveedores/use-cases.test.ts:101`: título diz `vendor.status_changed`, o evento real e o asserido (linha 117) é `vendor.status.changed.v1`. O mesmo comentário em `handlers.ts:233`. Só nomenclatura.
3. `docs:check` vermelho por órfãos (ver acima); precisa de link em `docs/index.md` antes do merge. Reproduz com: `cd /home/user/GestiaPH && bun run docs:check`.

Lacunas conhecidas, já declaradas na spec: T-11 não cobre `copropietario`, `tesorero_consejo`, `secretario_consejo` por HTTP; mutação não rodada.
