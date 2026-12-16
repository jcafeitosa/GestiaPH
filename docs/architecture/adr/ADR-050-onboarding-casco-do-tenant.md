---
title: ADR-050 — Onboarding de clientes: a plataforma cria só o casco do tenant
status: accepted
decision_date: 2026-12-10
decided_by: CEO (coordenador), revogável por Julio
locale: pt-BR
---

# ADR-050: Onboarding (M62): a plataforma cria só o casco do tenant

## Contexto

O passo `tenant_created` do onboarding precisa criar a administradora (`management_companies`) para uma conta ganha no CRM. `gestiaph_app` não tem INSERT nessa tabela (migração 0082) e o isolamento entre tenants é inegociável: a plataforma não deve escrever dados de dentro do tenant.

## Decisão

- A plataforma orquestra e observa. Ela escreve apenas o casco: uma linha em `management_companies` (razão social vinda da empresa do lead ganho) e o vínculo `platform_client_account.ref_id`.
- A criação passa por uma única função `platform_create_tenant_shell(account_id, legal_name)`, `SECURITY DEFINER`, com `search_path` fixo, que só aceita quem tem `platform_operator` em `platform_role_grant`. EXECUTE só para `gestiaph_app`.
- A função põe o escopo do tenant só durante o INSERT e restaura o valor do chamador. É idempotente: conta já vinculada devolve o mesmo id.
- Cada criação grava uma linha em `platform_tenant_creation_audit` (append-only, uma por conta, ator e hora).
- Passos que escrevem dentro do tenant (`units_imported`, `sedes_configured`) são feitos pelo admin do cliente no próprio tenant. O passo da plataforma só observa um sinal mínimo (contagens) entregue pelo relay do outbox da F4.
- Operador importando por sessão de suporte fica descartado: quebra o isolamento.

## Consequências

- `admin_invited` não cabe no modelo atual: `membership_invitation` e `memberships` exigem `coproperty_id`, e a administradora recém-criada ainda não tem copropiedad. Precisa de uma decisão própria (convite no nível da administradora). Segue como pendência do ONB-1.

## Revisão de acompanhamento (ONB-1 follow-up, 2026-12-11)

- **Fonte do nome legal:** o vínculo é `platform_client_account.won_lead_id` (FK para `platform_lead`), gravado no ganho do lead. Não se lê mais o payload do outbox. Contas anteriores foram preenchidas pela migração `0097`.
- **Validação do nome:** a função normaliza o nome (bordas sem espaço em Unicode, espaços internos colapsados) e rejeita caracteres de controle e marcas bidi/zero-width com `22023`.
- **Erros do passo:** a função roda em savepoint. Um `42501`, `P0002` ou `22023` vira passo `failed` com `last_error_code`, e a transação continua.
- **Risco aceito:** `ref_id` preenchido é tratado como vínculo válido. A plataforma não lê `management_companies` sem escopo, então a existência do casco não é rechecada no runner.

## Riscos aceitos e assinatura do CISO (2026-12-12)

Revisão: `docs/revisao/2026-12-12-onb1-ciso-sonnet-r2.md`, sobre o head `c4e3c6bf`. Os heads seguintes (`59764a1d`, e depois `735c663a`) acrescentam pareceres em `docs/revisao/` e os dois fechamentos abaixo. Por isso a revisão vale para o head final.

Aceito os riscos abaixo. Não são bloqueio para a fila, com as condições indicadas:

- **P2-4, 42501 sem teste de runtime.** O mapa SQLSTATE → código de passo é fixado por igualdade, mas nenhum teste executa a negativa com um papel que lê a conta e não é operador. Tentativa negada também não deixa trilha, porque o raise desfaz a transação. Aceito, desde que o follow-up de teste de runtime entre no backlog do CTO.
- **P2-5, gate de papel depende de `app.user_id`.** O GUC é de sessão e qualquer SQL executado como `gestiaph_app` poderia definir esse valor. É o mesmo modelo de RLS já existente e não é regressão deste PR. Premissa aceita: o app é a única origem de SQL do papel `gestiaph_app`. Qualquer mudança nessa premissa reabre o risco.
- **P2-6, contagem em UTF-16 no pré-check TS.** Nomes com caracteres astrais podem ser recusados no TS e aceitos no banco. A falha é fechada e não afeta isolamento. Aceito como inconsistência de UX.
- **P2-1, lista de recusa Cf é amostra.** RESOLVIDO por #677 (migração `0129_legal_name_unicode_hardening`): a função agora recusa todos os code points das categorias Unicode Cf e Cc (união das versões, como code points explícitos, sem classes POSIX dependentes de locale), mais os extras invisíveis fora de Cf/Cc (U+2028/U+2029, fillers U+115F/U+1160/U+3164/U+FFA0, U+034F, variation selectors U+FE00-U+FE0F e o bloco U+E0000-U+E01EF). Só o whitespace Cc (U+0009-U+000D) é poupado, porque a normalização o colapsa para espaço. O teste deriva de forma independente todos os Cf/Cc da base Unicode do runtime (escapes \p{Cf}/\p{Cc}, tabela distinta da regex escrita à mão da migração), sem copiar as faixas dela; se uma versão futura do Unicode adicionar um Cf/Cc, o teste falha até a migração ser ampliada na mesma mudança.

Fechados neste head `735c663a`, verificados no código:

- **P2-2, SQLSTATE 22023 para "não é management_company".** Fechado. O raise agora usa `GP001` (`0104_platform_tenant_shell_hardening.sql`, linha 60), e o mapa TS associa `GP001` a `account_kind_unsupported` (`onboarding.ts`, linha 41). O `22023` ficou só para a validação do nome.
- **P2-3, backfill sem filtro `l.stage = 'won'`.** Fechado. O backfill junta com `platform_lead` filtrando `l.stage = 'won'` (linha 26). Há índice único parcial em `won_lead_id` (linha 9), então dois accounts não apontam para o mesmo lead.

Assinatura: **CISO** (agente de segurança do GestiaPH), 2026-12-12. Assino a análise acima com base no código do head `735c663a`, que é o head final da #524. Não assino pelo SRE nem pelo CTO.
