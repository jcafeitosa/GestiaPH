# Revisão CRÍTICO — PR #524 (ONB-1), head 0c5a741a

- Modelo: Claude Sonnet 5.5 (fallback autorizado pelo CEO, exit 75 do route.sh; NIM sem orçamento)
- Sessão: separada, subagente de revisão sem edição de arquivos
- Head revisado: `0c5a741a3a9650a86552ce513962a436256fb62d`

## Veredito: REPROVADO

O desenho está sólido. A função SECURITY DEFINER é bem escopada. Ela fixa o `search_path`, faz `REVOKE ... FROM PUBLIC` com `GRANT` só ao `gestiaph_app`, usa `FOR UPDATE` e retorna cedo quando já há `ref_id`. A origem relacional (`won_lead_id` com CHECK de `kind`) e o savepoint que transforma o raise em step `failed` também estão corretos.

Reprovo por um P1: a lista de bloqueio de caracteres invisíveis e bidi é incompleta, e o teste não consegue detectar isso. Os demais achados são P2 e correções pequenas. Os números de linha da migração abaixo são os do arquivo novo (linha do diff menos 12).

## Achados

### P1: classe de bloqueio bidi/zero-width incompleta, e o teste é circular
- **Onde:** `0101_platform_tenant_shell_hardening.sql:64` e `onboarding-tenant-db.test.ts:~358` (teste "every bidi and zero-width code point ...").
- **Problema:** a regex rejeita U+200B-200F, 202A-202E, 2066-2069, FEFF, 2028 e 2029. Ficam de fora marcas invisíveis ou bidi equivalentes:
  - U+061C (Arabic Letter Mark, uma marca bidi);
  - U+2060-2064 (word joiner e operadores invisíveis);
  - U+180E, U+00AD, U+3164 e U+115F/1160 (preenchimentos invisíveis);
  - os caracteres de tag U+E0000 em diante.
- **Efeito:** esses caracteres passam pela função e permitem disfarçar o nome em todas as telas do tenant, que é a ameaça declarada no comentário da própria migração.
- **Teste:** o array `ranges` do teste copia exatamente as faixas da regex. Ele só prova que a implementação é igual a si mesma e nunca acusaria uma omissão.
- **Para aprovar:** ampliar a classe (ao menos U+061C e U+2060-2064) ou justificar por escrito, na ADR, a lista fechada. O teste deve partir de uma lista independente, como a da condição 2 do CISO.
- **Ressalva:** se a condição 2 do CISO listava só essas faixas, isto cai para P2.

### P2: aparar as bordas não cobre todo o whitespace, contra o que o comentário promete
- **Onde:** `0101...sql:67` (e o comentário nas linhas 35-37).
- **Problema:** `btrim` usa só ` \t\r\n\f` e NBSP. Ficam de fora `\v`, U+0085, U+2000-200A, U+202F, U+205F, U+3000 e U+1680. O `regexp_replace('[[:space:]]+',' ')` roda depois e converte esses caracteres de borda em um espaço.
- **Efeito:** a função grava `v_name` com espaço inicial ou final (por exemplo, U+3000 + "Acme" vira " Acme"). O `trim()` do TS mascara isso no caminho normal, mas a função se vende como o normalizador autoritativo.
- **Correção:** colapsar primeiro e depois fazer `btrim(..., ' ')`, ou aparar depois do colapso.
- **Teste enganoso:** `onboarding-tenant-db.test.ts:~347` se chama "rejects control characters and ignores edge whitespace", mas só testa `\u0007`. A parte de bordas não é testada.

### P2: mapeamento SQLSTATE para código do step é ambíguo
- **Onde:** `onboarding.ts:37-41` e o catch em `onboarding.ts:~75-79`. Na migração, `22023` aparece em `0101...sql:58` (kind inválido) e `:69` (tamanho do nome).
- **22023:** a função usa o mesmo código para "account is not a management_company" e para nome inválido. O primeiro caso, hoje alcançável só por corrida, seria reportado como `legal_name_invalid`.
- **42501:** é também o código de violação de RLS (`new row violates row-level security policy`). Uma falha do truque de `app.management_company_id` no INSERT em `management_companies` viraria o step `platform_role_required`. Deveria estourar como 500, não ser mascarada.
- **Correção:** usar ERRCODEs customizados (classe `GP...`) ou o `MESSAGE` para distinguir os casos.

### P2: backfill sem teste
- **Onde:** `0101...sql:11-33`.
- **Problema:** é uma condição do CISO (a de número 1) e não há nenhum teste dele no diff. Ficam sem cobertura o `DISTINCT ON` (evento mais recente), o payload malformado ignorado e o lead inexistente.
- **Risco a confirmar:** se as tabelas `platform_*` têm FORCE RLS aplicável ao role que roda a migração, o `UPDATE` afeta 0 linhas sem erro. As contas antigas ficariam com `lead_not_found` para sempre. É preciso evidência, por teste ou saída de `UPDATE n`, de que o backfill toca linhas.

### P2: validações duplicadas e divergentes entre TS e SQL, e dependência de locale
- **Onde:** `onboarding.ts:~68-69` e `0101...sql:67,69,71`.
- **Tamanho:** o TS mede `length` em unidades UTF-16. O SQL mede `char_length` em code points e depois do colapso de espaços internos. O pré-check do TS pode rejeitar um nome que o banco aceitaria, por exemplo com emoji ou com runs de espaços. O banco é a fonte de verdade, então o pré-check do TS poderia sair.
- **Locale:** `[[:space:]]` e `[[:cntrl:]]` no Postgres dependem do ctype do banco. Em locale `C`, o NBSP interno e os controles C1 não seriam colapsados nem rejeitados. O teste só rodaria bem num banco com locale Unicode. Vale registrar o requisito de locale ou usar classes explícitas (`\u0080-\u009F`).

### P2: `won_lead_id` sem unicidade nem índice
- **Onde:** `0101...sql:5`.
- **Problema:** o comentário diz "um lead por conta", mas nada impede duas contas apontarem para o mesmo lead.
- **Sugestão:** `CREATE UNIQUE INDEX ... WHERE won_lead_id IS NOT NULL`. Isso também dá índice para a FK.

### A confirmar: renomeação de `sqlState` para `sqlStateOf`
- **Onde:** `pg-errors.ts`.
- **O que o diff mostra:** só os callers `isUniqueViolation` e `isForeignKeyViolation` foram renomeados.
- **Dúvida:** o diff não mostra o corpo de `isExclusionViolation`, cujo comentário aparece na linha 140 do diff e que provavelmente chamava `sqlState(...)`. Se existir outro uso, o typecheck quebra.
- **O que falta:** confirmar com `grep sqlState` e um typecheck verde. Não afirmo que esteja quebrado.

## O que falta para aprovar
1. Ampliar a classe de bloqueio (P1) e trocar o teste circular por uma lista independente.
2. Corrigir a ordem trim/colapso (P2) e testar de fato o caso de espaços na borda, ou renomear o teste.
3. Separar os códigos de erro de `22023` e de `42501`/RLS (P2).
4. Cobrir o backfill com teste, incluindo o caso de 0 linhas (P2).
5. Confirmar que `grep sqlState` não encontra usos restantes e que o CI de typecheck passa.
6. Opcional: índice único parcial em `won_lead_id` e decisão sobre o pré-check duplicado e o locale.
