# Revisão CISO — PR #524 (ONB-1), head 0c5a741a

- Modelo: Claude Sonnet 5.5 (fallback autorizado pelo CEO, exit 75 do route.sh; NIM sem orçamento)
- Sessão: separada, subagente de revisão sem edição de arquivos
- Head revisado: `0c5a741a3a9650a86552ce513962a436256fb62d`

## Veredito: REPROVADO

Não há P0. O que bloqueia é um P1: a lista de caracteres proibidos do nome legal não cobre todos os caracteres bidi e de largura zero, e o teste de "completude" só confere a própria lista. A correção é pequena. Os demais pontos são P2.

Numeração: `arquivo:linha` usa a linha do arquivo novo. Na migração, é a linha do diff menos 12.

## Pontos verificados sem achado
- Não há SQL dinâmico. O nome entra como parâmetro ligado (drizzle) e o plpgsql não usa `EXECUTE`. Sem risco de injeção no diff.
- `search_path = pg_catalog, public, pg_temp` fixa `pg_catalog` primeiro e `pg_temp` por último. Está correto.
- Há `REVOKE ALL ... FROM PUBLIC` e `GRANT EXECUTE` apenas a `gestiaph_app` (migração `0101_platform_tenant_shell_hardening.sql:83-84`).
- `SELECT ... FOR UPDATE` na conta, mais o retorno antecipado quando `ref_id` já existe, torna a função idempotente e evita corrida (`:53`, `:60-62`).
- O `set_config(..., true)` é local à transação e restaurado antes da auditoria. O savepoint no TypeScript desfaz o GUC se houver erro.
- A auditoria é inserida na mesma transação, com `actor_id` (`:79`).

## Achados

### P1-1 — Denylist de bidi e largura zero incompleta, e teste circular
- Onde: `0101_platform_tenant_shell_hardening.sql:64` (regex) e `onboarding-tenant-db.test.ts:358-365` (faixas do teste).
- O regex cobre `200B-200F`, `202A-202E`, `2066-2069`, `FEFF`, `2028` e `2029`. Ficam de fora controles que o próprio comentário (`:36-37`) diz querer barrar:
  - U+061C (Arabic Letter Mark), que é um controle bidi.
  - U+2060-2064 (word joiner e invisíveis).
  - U+180E, U+00AD e U+034F.
- O teste "every bidi and zero-width code point in the name class (CISO condition 2)" itera só as mesmas cinco faixas da função. Ele não detecta lacunas.
- Exigido: ampliar a lista, ou trocar a denylist por allowlist ou pelas categorias Unicode `Cf` e `Cc`, e derivar o teste de uma fonte independente.

### P1-2 — Rejeição de controles depende do locale do cluster
- Onde: `0101_platform_tenant_shell_hardening.sql:67` (`[[:space:]]`) e `:71` (`[[:cntrl:]]`).
- As classes POSIX do Postgres dependem do `LC_CTYPE` do banco. Em locale C, ou conforme o provider, controles C1 (U+0080-009F, incluindo U+0085) e espaços Unicode podem não ser reconhecidos. A segurança da validação passa a depender de configuração que o diff não fixa nem testa.
- Exigido: listar explicitamente `\u0080-\u009F` no regex, ou provar no CI o locale usado e testar U+0085 e U+0080-009F.

### P2-1 — A fonte do nome não é imposta no banco, e o vínculo é mutável
- Onde: `0101_platform_tenant_shell_hardening.sql:5` e `:39` (assinatura `p_legal_name text`).
- A função aceita qualquer texto do chamador. O vínculo `won_lead_id` só é usado no TypeScript (`onboarding.ts:59-72`). Qualquer `platform_operator` que chame a função diretamente cria o shell com nome arbitrário.
- A fonte passou de um evento de outbox, que pelo teste é append-only, para uma coluna mutável. Não há trigger ou constraint de imutabilidade de `won_lead_id`. Enquanto o passo não roda, o vínculo pode ser reapontado.
- Sugerido: a função derivar o nome de `won_lead_id` (defesa em profundidade) ou travar a coluna depois de definida.

### P2-2 — `won_lead_id` sem unicidade
- Onde: `0101_platform_tenant_shell_hardening.sql:5`.
- Não há `UNIQUE`. O mesmo lead pode ficar ligado a duas contas, gerando dois shells com o mesmo nome. O backfill (`:23-33`) não filtra `stage = 'won'`.
- Sugerido: índice único parcial em `won_lead_id`, e validar o estágio do lead.

### P2-3 — Auditoria sem rastreabilidade do nome e sem registro de negações
- Onde: `0101_platform_tenant_shell_hardening.sql:79`.
- A linha de auditoria guarda conta, tenant e ator, mas não o nome aplicado nem o `lead_id`. Não dá para reconstruir por que aquele nome foi usado.
- As negações (42501, 22023) fazem rollback do savepoint (`onboarding.ts:76-84`) e não deixam rastro. Tentativas bloqueadas não ficam em auditoria.

### P2-4 — Risco aceito de `ref_id` sem verificação
- Onde: `onboarding.ts:52-53` e `0101_platform_tenant_shell_hardening.sql:60-62`.
- O comentário justifica a não verificação com "o papel de plataforma não lê linhas de tenant". Essa razão não vale para a função SECURITY DEFINER, que já ajusta `app.management_company_id` e poderia checar `EXISTS` em `management_companies`.
- Se `ref_id` apontar para um tenant inexistente ou alheio, a função devolve o valor sem validar. O ADR-050 aceita o risco, então o ponto é de registro.

### P2-5 — Backfill sem teste nem evidência de efeito
- Onde: `0101_platform_tenant_shell_hardening.sql:11-33`.
- Nenhum teste do diff exercita o backfill.
- Com FORCE RLS, o papel da migração só enxerga e atualiza linhas se for superusuário ou BYPASSRLS. Caso contrário, o `UPDATE` pode afetar 0 linhas sem erro, e contas em andamento passariam a falhar com `lead_not_found`.
- Sugerido: um `DO` com contagem pós-condição, ou um teste de migração.

### P2-6 — SQLSTATE 22023 sobrecarregado
- Onde: `0101_platform_tenant_shell_hardening.sql:58` (kind inválido) contra `onboarding.ts:40` (mapeia todo 22023 para `legal_name_invalid`).
- Um erro de kind não-`management_company` apareceria como nome inválido. O pré-check do TypeScript mitiga, mas o mapeamento é impreciso.

### P2-7 — Lacunas de teste e higiene
- O teste em `onboarding-tenant-db.test.ts:347` se chama "ignores edge whitespace" mas só testa `\u0007`. Não há teste da normalização (tab, NBSP, colapso de espaços internos) nem do nome gravado.
- Faltam testes de chamada direta por quem não é operador (42501) e de `EXECUTE` negado a `PUBLIC`.
- `onboarding-tenant-db.test.ts:323` contém um U+200B literal invisível no fonte. Usar `​`.

## O que falta para aprovar
1. Corrigir P1-1: completar ou substituir a denylist (incluir ao menos U+061C e U+2060-2064) e derivar o teste de fonte independente.
2. Corrigir P1-2: tornar a rejeição de controles independente do locale (C1 explícito) e testar U+0085 e U+0080-009F.
3. Responder ou corrigir P2-1 a P2-3: fonte do nome imposta ou imutável, unicidade de `won_lead_id`, e auditoria com nome e lead.
4. Evidenciar o backfill (P2-5) com teste ou pós-condição.
5. Confirmar fora do diff, pois não é verificável nele: o owner da função não é superusuário e a política RLS de `platform_role_grant` vale para o owner sob FORCE RLS.
