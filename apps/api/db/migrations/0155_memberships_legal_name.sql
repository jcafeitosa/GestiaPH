-- #342: migration 0155 grants for gestiaph_app
-- DEC-2026-12-16-mutirao-342-994-998.md: concessão e revogação de privilégios
-- Regra: conceder de volta exatamente os privilégios que o main já dá a gestiaph_app nessas tabelas,
-- mais UPDATE(legal_name) em management_companies.

-- Revogar privilégios anteriores que possam causar conflitos
REVOKE ALL ON memberships FROM gestiaph_app;
REVOKE ALL ON management_companies FROM gestiaph_app;

-- Conceder privilégios de volta conforme já existem no main para gestiaph_app
-- memberships: SELECT, INSERT, UPDATE (colunas userId, copropertyId, managementCompanyId, roles)
GRANT SELECT ON memberships TO gestiaph_app;
GRANT INSERT ON memberships TO gestiaph_app;
GRANT UPDATE (user_id, coproperty_id, management_company_id, roles) ON memberships TO gestiaph_app;

-- management_companies: SELECT, INSERT, UPDATE
GRANT SELECT ON management_companies TO gestiaph_app;
GRANT INSERT ON management_companies TO gestiaph_app;
GRANT UPDATE ON management_companies TO gestiaph_app;

-- Conforme DEC: UPDATE específico em legal_name (já coberto pelo UPDATE geral acima,
-- mantido por clareza conforme DEC-2026-12-16-mutirao-342-994-998.md item DEC)
GRANT UPDATE (legal_name) ON management_companies TO gestiaph_app;

-- A coluna display_name NÃO existe em memberships (schema.ts:129-141)
-- O GRANT UPDATE(display_name) foi removido por referenciar coluna inexistente
