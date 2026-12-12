# Parecer do critico: M24 proveedores fatia 1 (PR #583, commit 73db5180 vs 74f0059f)

Veredito: APROVADO COM RESSALVAS. Sem bloqueante de tenant ou segredo. O codigo dos fixes esta correto na leitura; duas das tres provas de corrida nao provam nada.

## Achados

| Id | Status | Evidencia |
| --- | --- | --- |
| B1 escrita de status sem estado de origem | fixed, provado | drizzle-repository.ts:214-216 (WHERE status = from, evento so se a linha casou). Mutacao: remover o WHERE derruba 2 testes de Postgres (drizzle-repository.test.ts, T-12 stale e T-15 corrida). |
| S2 corrida na Idempotency-Key (vendor e contract) | codigo fixed, NAO provado | use-cases.ts:148-155 e 324-331 corretos por leitura. Testes use-cases.test.ts:344-400 sao vacuos (ver R1). |
| S3 moeda fora do country pack | fixed, provado | domain/contracts.ts:78; mutacao derruba 3 testes (dominio, use case, HTTP Postgres). Spec alinhada. |
| S5 paginacao por cursor | pendente, registrado na spec §9 | so `limit`. |
| N5 teto bigint | pendente, registrado | aceita ate MAX_SAFE_INTEGER; drizzle-repository.ts:277 `Number(row.amountMinor)`. |
| N6 motivo em armazenamento nao apendavel | pendente, registrado | spec §9. |
| T-n nos titulos dos testes, spec §3 desvio (sem edicao de contrato), spec alinhada ao codigo (nomes de colunas, rotas), guarda REQUIRE_DB | fixed | diff 73db5180; 205 testes passam com Postgres (bun test proveedores + probes). |
| S1, S4, S6, N1-N4, N7 | nao verificaveis por id | o texto original desses itens nao esta no repo nem no PR; nenhum defeito novo encontrado nas areas tocadas. Se algum nao esta na lista acima, reenviar o texto. |

## Defeitos novos

R1 (ressalva, nao bloqueante): testes de corrida de chave sao vacuos. use-cases.test.ts:345-358, `RaceOnFirstLookup` esconde a chave na PRIMEIRA chamada de busca, mas essa chamada e a do primeiro `createVendor`/`createContract` (a fixture), nao a do segundo. O segundo encontra a chave no replay normal e nunca chega ao ramo `idempotency_key_taken`. Mutacoes que passam com 196/196 verdes: remover o retorno de replay em use-cases.ts:150-151 (vendor) e em :326-327 (contract). Corrigir: esconder a chave na segunda chamada (contador), ou um teste Postgres com Promise.all do mesmo create.

R2 (ressalva): o ramo de replay concorrente do unblock (use-cases.ts:270-277, mesma chave, perdeu o CAS, devolve 200 replayed) nao tem teste. Mutacao `if (false && again)` passa 196/196. O teste de corrida existente usa chaves diferentes e pode nem passar pelo CAS quando a serializacao faz o segundo ler `active` antes (cai em INVALID_TRANSITION pelo plano, não pelo CAS); so a mutacao M1 provou que o CAS e exercitado nos testes diretos do repositorio.

R3 (nota): PATCH que perde a corrida contra outra mudanca para o mesmo estado devolve 409 (use-cases.ts:210-218). Aceitavel, esta na spec.

## Verificado
- bun test src/modules/proveedores + cross-tenant-probes-proveedores: 205 pass, 0 fail (com Postgres).
- 5 mutacoes em worktree descartavel (nenhum arquivo do repo alterado): CAS WHERE (detectada), moeda (detectada), ramo vendor race, ramo contract race, replay do unblock (as tres NAO detectadas).
- Tenant isolation no caminho de dados: sem mudanca de consulta em 73db5180 alem do WHERE extra; todas as consultas seguem com coproperty_id + withTenantContext.

## Nao verificado
Execucao concorrente real de create com a mesma chave em Postgres; migracao 0098 (fora do diff); S1/S4/S6/N1-N4/N7 por id.

## Blockers restantes
Nenhum. Recomendado antes do merge: R1 e R2 (testes que falhariam se a regra quebrasse, exigencia da fase de validacao).
