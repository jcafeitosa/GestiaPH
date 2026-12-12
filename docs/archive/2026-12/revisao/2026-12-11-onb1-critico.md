# Parecer de crítico: ONB-1 casco do tenant (PR #276)

Revisor: crítico (arquitetura e segurança). Branch `claude/onb1-tenant-created`, head `7eff1fe9`. Revisão somente leitura, sem execução dos testes de banco (não há `TEST_DATABASE_URL` neste clone); as conclusões vêm de leitura do código, das políticas RLS existentes e de raciocínio sobre o Postgres.

## Escopo revisado

- `apps/api/db/migrations/0095_platform_tenant_shell.sql`: função `platform_create_tenant_shell` (SECURITY DEFINER) e tabela `platform_tenant_creation_audit`.
- `apps/api/src/modules/platform/onboarding.ts`: `runTenantCreated`, `STEP_RUNNERS`, `WIRED_STEPS`, integração em `handleRetryStep`.
- `apps/api/src/modules/platform/onboarding-tenant-db.test.ts` (novo) e a troca de passo em `onboarding-db.test.ts`.
- `docs/architecture/adr/ADR-050-onboarding-casco-do-tenant.md`, `meta/_journal.json`.
- Contexto lido para comparar: `0001`/`0006` (política de `management_companies`), `0035`/`0041` (políticas de `platform_client_account`), `0082` (privilégios mínimos), `0090`/`0091` (outras funções DEFINER), `guard.ts` (`runAsPlatformRole`).

## Achados

### P1-1. `search_path` da função sem `pg_temp` no fim (migração `0095`, linha 27)

`SET search_path = pg_catalog, public`. Quando `pg_temp` não aparece no path, o Postgres o consulta PRIMEIRO para relações. Um chamador com sessão SQL como `gestiaph_app` (SQL injection, bug futuro) pode criar `CREATE TEMP TABLE platform_role_grant(user_id text, role text)` com a sua própria linha e fazer o teste de operador das linhas 36-40 passar. O mesmo vale para uma tabela temporária `platform_client_account` (linha 41 e 58) que satisfaça `kind='management_company'` e `ref_id is null`.

Estado atual da exploração: não chega a escalar, porque o INSERT em `platform_tenant_creation_audit` (linha 59) é avaliado por uma política cuja subconsulta foi resolvida na criação da política (aponta para o `platform_role_grant` real) e falharia por RLS, abortando a transação. Mas a barreira que impede a criação de uma administradora arbitrária passa a ser só a política da auditoria, e isso é defesa acidental, não projetada. O projeto já tem o precedente correto: `0091` usa `pg_catalog, public, pg_temp` e o comentário explica o porquê; `0090` (linha 82) tem a mesma falha desta função, mas não deve ser copiado.

Correção: `SET search_path = pg_catalog, public, pg_temp` e, melhor, qualificar as tabelas (`public.platform_role_grant`, `public.platform_client_account`, `public.management_companies`, `public.platform_tenant_creation_audit`). Adicionar teste: sessão como `gestiaph_app` cria temp table `platform_role_grant` com o seu id e a chamada continua dando 42501.

### P2-1. REVOKE explícito de UPDATE/DELETE ausente na tabela de auditoria (linhas 17-23)

A regra do projeto pede trigger de statement mais REVOKE UPDATE/DELETE. O trigger existe e está correto (BEFORE UPDATE OR DELETE, FOR EACH STATEMENT, levanta exceção). O REVOKE não está: na prática `gestiaph_app` só recebe `GRANT SELECT` (linha 23), então hoje não tem UPDATE/DELETE, mas isso depende de não existir `ALTER DEFAULT PRIVILEGES` (não encontrei nenhum no repositório; o bootstrap de infra não foi auditado). O trigger também não cobre TRUNCATE (só o dono pode, risco baixo).

Correção: acrescentar `REVOKE UPDATE, DELETE, TRUNCATE ON "platform_tenant_creation_audit" FROM PUBLIC, gestiaph_app;` e, se quiser fechar TRUNCATE, um trigger `BEFORE TRUNCATE ... FOR EACH STATEMENT`.

### P2-2. Validação do nome legal fraca (migração linha 34/51; `onboarding.ts` linha 59-60)

- `btrim` do Postgres só remove espaço U+0020; `String.trim()` do JS remove também tab, NBSP, quebras de linha. Os dois lados divergem; o nome que chega à função pode começar ou terminar com TAB/NBSP e passar.
- Não há rejeição de caracteres de controle, quebras de linha, zero-width e bidi (U+202E etc.). O texto vem de `platform_lead.company_name`, que tem origem em formulário público de piloto (`0090`), ou seja, entrada externa; vira o nome da administradora exibido a todos os usuários do tenant.
- `char_length` (code points) vs `.length` do JS (UTF-16): comprimentos divergem com emoji. Inofensivo, mas é a mesma regra em dois lugares com semânticas diferentes.

