# ADR-001: Multi-tenant e Row Level Security

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

GestiaPH é **administradora-first**: um `management_company_id` gerencia N `coproperty_id`. Isolamento deve ser enforced no banco, não só na UI.

## Decisão

- JWT (Better Auth) carrega `user_id` + memberships (`management_company_id`, lista `coproperty_id[]`).
- Cada request API define `SET LOCAL app.coproperty_id` / `app.management_company_id` antes de queries.
- **RLS** em PostgreSQL em todas as tabelas de domínio; service role só para jobs internos.
- Header ou rota: escopo ativo `coproperty_id` para admin multi-conjunto.

## Consequências

- (+) Defense in depth; auditoria alinhada a enterprise.
- (−) Migrations e testes devem sempre setar contexto RLS.
- (−) Relatórios consolidados administradora usam função `SECURITY DEFINER` controlada ou views agregadas.

## Crítico (rodada 5)

- **Risco:** esquecer RLS em nova tabela = vazamento cross-tenant — checklist em PR template.
- **Evidência:** spike Better Auth + Drizzle RLS ainda não executado.
- **Veredicto:** seguir; spike obrigatório em E0.