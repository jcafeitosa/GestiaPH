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
