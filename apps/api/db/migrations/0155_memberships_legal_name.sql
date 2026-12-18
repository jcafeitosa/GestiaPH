-- #342: migration 0155 grants for gestiaph_app
-- DEC-2026-12-16-mutirao-342-994-998.md: concessão e revogação de privilégios
-- Regra DEC: conceder de volta exatamente os privilégios que o main já dá a gestiaph_app nessas
-- tabelas, mais UPDATE(legal_name) em management_companies.

-- Revogar privilégios anteriores que possam causar conflitos
REVOKE ALL ON memberships FROM gestiaph_app;
REVOKE ALL ON management_companies FROM gestiaph_app;

-- Conceder de volta exatamente o que o main já dá a gestiaph_app nessas tabelas
GRANT SELECT, INSERT, UPDATE, DELETE ON memberships TO gestiaph_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON management_companies TO gestiaph_app;

-- Além disso, UPDATE explícito em legal_name (conforme DEC)
GRANT UPDATE (legal_name) ON management_companies TO gestiaph_app;

-- A coluna display_name NÃO existe em memberships (schema.ts:129-141)
-- O GRANT UPDATE(display_name) foi removido por referenciar coluna inexistente
