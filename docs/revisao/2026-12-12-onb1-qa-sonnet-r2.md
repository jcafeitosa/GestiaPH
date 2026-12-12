# Revisão QA — PR #524 (ONB-1), head c4e3c6bf (2ª rodada)

- Modelo: Claude Sonnet 5.5 (fallback autorizado pelo CEO; NIM sem orçamento)
- Sessão: separada, subagente de revisão sem edição de arquivos
- Head revisado: `c4e3c6bf901777695a7a035ec106ad050ef11db8`

**Veredito: APROVADO**, condicionado à evidência de CI verde da suíte com Postgres (veja "O que falta"). Não encontrei P0 nem P1 no diff. Os pontos abertos são lacunas de cobertura e de robustez dos testes (P2).

Os números de linha abaixo são do arquivo novo, como aparece no diff.

## Achados

**P2-1. O teste do mapa SQLSTATE é tautológico**
- Arquivo: `apps/api/src/modules/platform/onboarding-tenant-db.test.ts:510`. O código mapeado está em `onboarding.ts:76-84`.
- O teste só faz `expect(TENANT_SHELL_ERRORS).toEqual({...})`. Ele repete a constante e não exercita nenhum caminho em runtime.
- O próprio comentário admite que o `42501` no nível do step não é testado. O `P0002` só ocorreria numa corrida, porque `runTenantCreated` já checa a conta antes.
- Também não há teste de que um SQLSTATE fora do mapa relança o erro (500) em vez de ser engolido (`onboarding.ts:83`).
- Só o `22023` tem cobertura real, pelos testes de bidi e de nome inválido.

**P2-2. A pré-validação em JS diverge da função SQL**
- Arquivo: `onboarding.ts:72-73`.
- O JS usa `trim()` e `length` (unidades UTF-16) sobre o nome bruto. A função usa `char_length` (pontos de código) depois de colapsar o espaço interno.
- Um nome com mais de 200 unidades UTF-16 que a função aceitaria (emoji ou astral, ou espaços internos repetidos) é recusado no JS como `legal_name_invalid`.
- Nenhum teste cobre os limites 1/2/200/201 nem NULL ou nome só com NBSP (que colapsa para vazio). A mensagem "2 to 200 characters" da função não tem teste.

**P2-3. A cobertura dos "refused code points" é só de amostra, sem teste de falso positivo**
- Arquivo: `onboarding-tenant-db.test.ts:387-396`.
- Faltam os limites onde a regex muda de classe: `U+0008` e `U+000E` (vizinhos de `\0009-\000D`, que são normalizados e não recusados) e `U+E0000`.
- Não há teste positivo de nomes legítimos com acento ou ñ (por exemplo "Administración Ñandú S.A.S."). Isso protegeria contra a lista recusar caracteres demais.
- O comentário diz que a lista é independente, mas o conjunto é praticamente o mesmo da regex da migração.

**P2-4. O teste de backfill não cobre todos os ramos do UPDATE**
- Arquivo: `onboarding-tenant-db.test.ts:437-476`; migração `:33-34`.
- Cobertos: último evento válido vence, `account_id` malformado é ignorado, lead inexistente é ignorado.
- Sem cobertura:
  - o filtro `a.kind = 'management_company'`, que evita violar o CHECK;
  - o não-sobrescrita de `won_lead_id` já preenchido (`AND a.won_lead_id IS NULL`);
  - `lead_id` malformado;
  - a idempotência de uma segunda execução.
- O teste roda o UPDATE sobre todas as contas do banco compartilhado, então muta fixtures de outros testes e não é hermético. O backfill também acopla o teste ao texto da migração por `indexOf` de marcadores.

**P2-5. O título do teste promete mais do que ele verifica**
- Arquivo: `onboarding-tenant-db.test.ts:370-382`.
- O teste "no shell and no audit row are written" só confere `count(*)` da auditoria. Não confere `management_companies` nem `ref_id`.

## O que falta para aprovar

1. Evidência de execução verde da suíte `onboarding-tenant-db.test.ts` com `TEST_DATABASE_URL` no head c4e3c6bf. O diff não traz saída de CI, e a suíte é `skipIf` sem a variável.
2. Não bloqueantes, recomendados antes ou logo depois do merge:
   - trocar o teste do mapa SQLSTATE por um teste de runtime, incluindo o relançamento de erro desconhecido (P2-1);
   - alinhar ou remover a pré-validação JS e testar os limites 1/2/200/201 e NULL (P2-2);
   - adicionar os limites de classe, o caso positivo com acentos e as lacunas de cobertura do backfill (P2-3, P2-4).

Não verificável pelo diff: se existem testes anteriores de concorrência (duas chamadas simultâneas à função) e de idempotência por `ref_id` não nulo. Se não existirem, valem como follow-up.