Correção: na função, `v_name := regexp_replace(btrim(p_legal_name, E' \t\r\n '), '\s+', ' ', 'g')` e `IF v_name ~ '[[:cntrl:]​-‏‪-‮⁦-⁩]' THEN RAISE ... 22023`. Manter a regra só na função e deixar o TypeScript apenas mapear o erro, ou espelhar exatamente a mesma regex.

### P2-3. Falha da função aborta a transação e o passo não é registrado como `failed` (`onboarding.ts`, linhas 28-30 e 58)

O comentário diz "a failure never aborts the transaction", mas a pré-validação em TS não cobre todos os raises da função (por exemplo o desvio de `btrim` do P2-2, ou o 42501 se o guard e a função divergirem). Um raise dentro de `tx.execute` propaga, a transação inteira dá rollback e a resposta vira 500 sem `last_error_code` nem incremento de `attempts`. Também o cast `(e.payload ->> 'lead_id')::uuid` na junção (linha 51) pode lançar 22P02 se qualquer evento `platform.lead.won` tiver payload malformado, pois o planner não garante ordem de avaliação em relação ao filtro.

Correção: usar SAVEPOINT (`tx.transaction(...)` aninhado) em volta da chamada à função e mapear SQLSTATE 22023/P0002/42501 para códigos de erro do passo; ou validar em SQL com `case when ... ~ uuid-regex`.

### P2-4. Origem do nome legal é um evento de outbox, não uma FK (`onboarding.ts`, linhas 47-56)

O vínculo conta-lead é por `payload ->> 'account_id'` em `platform_outbox_event`. As políticas de INSERT dessa tabela (`0041`, `0043`, `0044`) permitem inserir para papéis de vendas, operador e ops; não verifiquei se restringem o tópico ou o conteúdo de `payload`. Se `platform_sales` puder inserir `topic='platform.lead.won'` com payload arbitrário, poderia influenciar o nome legal do tenant criado por um operador. Impacto limitado (o operador dispara a criação e o nome passa pela validação), mas a fonte de verdade deveria ser relacional.

Correção: gravar `lead_id` em `platform_client_account` (ou consultar `platform_opportunity`/lead com FK para a conta) em vez de ler o payload; ou confirmar e documentar no ADR que o tópico só é gravável pela função de ganho do lead.

### P2-5. Lacunas de teste (`onboarding-tenant-db.test.ts`)

- O teste de 42501 (linhas 148-163) roda como o papel da conexão de teste (dono), sem `SET LOCAL ROLE gestiaph_app`. Ele valida o teste de operador dentro da função, mas não valida `REVOKE FROM PUBLIC` e `GRANT EXECUTE` só para `gestiaph_app`. Falta: papel sem EXECUTE (por exemplo `gestiaph_relay`, ou um papel sem privilégios) recebe 42501 de privilégio de função.
- Não há teste do P1-1 (temp table).
- Não há teste de concorrência do `FOR UPDATE`: duas chamadas simultâneas na mesma conta devem produzir um único `management_companies` e uma única linha de auditoria (a UNIQUE em `account_id` protegeria, mas o ideal é provar que a segunda chamada devolve o mesmo id e não erra).
- O teste de escopo (linhas 137-146) restaura um valor definido pelo teste; no fluxo real o `guard.ts` põe o UUID nulo, o que também é coberto na prática pelos testes HTTP. Falta um teste com GUC nunca definido (`''` depois de conexão reutilizada) para confirmar que a restauração para `''` não quebra a política (a política usa `nullif(...,'')`, então deveria passar; vale travar).
- A auditoria não tem teste de isolamento: `platform_sales` e `platform_finance` não devem ver linhas (a política de SELECT só admite operator e support; falta provar).

### P2-6. `ref_id` já preenchido devolve sucesso sem verificar nada (`onboarding.ts` linha 42; migração linha 48)

Idempotência está correta, mas uma conta com `ref_id` apontando para um id inexistente (corrupção, backfill manual) marca o passo como `done`. Não há FK em `ref_id` (polimórfico por `kind`) e a plataforma não consegue ler `management_companies` sem escopo, então a checagem direta é inviável. Aceitável; registrar como risco conhecido no ADR e, se possível, validar via a própria função (por exemplo, retornar também um indicador).

## Pontos verificados sem problema

- Teste de privilégio dentro da função: usa `app.user_id` e `platform_role_grant` com `role = 'platform_operator'`; `NULL` e vazio caem em 42501; `platform_support` e `platform_sales` ficam de fora. Coerente com `runAsPlatformRole`, que também seta o GUC e faz `SET LOCAL ROLE`.
- O `FOR UPDATE` na linha da conta (linha 41) serializa chamadas concorrentes; em READ COMMITTED a segunda reavalia a linha e vê `ref_id` preenchido, devolvendo o mesmo id. O `FOR UPDATE` passa pela política de UPDATE (operador), de modo que um não operador veria `NOT FOUND` mesmo sem o teste explícito (defesa em duas camadas).
- Idempotência: conta vinculada devolve `ref_id` antes de validar o nome e sem nova auditoria. A UNIQUE `(account_id)` na auditoria garante no máximo uma linha por conta.
- Escopo do tenant: `app.management_company_id` é guardado em `v_prev` e restaurado com `is_local = true` (escopo de transação). Se o INSERT falhar, a transação inteira aborta e o GUC volta ao valor anterior pelo rollback. O escopo só aponta para o `v_id` aleatório gerado na própria função, durante um único INSERT. Nenhum vazamento de escopo para queries posteriores do chamador. O valor restaurado `''` é tratado pela política (`0006` usa `nullif(...,'')`).
- Sem bypass de RLS: a função roda como dono não superusuário e sem BYPASSRLS, sujeito a FORCE RLS; o INSERT em `management_companies` só passa porque o GUC é setado para o próprio id novo (política `management_companies_tenant_isolation`). A função não lê nem escreve outro tenant: só cria uma linha nova e toca `platform_client_account` e a auditoria (tabelas de plataforma).
- Só o casco: a função insere apenas `id` e `legal_name`; não cria convite de admin, copropiedades, sedes nem unidades. Alinhado com o ADR-050.
- `REVOKE ALL ... FROM PUBLIC` e `GRANT EXECUTE ... TO gestiaph_app` na assinatura exata `(uuid, text)`; ordem da migração correta (função criada, revoke, grant).
- Auditoria: FORCE RLS; INSERT exige `actor_id = app.user_id` e papel operador (o ator não é forjável pelo parâmetro); SELECT para operador e support; trigger de statement que levanta exceção em UPDATE/DELETE; `gestiaph_app` só com SELECT.
- Validação de tipo: `p_account_id` nulo resulta em `P0002`; conta que não é `management_company` resulta em `22023`; `kind` CHECK e UNIQUE `(kind, ref_id)` impedem dois vínculos ao mesmo tenant.
- Atomicidade: INSERT do tenant, UPDATE do `ref_id`, INSERT da auditoria e atualização do passo ocorrem na mesma transação do request; não há estado parcial visível.
- `onboarding-db.test.ts` ajustado corretamente (passo ainda não ligado passa a ser `admin_invited`); `WIRED_STEPS` e `STEP_RUNNERS` consistentes; `_journal.json` com idx 95 sequencial.
- Limite do modelo (não é achado deste PR): o teste de operador depende de `app.user_id`, que qualquer sessão `gestiaph_app` consegue setar. É a premissa de todas as políticas de plataforma; o P1-1 apenas garante que a função não enfraqueça isso além do necessário.

## Veredito

**Aprovado com ressalvas.** Não encontrei P0: não há caminho para cruzar tenants, ler dados de tenant, nem criar mais que o casco; a função e a tabela de auditoria seguem a política do projeto (DEFINER, REVOKE de PUBLIC, GRANT só para `gestiaph_app`, trigger append-only, FORCE RLS, escopo restaurado, 42501 para não operadores, `FOR UPDATE`, idempotência).

Condições para o merge: corrigir o P1-1 (acrescentar `pg_temp` ao fim do `search_path`, preferencialmente qualificando as tabelas) e adicionar o teste correspondente; os P2 (REVOKE explícito, validação do nome legal, tratamento de erro por savepoint, fonte do nome legal e lacunas de teste) podem ir em PR de acompanhamento, mas o P2-1 e o P2-2 custam poucas linhas e é melhor entrarem junto.

## Ações após este parecer (head com o fix)

- P1-1 (search_path sem `pg_temp`): corrigido em `0095_platform_tenant_shell.sql` (`SET search_path = pg_catalog, public, pg_temp`). Teste novo "a temp table cannot shadow platform_role_grant" em `onboarding-tenant-db.test.ts`: falha sem o fix (mutação confirmada no banco de dono) e passa com ele.
- P2-1 (REVOKE explícito de UPDATE, DELETE e TRUNCATE na auditoria): aplicado na mesma migração.
- Continuam abertos, para PR de acompanhamento antes da próxima fase: P2-2 (validação do nome legal com `btrim`), P2-3 (tratamento de erro com savepoint), P2-4 (fonte do nome legal), P2-6 (`ref_id` já preenchido) e as lacunas de QA 1 a 9 (testes de `account_not_found` e `legal_name_invalid`, asserções fracas, dependência de ordem entre testes).
- Testes de onboarding no banco de dono (replica reconstruída com as migrações da main): 25 de 25 passam.
